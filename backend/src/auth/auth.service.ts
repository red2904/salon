import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { Role, User } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { randomBytes, createHash } from 'crypto';

type TokenPayload = {
  sub: string;
  email: string;
  roles: string[];
};

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly mailService: MailService,
  ) {}

  isProduction() {
    return (this.configService.get<string>('NODE_ENV') || '').toLowerCase() === 'production';
  }

  getFrontendUrl() {
    return this.configService.get<string>('FRONTEND_URL');
  }

  private normalizeEmail(email: string) {
    return email.trim().toLowerCase();
  }

  private buildFullName(
    lastName: string,
    firstName: string,
    patronymic?: string | null,
  ) {
    return [lastName, firstName, patronymic].filter(Boolean).join(' ');
  }

  private generateToken() {
    return randomBytes(32).toString('hex');
  }

  private hashToken(token: string) {
    return createHash('sha256').update(token).digest('hex');
  }

  private async getUserRoles(userId: string): Promise<string[]> {
    const roles = await this.prisma.userRole.findMany({
      where: { userId },
      select: { role: true },
    });

    return roles.map((r) => r.role);
  }

  private async signTokens(user: User) {
    const roles = await this.getUserRoles(user.id);

    const payload: TokenPayload = {
      sub: user.id,
      email: user.email,
      roles,
    };

    const accessSecret =
      this.configService.getOrThrow<string>('JWT_ACCESS_SECRET');
    const refreshSecret =
      this.configService.getOrThrow<string>('JWT_REFRESH_SECRET');

    const accessExpiresIn =
      this.configService.getOrThrow<string>('JWT_ACCESS_EXPIRES_IN');
    const refreshExpiresIn =
      this.configService.getOrThrow<string>('JWT_REFRESH_EXPIRES_IN');

    const accessToken = await this.jwtService.signAsync(payload, {
      secret: accessSecret,
      expiresIn: accessExpiresIn as any,
    });

    const refreshToken = await this.jwtService.signAsync(payload, {
      secret: refreshSecret,
      expiresIn: refreshExpiresIn as any,
    });

    return { accessToken, refreshToken, roles };
  }

  private async saveRefreshToken(userId: string, refreshToken: string) {
    const tokenHash = this.hashToken(refreshToken);

    await this.prisma.refreshToken.create({
      data: {
        userId,
        tokenHash,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });
  }

  private async revokeRefreshToken(refreshToken?: string) {
    if (!refreshToken) return;

    const tokenHash = this.hashToken(refreshToken);

    await this.prisma.refreshToken.updateMany({
      where: {
        tokenHash,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });
  }

  async me(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        profile: true,
        roles: true,
        master: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException('Пользователь не найден');
    }

    return {
      id: user.id,
      email: user.email,
      isActive: user.isActive,
      emailVerifiedAt: user.emailVerifiedAt,
      roles: user.roles.map((r) => r.role),
      profile: user.profile,
      master: user.master,
    };
  }

  private async sendPendingVerificationEmail(params: {
    email: string;
    token: string;
    firstName: string;
  }) {
    const apiPublicUrl =
      this.configService.get<string>('API_PUBLIC_URL') ||
      'https://salon.rpdx.ru/api';

    const verifyUrl = `${apiPublicUrl}/auth/verify-email?token=${params.token}`;

    const html = `
      <div style="font-family: Arial, sans-serif; line-height: 1.5;">
        <h2>Подтверждение регистрации</h2>
        <p>Здравствуйте, ${params.firstName}!</p>
        <p>Для завершения регистрации подтвердите email, перейдя по ссылке ниже:</p>
        <p><a href="${verifyUrl}">${verifyUrl}</a></p>
        <p>Ссылка действует 24 часа.</p>
      </div>
    `;

    const text = `Подтвердите email: ${verifyUrl}`;

    await this.mailService.sendMail({
      to: params.email,
      subject: 'Подтверждение регистрации',
      html,
      text,
    });
  }

  async register(dto: RegisterDto) {
    const email = this.normalizeEmail(dto.email);

    const existingUser = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existingUser) {
      throw new ConflictException('Пользователь с таким email уже существует');
    }

    const existingPending = await this.prisma.pendingRegistration.findUnique({
      where: { email },
    });

    if (existingPending) {
      await this.prisma.pendingRegistration.delete({
        where: { email },
      });
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const token = this.generateToken();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const pending = await this.prisma.pendingRegistration.create({
      data: {
        email,
        passwordHash,
        firstName: dto.firstName.trim(),
        lastName: dto.lastName.trim(),
        patronymic: dto.patronymic?.trim() || null,
        phone: dto.phone?.trim() || null,
        token,
        expiresAt,
      },
    });

    try {
      await this.sendPendingVerificationEmail({
        email: pending.email,
        token: pending.token,
        firstName: pending.firstName,
      });
    } catch (error) {
      await this.prisma.pendingRegistration.delete({
        where: { id: pending.id },
      });
      throw error;
    }

    return {
      success: true,
      requiresEmailVerification: true,
      email: pending.email,
      message: 'Проверьте почту для подтверждения регистрации.',
    };
  }

  async verifyEmail(token: string) {
    if (!token) {
      throw new BadRequestException('Токен подтверждения обязателен');
    }

    const pending = await this.prisma.pendingRegistration.findUnique({
      where: { token },
    });

    if (!pending) {
      throw new BadRequestException('Недействительная ссылка подтверждения');
    }

    if (pending.expiresAt <= new Date()) {
      await this.prisma.pendingRegistration.delete({
        where: { id: pending.id },
      });

      throw new BadRequestException('Срок действия ссылки истёк');
    }

    const existingUser = await this.prisma.user.findUnique({
      where: { email: pending.email },
      select: { id: true },
    });

    if (existingUser) {
      await this.prisma.pendingRegistration.delete({
        where: { id: pending.id },
      });

      throw new ConflictException('Пользователь уже существует');
    }

    await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: pending.email,
          passwordHash: pending.passwordHash,
          emailVerifiedAt: new Date(),
          roles: {
            create: [
              {
                role: Role.CLIENT,
              },
            ],
          },
          profile: {
            create: {
              firstName: pending.firstName,
              lastName: pending.lastName,
              patronymic: pending.patronymic,
              fullName: this.buildFullName(
                pending.lastName,
                pending.firstName,
                pending.patronymic,
              ),
              phone: pending.phone,
            },
          },
        },
      });

      await tx.pendingRegistration.delete({
        where: { id: pending.id },
      });

      return user;
    });

    return { success: true };
  }

  async resendVerification(emailRaw: string) {
    const email = this.normalizeEmail(emailRaw);

    const pending = await this.prisma.pendingRegistration.findUnique({
      where: { email },
    });

    if (!pending) {
      throw new BadRequestException('Заявка на подтверждение не найдена');
    }

    if (pending.expiresAt <= new Date()) {
      await this.prisma.pendingRegistration.delete({
        where: { id: pending.id },
      });

      throw new BadRequestException('Ссылка истекла, зарегистрируйтесь заново');
    }

    const newToken = this.generateToken();

    const updated = await this.prisma.pendingRegistration.update({
      where: { email },
      data: {
        token: newToken,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });

    await this.sendPendingVerificationEmail({
      email: updated.email,
      token: updated.token,
      firstName: updated.firstName,
    });

    return {
      success: true,
      message: 'Письмо подтверждения отправлено повторно',
    };
  }

  async login(dto: LoginDto) {
    const email = this.normalizeEmail(dto.email);

    const user = await this.prisma.user.findUnique({
      where: { email },
      include: {
        profile: true,
        roles: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException('Неверный email или пароль');
    }

    const passwordMatches = await bcrypt.compare(dto.password, user.passwordHash);
    if (!passwordMatches) {
      throw new UnauthorizedException('Неверный email или пароль');
    }

    if (!user.emailVerifiedAt) {
      throw new UnauthorizedException('Подтвердите email перед входом');
    }

    if (!user.isActive) {
      throw new UnauthorizedException('Аккаунт отключён');
    }

    const { accessToken, refreshToken, roles } = await this.signTokens(user);

    await this.saveRefreshToken(user.id, refreshToken);

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        roles,
        profile: user.profile,
      },
    };
  }

  async refresh(refreshToken: string) {
    if (!refreshToken) {
      throw new UnauthorizedException('Refresh token required');
    }

    const tokenHash = this.hashToken(refreshToken);

    const stored = await this.prisma.refreshToken.findFirst({
      where: {
        tokenHash,
        revokedAt: null,
        expiresAt: {
          gt: new Date(),
        },
      },
      include: {
        user: {
          include: {
            profile: true,
            roles: true,
          },
        },
      },
    });

    if (!stored) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const user = stored.user;

    if (!user.emailVerifiedAt) {
      throw new UnauthorizedException('Подтвердите email');
    }

    await this.revokeRefreshToken(refreshToken);

    const { accessToken, refreshToken: newRefreshToken, roles } =
      await this.signTokens(user);

    await this.saveRefreshToken(user.id, newRefreshToken);

    return {
      accessToken,
      refreshToken: newRefreshToken,
      user: {
        id: user.id,
        email: user.email,
        roles,
        profile: user.profile,
      },
    };
  }

  async logout(refreshToken?: string) {
    await this.revokeRefreshToken(refreshToken);
    return { success: true };
  }
}