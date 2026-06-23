import { Injectable } from '@nestjs/common';
import { AppointmentStatus, RecommendationSendStatus } from '@prisma/client';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBroadcastDto } from './dto/create-broadcast.dto';
import { SendPersonalBroadcastDto } from './dto/send-personal-broadcast.dto';

@Injectable()
export class BroadcastService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
  ) {}

  private buildEmailHtml(text: string): string {
    return `<div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px">
      ${text.split('\n').map((line) => `<p style="margin:0 0 8px">${line}</p>`).join('')}
    </div>`;
  }

  async getSentRecommendationKeys() {
    const items = await this.prisma.recommendationSend.findMany({
      where: {
        status: {
          in: [
            RecommendationSendStatus.SENT,
            RecommendationSendStatus.BOOKED,
            RecommendationSendStatus.COMPLETED,
            RecommendationSendStatus.DISMISSED,
          ],
        },
      },
      select: { recommendationKey: true, status: true },
    });

    return {
      items: items.map((x) => x.recommendationKey),
      statuses: items,
      total: items.length,
    };
  }

  async syncRecommendationStatuses() {
    const active = await this.prisma.recommendationSend.findMany({
      where: {
        status: { in: [RecommendationSendStatus.SENT, RecommendationSendStatus.BOOKED] },
      },
      select: { id: true, clientId: true, sentAt: true },
    });

    let booked = 0;
    let completed = 0;

    for (const rec of active) {
      const appointment = await this.prisma.appointment.findFirst({
        where: {
          clientUserId: rec.clientId,
          createdAt: { gte: rec.sentAt },
        },
        orderBy: [{ createdAt: 'asc' }],
        select: { id: true, status: true },
      });

      if (!appointment) continue;

      if (appointment.status === AppointmentStatus.COMPLETED) {
        await this.prisma.recommendationSend.update({
          where: { id: rec.id },
          data: {
            status: RecommendationSendStatus.COMPLETED,
            bookedAppointmentId: appointment.id,
            completedAppointmentId: appointment.id,
          },
        });
        completed += 1;
      } else {
        await this.prisma.recommendationSend.update({
          where: { id: rec.id },
          data: {
            status: RecommendationSendStatus.BOOKED,
            bookedAppointmentId: appointment.id,
          },
        });
        booked += 1;
      }
    }

    return { success: true, scanned: active.length, booked, completed };
  }

  async send(dto: CreateBroadcastDto) {
    const audience = dto.audience || 'all';
    const inactiveDays = dto.inactiveDays || (audience === 'lost' ? 90 : 30);

    const borderDate = new Date();
    borderDate.setDate(borderDate.getDate() - inactiveDays);

    let recipients: Array<{ userId: string; email: string; fullName: string | null }> = [];

    if (audience === 'all') {
      const profiles = await this.prisma.profile.findMany({
        select: {
          userId: true,
          fullName: true,
          user: { select: { email: true } },
        },
      });
      recipients = profiles.map((p) => ({
        userId: p.userId,
        email: p.user.email,
        fullName: p.fullName,
      }));
    } else {
      const profiles = await this.prisma.profile.findMany({
        select: {
          userId: true,
          fullName: true,
          user: {
            select: {
              email: true,
              appointments: {
                where: { status: { in: [AppointmentStatus.COMPLETED, AppointmentStatus.UPCOMING] } },
                orderBy: [{ appointmentDate: 'desc' }, { createdAt: 'desc' }],
                take: 1,
                select: { appointmentDate: true, createdAt: true },
              },
            },
          },
        },
      });

      recipients = profiles
        .filter((profile) => {
          const lastAppointment = profile.user.appointments[0];
          if (!lastAppointment) return audience === 'lost';
          const lastSeenAt = lastAppointment.appointmentDate || lastAppointment.createdAt;
          return lastSeenAt < borderDate;
        })
        .map((profile) => ({
          userId: profile.userId,
          email: profile.user.email,
          fullName: profile.fullName,
        }));
    }

    const total = recipients.length;
    let attempted = 0;
    let sent = 0;
    let failed = 0;

    for (const recipient of recipients) {
      attempted += 1;
      try {
        await this.mailService.sendMail({
          to: recipient.email,
          subject: 'Сообщение от салона',
          html: this.buildEmailHtml(dto.message),
          text: dto.message,
        });
        sent += 1;
      } catch {
        failed += 1;
      }
    }

    return {
      success: true,
      audience,
      inactiveDays: audience === 'all' ? null : inactiveDays,
      queued: total,
      total,
      attempted,
      sent,
      failed,
      blocked: 0,
    };
  }

  async sendPersonal(dto: SendPersonalBroadcastDto) {
    const inputItems = dto.items || [];
    const uniqueClientIds = Array.from(new Set(inputItems.map((x) => x.clientId)));

    const profiles = await this.prisma.profile.findMany({
      where: { userId: { in: uniqueClientIds } },
      select: {
        userId: true,
        fullName: true,
        user: { select: { email: true } },
      },
    });

    const profileMap = new Map(profiles.map((p) => [p.userId, p]));
    const itemMap = new Map(inputItems.map((x) => [x.clientId, x]));

    let total = 0;
    let attempted = 0;
    let sent = 0;
    let failed = 0;
    let skipped = 0;

    const results: Array<{
      clientId: string;
      fullName: string | null;
      status: 'sent' | 'failed' | 'skipped';
      reason?: string;
      recommendationKey?: string;
    }> = [];

    for (const clientId of uniqueClientIds) {
      total += 1;
      const profile = profileMap.get(clientId);
      const item = itemMap.get(clientId);

      if (!profile) {
        skipped += 1;
        results.push({ clientId, fullName: null, status: 'skipped', reason: 'Профиль не найден' });
        continue;
      }

      if (!item?.message?.trim()) {
        skipped += 1;
        results.push({ clientId, fullName: profile.fullName, status: 'skipped', reason: 'Пустое сообщение', recommendationKey: item?.recommendationKey });
        continue;
      }

      attempted += 1;
      try {
        await this.mailService.sendMail({
          to: profile.user.email,
          subject: 'Персональное предложение от салона',
          html: this.buildEmailHtml(item.message.trim()),
          text: item.message.trim(),
        });
        sent += 1;

        if (item.recommendationKey) {
          await this.prisma.recommendationSend.upsert({
            where: { recommendationKey: item.recommendationKey },
            update: {
              clientId,
              messageText: item.message.trim(),
              segment: item.segment || null,
              offerType: item.offerType || null,
              status: RecommendationSendStatus.SENT,
              sentAt: new Date(),
            },
            create: {
              clientId,
              recommendationKey: item.recommendationKey,
              messageText: item.message.trim(),
              segment: item.segment || null,
              offerType: item.offerType || null,
              status: RecommendationSendStatus.SENT,
            },
          });
        }

        results.push({ clientId, fullName: profile.fullName, status: 'sent', recommendationKey: item?.recommendationKey });
      } catch {
        failed += 1;

        if (item?.recommendationKey) {
          await this.prisma.recommendationSend.upsert({
            where: { recommendationKey: item.recommendationKey },
            update: {
              clientId,
              messageText: item.message.trim(),
              segment: item.segment || null,
              offerType: item.offerType || null,
              status: RecommendationSendStatus.FAILED,
              sentAt: new Date(),
            },
            create: {
              clientId,
              recommendationKey: item.recommendationKey,
              messageText: item.message.trim(),
              segment: item.segment || null,
              offerType: item.offerType || null,
              status: RecommendationSendStatus.FAILED,
            },
          });
        }

        results.push({
          clientId,
          fullName: profile.fullName,
          status: 'failed',
          reason: 'Ошибка отправки письма',
          recommendationKey: item?.recommendationKey,
        });
      }
    }

    return { success: true, mode: 'personal', total, attempted, sent, failed, blocked: 0, skipped, results };
  }
}
