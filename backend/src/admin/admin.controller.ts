import { Body, Controller, Delete, Get, Post, Query, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { AdminService } from './admin.service';

@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('user-roles')
  listUserRoles() {
    return this.adminService.listUserRoles();
  }

  @Get('profiles-lite')
  profilesLite() {
    return [];
  }

  @Get('stats')
  stats() {
    return { ok: true };
  }

  @Delete('user-roles')
  removeUserRole(@Query('userId') userId: string, @Query('role') role: Role) {
    return this.adminService.removeUserRole(userId, role);
  }

  @Post('user-roles')
  addUserRole(@Body() body: { userId: string; role: Role }) {
    return this.adminService.addUserRole(body.userId, body.role);
  }
}
