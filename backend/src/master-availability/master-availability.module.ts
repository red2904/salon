import { Module } from '@nestjs/common';
import { MasterAvailabilityController } from './master-availability.controller';
import { MasterAvailabilityService } from './master-availability.service';

@Module({ controllers: [MasterAvailabilityController], providers: [MasterAvailabilityService], exports: [MasterAvailabilityService] })
export class MasterAvailabilityModule {}
