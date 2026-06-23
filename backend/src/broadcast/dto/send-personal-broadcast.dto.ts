import {
  ArrayMaxSize,
  IsArray,
  IsOptional,
  IsString,
  IsUUID,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class PersonalBroadcastItemDto {
  @IsUUID('4')
  clientId!: string;

  @IsString()
  message!: string;

  @IsOptional()
  @IsString()
  recommendationKey?: string;

  @IsOptional()
  @IsString()
  segment?: string;

  @IsOptional()
  @IsString()
  offerType?: string;
}

export class SendPersonalBroadcastDto {
  @IsArray()
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => PersonalBroadcastItemDto)
  items!: PersonalBroadcastItemDto[];
}
