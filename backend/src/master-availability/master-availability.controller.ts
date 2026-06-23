import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { CreateAvailabilityDto } from './dto/create-availability.dto';
import { MasterAvailabilityService } from './master-availability.service';
import { UpdateAvailabilityDto } from './dto/update-availability.dto';

@Controller('master-availability')
export class MasterAvailabilityController {
  constructor(private readonly availabilityService: MasterAvailabilityService) {}

  @Get()
  findAll(
    @Query('masterId') masterId?: string,
    @Query('availableDate') availableDate?: string,
    @Query('onlyFree') onlyFree?: string,
  ) {
    return this.availabilityService.findAll({ masterId, availableDate, onlyFree: onlyFree === 'true' });
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.MASTER)
  @Post()
  create(@CurrentUser() actor: { userId: string; roles: Role[] }, @Body() dto: CreateAvailabilityDto) {
    return this.availabilityService.create(actor, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.MASTER)
  @Patch(':id')
  update(@Param('id') id: string, @CurrentUser() actor: { userId: string; roles: Role[] }, @Body() dto: UpdateAvailabilityDto) {
    return this.availabilityService.update(id, actor, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.MASTER)
  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() actor: { userId: string; roles: Role[] }) {
    return this.availabilityService.remove(id, actor);
  }
}
