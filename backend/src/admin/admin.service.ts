import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  listUserRoles() {
    return this.prisma.userRole.findMany({ orderBy: { userId: 'asc' } });
  }

  async addUserRole(userId: string, role: Role) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('Пользователь не найден');

    const exists = await this.prisma.userRole.findFirst({ where: { userId, role } });
    if (exists) throw new BadRequestException('Роль уже назначена');

    if (role === Role.MASTER) {
      const profile = await this.prisma.profile.findUnique({ where: { userId } });
      const master = await this.prisma.master.findUnique({ where: { userId } });
      if (!master) {
        await this.prisma.master.create({
          data: {
            userId,
            name: profile?.fullName || user.email,
            specialty: 'Мастер',
            isActive: true,
          },
        });
      }
    }

    return this.prisma.userRole.create({ data: { userId, role } });
  }

  async removeUserRole(userId: string, role: Role) {
    if (role === Role.CLIENT) throw new BadRequestException('Нельзя удалить базовую роль CLIENT');
    const item = await this.prisma.userRole.findFirst({ where: { userId, role } });
    if (!item) throw new NotFoundException('Роль не найдена');

    await this.prisma.userRole.delete({ where: { id: item.id } });
    return { success: true };
  }
}
