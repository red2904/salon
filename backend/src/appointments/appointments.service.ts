import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { AppointmentStatus, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { UpdateAppointmentDto } from './dto/update-appointment.dto';

@Injectable()
export class AppointmentsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(actor: { userId: string; roles: Role[] }, query: { scope?: string; date?: string; masterId?: string; status?: AppointmentStatus }) {
    let where: Record<string, unknown> = {};

    if (actor.roles.includes(Role.CLIENT) && !actor.roles.includes(Role.ADMIN) && !actor.roles.includes(Role.MASTER)) {
      where.clientUserId = actor.userId;
    }

    if (actor.roles.includes(Role.MASTER) && !actor.roles.includes(Role.ADMIN) && query.scope === 'my') {
      const master = await this.prisma.master.findUnique({ where: { userId: actor.userId } });
      if (!master) throw new NotFoundException('Профиль мастера не найден');
      where.masterId = master.id;
    }

    if (actor.roles.includes(Role.ADMIN)) {
      if (query.masterId) where.masterId = query.masterId;
    }

    if (query.date) where.appointmentDate = new Date(query.date);
    if (query.status) where.status = query.status;

    return this.prisma.appointment.findMany({
      where,
      include: {
        client: { include: { profile: true } },
        master: true,
        service: true,
      },
      orderBy: [{ appointmentDate: 'asc' }, { startTime: 'asc' }],
    });
  }

  async findOne(id: string, actor: { userId: string; roles: Role[] }) {
    const appointment = await this.prisma.appointment.findUnique({
      where: { id },
      include: { client: { include: { profile: true } }, master: true, service: true },
    });
    if (!appointment) throw new NotFoundException('Запись не найдена');

    const isAdmin = actor.roles.includes(Role.ADMIN);
    const isOwner = appointment.clientUserId === actor.userId;
    const master = actor.roles.includes(Role.MASTER)
      ? await this.prisma.master.findUnique({ where: { userId: actor.userId } })
      : null;
    const isMasterOwner = !!master && appointment.masterId === master.id;

    if (!isAdmin && !isOwner && !isMasterOwner) throw new ForbiddenException('Нет доступа');
    return appointment;
  }

  async create(actor: { userId: string; roles: Role[] }, dto: CreateAppointmentDto) {
    const [service, master, slot, masterService] = await Promise.all([
      this.prisma.service.findUnique({ where: { id: dto.serviceId } }),
      this.prisma.master.findUnique({ where: { id: dto.masterId } }),
      this.prisma.masterAvailability.findFirst({
        where: {
          masterId: dto.masterId,
          availableDate: new Date(dto.appointmentDate),
          startTime: dto.startTime,
        },
      }),
      this.prisma.masterService.findFirst({ where: { masterId: dto.masterId, serviceId: dto.serviceId } }),
    ]);

    if (!service || !service.isActive) throw new BadRequestException('Услуга недоступна');
    if (!master || !master.isActive) throw new BadRequestException('Мастер недоступен');
    if (!masterService) throw new BadRequestException('Мастер не оказывает эту услугу');
    if (!slot) throw new BadRequestException('Слот не найден');
    if (slot.isBooked) throw new BadRequestException('Слот уже занят');

    const requiredEndTime = this.addMinutes(dto.startTime, masterService.durationMinutes);
    if (slot.endTime < requiredEndTime) {
      throw new BadRequestException('Слот слишком короткий для этой услуги');
    }

    return this.prisma.$transaction(async (tx) => {
      const appointment = await tx.appointment.create({
        data: {
          clientUserId: actor.userId,
          masterId: dto.masterId,
          serviceId: dto.serviceId,
          appointmentDate: new Date(dto.appointmentDate),
          startTime: dto.startTime,
          endTime: slot.endTime,
          status: "UPCOMING",
          notes: dto.notes,
        },
        include: { master: true, service: true },
      });

      await tx.masterAvailability.update({
        where: { id: slot.id },
        data: { isBooked: true, appointmentId: appointment.id },
      });

      return appointment;
    });
  }

  async update(id: string, actor: { userId: string; roles: Role[] }, dto: UpdateAppointmentDto) {
    const appointment = await this.prisma.appointment.findUnique({ where: { id }, include: { master: true } });
    if (!appointment) throw new NotFoundException('Запись не найдена');

    const isAdmin = actor.roles.includes(Role.ADMIN);
    const isOwner = appointment.clientUserId === actor.userId;
    const master = actor.roles.includes(Role.MASTER)
      ? await this.prisma.master.findUnique({ where: { userId: actor.userId } })
      : null;
    const isMasterOwner = !!master && appointment.masterId === master.id;

    if (!isAdmin && !isOwner && !isMasterOwner) throw new ForbiddenException('Нет доступа');

    return this.prisma.appointment.update({ where: { id }, data: dto });
  }

  async cancel(id: string, actor: { userId: string; roles: Role[] }) {
    const appointment = await this.findOne(id, actor);

    return this.prisma.$transaction(async (tx) => {
      await tx.appointment.update({ where: { id }, data: { status: AppointmentStatus.CANCELLED } });
      await tx.masterAvailability.updateMany({
        where: { appointmentId: id },
        data: { isBooked: false, appointmentId: null },
      });
      return { success: true };
    });
  }

  async complete(id: string, actor: { userId: string; roles: Role[] }) {
    const appointment = await this.findOne(id, actor);
    const isAdmin = actor.roles.includes(Role.ADMIN);
    const master = actor.roles.includes(Role.MASTER)
      ? await this.prisma.master.findUnique({ where: { userId: actor.userId } })
      : null;
    if (!isAdmin && (!master || master.id !== appointment.masterId)) {
      throw new ForbiddenException('Только мастер или админ могут завершать запись');
    }

    await this.prisma.appointment.update({ where: { id }, data: { status: AppointmentStatus.COMPLETED } });
    return { success: true };
  }

  async remove(id: string, actor: { userId: string; roles: Role[] }) {
    await this.findOne(id, actor);
    return this.prisma.$transaction(async (tx) => {
      await tx.masterAvailability.updateMany({ where: { appointmentId: id }, data: { isBooked: false, appointmentId: null } });
      await tx.appointment.delete({ where: { id } });
      return { success: true };
    });
  }

  private addMinutes(time: string, minutes: number) {
    const [hours, mins] = time.split(':').map(Number);
    const total = hours * 60 + mins + minutes;
    const h = String(Math.floor(total / 60)).padStart(2, '0');
    const m = String(total % 60).padStart(2, '0');
    return `${h}:${m}`;
  }
}
