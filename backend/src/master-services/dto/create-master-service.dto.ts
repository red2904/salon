import { IsInt, IsOptional, IsUUID, Min } from 'class-validator';

export class CreateMasterServiceDto {
  @IsOptional()
  @IsUUID()
  masterId?: string;

  @IsUUID()
  serviceId!: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  durationMinutes?: number;
}
