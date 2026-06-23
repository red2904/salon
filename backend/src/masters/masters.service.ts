import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { CreateMasterDto } from './dto/create-master.dto';
import { UpdateMasterDto } from './dto/update-master.dto';

@Injectable()
export class MastersService {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.master.findMany({ include: { services: { include: { service: true } }, user: { include: { profile: true } } } });
  }

  async findOne(id: string) {
    const master = await this.prisma.master.findUnique({
      where: { id },
      include: { services: { include: { service: true } }, user: { include: { profile: true } } },
    });
    if (!master) throw new NotFoundException('Мастер не найден');
    return master;
  }

  async create(dto: CreateMasterDto) {
    const exists = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (exists) throw new BadRequestException('Пользователь с таким email уже существует');

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const firstName = dto.firstName ?? dto.name;
    const lastName = dto.lastName ?? '';
    const patronymic = dto.patronymic ?? '';
    const fullName = [lastName, firstName, patronymic].filter(Boolean).join(' ');

    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        passwordHash,
        roles: { create: [{ role: Role.MASTER }] },
        profile: { create: { firstName, lastName, patronymic, fullName, phone: dto.phone } },
        master: { create: { name: dto.name, specialty: dto.specialty, isActive: dto.isActive ?? true } },
      },
      include: { master: true, profile: true, roles: true },
    });

    return user;
  }

  async update(id: string, dto: UpdateMasterDto) {
    const master = await this.prisma.master.findUnique({ where: { id } });
    if (!master) throw new NotFoundException('Мастер не найден');

    return this.prisma.master.update({
      where: { id },
      data: {
        name: dto.name,
        specialty: dto.specialty,
        isActive: dto.isActive,
      },
    });
  }

  async remove(id: string) {
    const master = await this.prisma.master.findUnique({ where: { id } });
    if (!master) throw new NotFoundException('Мастер не найден');
    await this.prisma.master.delete({ where: { id } });
    return { success: true };
  }
}
