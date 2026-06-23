import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { BroadcastService } from './broadcast.service';
import { CreateBroadcastDto } from './dto/create-broadcast.dto';
import { SendPersonalBroadcastDto } from './dto/send-personal-broadcast.dto';

@Controller('broadcast')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class BroadcastController {
  constructor(private readonly broadcastService: BroadcastService) {}

  @Post()
  send(@Body() dto: CreateBroadcastDto) {
    return this.broadcastService.send(dto);
  }

  @Post('personal')
  sendPersonal(@Body() dto: SendPersonalBroadcastDto) {
    return this.broadcastService.sendPersonal(dto);
  }

  @Get('personal/sent')
  getSentRecommendationKeys() {
    return this.broadcastService.getSentRecommendationKeys();
  }

  @Post('personal/sync-statuses')
  syncPersonalStatuses() {
    return this.broadcastService.syncRecommendationStatuses();
  }
}
