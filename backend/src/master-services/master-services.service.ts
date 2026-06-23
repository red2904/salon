import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateMasterServiceDto } from './dto/create-master-service.dto';
import { UpdateMasterServiceDto } from './dto/update-master-service.dto';

@Injectable()
export class MasterServicesService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(masterId?: string) {
    return this.prisma.masterService.findMany({
      where: masterId ? { masterId } : undefined,
      include: { master: true, service: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(actor: { userId: string; roles: Role[] }, dto: CreateMasterServiceDto) {
    let targetMasterId = dto.masterId;
    if (actor.roles.includes(Role.MASTER) && !actor.roles.includes(Role.ADMIN)) {
      const master = await this.prisma.master.findUnique({ where: { userId: actor.userId } });
      if (!master) throw new NotFoundException('Профиль мастера не найден');
      targetMasterId = master.id;
    }

    if (!targetMasterId) throw new BadRequestException('masterId обязателен');

    const service = await this.prisma.service.findUnique({ where: { id: dto.serviceId } });
    if (!service || !service.isActive) throw new BadRequestException('Услуга недоступна');

    const existing = await this.prisma.masterService.findFirst({
      where: { masterId: targetMasterId, serviceId: dto.serviceId },
    });
    if (existing) throw new BadRequestException('Услуга уже привязана к мастеру');

    if (!dto.durationMinutes || dto.durationMinutes < 1) {
      throw new BadRequestException('durationMinutes должен быть больше 0');
    }

    return this.prisma.masterService.create({
      data: {
        masterId: targetMasterId,
        serviceId: dto.serviceId,
        durationMinutes: dto.durationMinutes,
      },
      include: { master: true, service: true },
    });
  }

  async update(id: string, actor: { userId: string; roles: Role[] }, dto: UpdateMasterServiceDto) {
    const item = await this.prisma.masterService.findUnique({
      where: { id },
      include: { master: true, service: true },
    });
    if (!item) throw new NotFoundException('Связь мастер-услуга не найдена');

    if (actor.roles.includes(Role.MASTER) && !actor.roles.includes(Role.ADMIN) && item.master.userId !== actor.userId) {
      throw new BadRequestException('Нельзя изменять услуги другого мастера');
    }

    return this.prisma.masterService.update({
      where: { id },
      data: {
        durationMinutes: dto.durationMinutes ?? undefined,
      },
      include: { master: true, service: true },
    });
  }

  async remove(id: string, actor: { userId: string; roles: Role[] }) {
    const item = await this.prisma.masterService.findUnique({ where: { id }, include: { master: true } });
    if (!item) throw new NotFoundException('Связь мастер-услуга не найдена');

    if (actor.roles.includes(Role.MASTER) && !actor.roles.includes(Role.ADMIN) && item.master.userId !== actor.userId) {
      throw new BadRequestException('Нельзя изменять услуги другого мастера');
    }

    await this.prisma.masterService.delete({ where: { id } });
    return { success: true };
  }
}
