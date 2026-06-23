import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { ProfilesModule } from './profiles/profiles.module';
import { ServicesModule } from './services/services.module';
import { MastersModule } from './masters/masters.module';
import { MasterServicesModule } from './master-services/master-services.module';
import { MasterAvailabilityModule } from './master-availability/master-availability.module';
import { AppointmentsModule } from './appointments/appointments.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { BroadcastModule } from './broadcast/broadcast.module';
import { AdminModule } from './admin/admin.module';
import { MailModule } from './mail/mail.module';
import { SettingsModule } from './settings/settings.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    UsersModule,
    ProfilesModule,
    ServicesModule,
    MastersModule,
    MasterServicesModule,
    MasterAvailabilityModule,
    AppointmentsModule,
    AnalyticsModule,
    BroadcastModule,
    AdminModule,
    MailModule,
    SettingsModule,
  ],
})
export class AppModule {}
