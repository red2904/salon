import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAvailabilityDto } from './dto/create-availability.dto';
import { UpdateAvailabilityDto } from './dto/update-availability.dto';

@Injectable()
export class MasterAvailabilityService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(filters: { masterId?: string; availableDate?: string; onlyFree?: boolean }) {
    return this.prisma.masterAvailability.findMany({
      where: {
        masterId: filters.masterId,
        availableDate: filters.availableDate ? new Date(filters.availableDate) : undefined,
        isBooked: filters.onlyFree ? false : undefined,
      },
      include: { master: true, appointment: true },
      orderBy: [{ availableDate: 'asc' }, { startTime: 'asc' }],
    });
  }

  private async resolveMasterId(actor: { userId: string; roles: Role[] }, masterId?: string) {
    if (actor.roles.includes(Role.ADMIN) && masterId) return masterId;
    const master = await this.prisma.master.findUnique({ where: { userId: actor.userId } });
    if (!master) throw new NotFoundException('Профиль мастера не найден');
    return master.id;
  }

  async create(actor: { userId: string; roles: Role[] }, dto: CreateAvailabilityDto) {
    const masterId = await this.resolveMasterId(actor, dto.masterId);
    try {
      return await this.prisma.masterAvailability.create({
        data: {
          masterId,
          availableDate: new Date(dto.availableDate),
          startTime: dto.startTime,
          endTime: dto.endTime,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new BadRequestException('Такой слот уже существует');
      }
      throw error;
    }
  }

  async update(id: string, actor: { userId: string; roles: Role[] }, dto: UpdateAvailabilityDto) {
    const slot = await this.prisma.masterAvailability.findUnique({ where: { id }, include: { master: true } });
    if (!slot) throw new NotFoundException('Слот не найден');
    if (slot.isBooked) throw new BadRequestException('Нельзя редактировать занятый слот');

    if (actor.roles.includes(Role.MASTER) && !actor.roles.includes(Role.ADMIN) && slot.master.userId !== actor.userId) {
      throw new BadRequestException('Нельзя редактировать слот другого мастера');
    }

    return this.prisma.masterAvailability.update({
      where: { id },
      data: {
        availableDate: dto.availableDate ? new Date(dto.availableDate) : undefined,
        startTime: dto.startTime,
        endTime: dto.endTime,
      },
    });
  }

  async remove(id: string, actor: { userId: string; roles: Role[] }) {
    const slot = await this.prisma.masterAvailability.findUnique({ where: { id }, include: { master: true } });
    if (!slot) throw new NotFoundException('Слот не найден');
    if (slot.isBooked) throw new BadRequestException('Нельзя удалить занятый слот');

    if (actor.roles.includes(Role.MASTER) && !actor.roles.includes(Role.ADMIN) && slot.master.userId !== actor.userId) {
      throw new BadRequestException('Нельзя удалить слот другого мастера');
    }

    await this.prisma.masterAvailability.delete({ where: { id } });
    return { success: true };
  }
}
