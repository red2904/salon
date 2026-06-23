import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateProfileDto } from './dto/update-profile.dto';

@Injectable()
export class ProfilesService {
  constructor(private readonly prisma: PrismaService) {}

  async me(userId: string) {
    const profile = await this.prisma.profile.findUnique({ where: { userId } });
    if (!profile) throw new NotFoundException('Профиль не найден');
    return profile;
  }

  async updateMe(userId: string, dto: UpdateProfileDto) {
    const current = await this.prisma.profile.findUnique({ where: { userId } });
    if (!current) throw new NotFoundException('Профиль не найден');

    const firstName = dto.firstName ?? current.firstName;
    const lastName = dto.lastName ?? current.lastName;
    const patronymic = dto.patronymic ?? current.patronymic;
    const fullName = [lastName, firstName, patronymic].filter(Boolean).join(' ');

    return this.prisma.profile.update({
      where: { userId },
      data: {
        firstName,
        lastName,
        patronymic,
        fullName,
        phone: dto.phone ?? current.phone,
        birthDate: dto.birthDate ? new Date(dto.birthDate) : current.birthDate,
        avatarUrl: dto.avatarUrl ?? current.avatarUrl,
      },
    });
  }

  listAll() {
    return this.prisma.profile.findMany({ orderBy: { createdAt: 'desc' } });
  }
}
