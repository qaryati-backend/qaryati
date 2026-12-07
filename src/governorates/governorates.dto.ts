import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

function normalize(value: unknown) {
  return typeof value === 'string'
    ? value.normalize('NFC').trim().replace(/\s+/gu, ' ')
    : value;
}

export class CreateGovernorateDto {
  @Transform(({ value }: { value: unknown }) => normalize(value))
  @IsString()
  @Length(1, 100)
  @Matches(/\p{Script=Arabic}/u, {
    message: 'nameAr must contain an Arabic name',
  })
  nameAr: string;

  @Transform(({ value }: { value: unknown }) =>
    normalize(value) === '' ? undefined : normalize(value),
  )
  @IsOptional()
  @IsString()
  @Length(1, 100)
  nameEn?: string;
}

export class ListGovernoratesDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => normalize(value))
  @IsString()
  @MaxLength(100)
  q?: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10000)
  page = 1;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;

  @IsIn(['nameAr', 'nameEn'])
  sort: 'nameAr' | 'nameEn' = 'nameEn';

  @IsIn(['asc', 'desc'])
  order: 'asc' | 'desc' = 'asc';
}

export class GovernorateIdDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  id: number;
}
