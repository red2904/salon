import { Injectable } from '@nestjs/common';
import { AppointmentStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async revenue() {
    const completed = await this.prisma.appointment.findMany({
      where: { status: AppointmentStatus.COMPLETED },
      include: { service: true },
    });

    const totalRevenue = completed.reduce((sum, item) => sum + item.service.price, 0);
    const byService = completed.reduce<Record<string, { count: number; revenue: number }>>((acc, item) => {
      const key = item.service.name;
      acc[key] ??= { count: 0, revenue: 0 };
      acc[key].count += 1;
      acc[key].revenue += item.service.price;
      return acc;
    }, {});

    return { totalRevenue, completedAppointments: completed.length, byService };
  }

  async clients() {
    const totalClients = await this.prisma.user.count({ where: { roles: { some: { role: 'CLIENT' as any } } } });
    const withEmail = await this.prisma.user.count({
      where: { roles: { some: { role: 'CLIENT' as any } }, emailVerifiedAt: { not: null } },
    });
    const recentAppointments = await this.prisma.appointment.groupBy({
      by: ['clientUserId'],
      _count: { clientUserId: true },
    });

    return {
      totalClients,
      withEmail,
      activeClients: recentAppointments.length,
    };
  }

  async dashboard() {
    const [revenue, clients, appointmentsCount] = await Promise.all([
      this.revenue(),
      this.clients(),
      this.prisma.appointment.count(),
    ]);

    return { revenue, clients, appointmentsCount };
  }
}
