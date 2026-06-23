import { IsDateString, IsOptional, IsString, IsUUID } from 'class-validator';

export class CreateAvailabilityDto {
  @IsOptional()
  @IsUUID()
  masterId?: string;

  @IsDateString()
  availableDate!: string;

  @IsString()
  startTime!: string;

  @IsString()
  endTime!: string;
}
