import { IsDateString, IsOptional, IsString, IsUUID } from 'class-validator';

export class CreateAppointmentDto {
  @IsUUID()
  masterId!: string;

  @IsUUID()
  serviceId!: string;

  @IsDateString()
  appointmentDate!: string;

  @IsString()
  startTime!: string;

  @IsOptional()
  @IsString()
  notes?: string;
}
