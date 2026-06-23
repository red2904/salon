import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { AppointmentStatus, Role } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { AppointmentsService } from './appointments.service';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { UpdateAppointmentDto } from './dto/update-appointment.dto';

@Controller('appointments')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AppointmentsController {
  constructor(private readonly appointmentsService: AppointmentsService) {}

  @Get()
  @Roles(Role.ADMIN, Role.MASTER, Role.CLIENT)
  findAll(
    @CurrentUser() actor: { userId: string; roles: Role[] },
    @Query('scope') scope?: string,
    @Query('date') date?: string,
    @Query('masterId') masterId?: string,
    @Query('status') status?: AppointmentStatus,
  ) {
    return this.appointmentsService.findAll(actor, { scope, date, masterId, status });
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.MASTER, Role.CLIENT)
  findOne(@Param('id') id: string, @CurrentUser() actor: { userId: string; roles: Role[] }) {
    return this.appointmentsService.findOne(id, actor);
  }

  @Post()
  @Roles(Role.CLIENT, Role.ADMIN)
  create(@CurrentUser() actor: { userId: string; roles: Role[] }, @Body() dto: CreateAppointmentDto) {
    return this.appointmentsService.create(actor, dto);
  }

  @Patch(':id')
  @Roles(Role.ADMIN, Role.MASTER, Role.CLIENT)
  update(
    @Param('id') id: string,
    @CurrentUser() actor: { userId: string; roles: Role[] },
    @Body() dto: UpdateAppointmentDto,
  ) {
    return this.appointmentsService.update(id, actor, dto);
  }

  @Post(':id/cancel')
  @Roles(Role.ADMIN, Role.MASTER, Role.CLIENT)
  cancel(@Param('id') id: string, @CurrentUser() actor: { userId: string; roles: Role[] }) {
    return this.appointmentsService.cancel(id, actor);
  }

  @Post(':id/complete')
  @Roles(Role.ADMIN, Role.MASTER)
  complete(@Param('id') id: string, @CurrentUser() actor: { userId: string; roles: Role[] }) {
    return this.appointmentsService.complete(id, actor);
  }

  @Delete(':id')
  @Roles(Role.ADMIN, Role.MASTER, Role.CLIENT)
  remove(@Param('id') id: string, @CurrentUser() actor: { userId: string; roles: Role[] }) {
    return this.appointmentsService.remove(id, actor);
  }
}
