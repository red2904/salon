import { IsIn, IsInt, IsOptional, IsString, Min } from 'class-validator';

export class CreateBroadcastDto {
  @IsString()
  message!: string;

  @IsOptional()
  @IsString()
  @IsIn(['all', 'inactive', 'lost'])
  audience?: 'all' | 'inactive' | 'lost';

  @IsOptional()
  @IsInt()
  @Min(1)
  inactiveDays?: number;
}
