import { Controller, Get, Patch, Body, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { ProfilesService } from './profiles.service';

@Controller('clients')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ProfilesController {
  constructor(private readonly profilesService: ProfilesService) {}

  @Get('me')
  @Roles(Role.CLIENT, Role.MASTER, Role.ADMIN)
  me(@CurrentUser('userId') userId: string) {
    return this.profilesService.me(userId);
  }

  @Patch('me')
  @Roles(Role.CLIENT, Role.MASTER, Role.ADMIN)
  updateMe(@CurrentUser('userId') userId: string, @Body() dto: UpdateProfileDto) {
    return this.profilesService.updateMe(userId, dto);
  }

  @Get()
  @Roles(Role.ADMIN)
  findAll() {
    return this.profilesService.listAll();
  }
}
