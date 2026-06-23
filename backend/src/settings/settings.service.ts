import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateSettingsDto } from './dto/update-settings.dto';

const DEFAULT_SETTINGS = {
  name: 'Порядок',
  phone: '+7 (495) 123-45-67',
  address: 'Москва, ул. Пример, 12',
  email: 'info@poryadok.ru',
  workHours: '09:00 – 21:00',
};

@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async getSettings() {
    const existing = await this.prisma.salonSettings.findFirst({ orderBy: { createdAt: 'asc' } });
    if (existing) return existing;

    return this.prisma.salonSettings.create({ data: DEFAULT_SETTINGS });
  }

  async updateSettings(dto: UpdateSettingsDto) {
    const existing = await this.prisma.salonSettings.findFirst({ orderBy: { createdAt: 'asc' } });
    if (!existing) {
      return this.prisma.salonSettings.create({
        data: {
          name: dto.name ?? DEFAULT_SETTINGS.name,
          phone: dto.phone ?? DEFAULT_SETTINGS.phone,
          address: dto.address ?? DEFAULT_SETTINGS.address,
          email: dto.email ?? DEFAULT_SETTINGS.email,
          workHours: dto.workHours ?? DEFAULT_SETTINGS.workHours,
        },
      });
    }

    return this.prisma.salonSettings.update({
      where: { id: existing.id },
      data: {
        name: dto.name ?? existing.name,
        phone: dto.phone ?? existing.phone,
        address: dto.address ?? existing.address,
        email: dto.email ?? existing.email,
        workHours: dto.workHours ?? existing.workHours,
      },
    });
  }
}
