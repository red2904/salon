import { IsInt, IsOptional, Min } from 'class-validator';

export class UpdateMasterServiceDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  durationMinutes?: number;
}
