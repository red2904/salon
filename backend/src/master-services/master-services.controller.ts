import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { CreateMasterServiceDto } from './dto/create-master-service.dto';
import { UpdateMasterServiceDto } from './dto/update-master-service.dto';
import { MasterServicesService } from './master-services.service';

@Controller('master-services')
export class MasterServicesController {
  constructor(private readonly masterServicesService: MasterServicesService) {}

  @Get()
  findAll(@Query('masterId') masterId?: string) {
    return this.masterServicesService.findAll(masterId);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Post()
  @Roles(Role.ADMIN, Role.MASTER)
  create(
    @CurrentUser() actor: { userId: string; roles: Role[] },
    @Body() dto: CreateMasterServiceDto,
  ) {
    return this.masterServicesService.create(actor, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Patch(':id')
  @Roles(Role.ADMIN, Role.MASTER)
  update(
    @Param('id') id: string,
    @CurrentUser() actor: { userId: string; roles: Role[] },
    @Body() dto: UpdateMasterServiceDto,
  ) {
    return this.masterServicesService.update(id, actor, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Delete(':id')
  @Roles(Role.ADMIN, Role.MASTER)
  remove(@Param('id') id: string, @CurrentUser() actor: { userId: string; roles: Role[] }) {
    return this.masterServicesService.remove(id, actor);
  }
}
