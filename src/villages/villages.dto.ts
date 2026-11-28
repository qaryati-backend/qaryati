import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

const normalize = (value: unknown) =>
  typeof value === 'string'
    ? value.normalize('NFC').trim().replace(/\s+/gu, ' ')
    : value;

export class VillageAliasDto {
  @Transform(({ value }: { value: unknown }) => normalize(value))
  @IsString()
  @Length(1, 150)
  name: string;

  @IsIn(['ALTERNATIVE', 'TRANSLITERATION', 'FORMER', 'HISTORICAL'])
  kind: 'ALTERNATIVE' | 'TRANSLITERATION' | 'FORMER' | 'HISTORICAL';

  @IsOptional()
  @IsString()
  @Length(1, 35)
  language?: string | null;
}

export class CreateVillageDto {
  @Transform(({ value }: { value: unknown }) => normalize(value))
  @IsString()
  @Length(1, 150)
  @Matches(/\p{Script=Arabic}/u, {
    message: 'nameAr must contain an Arabic name',
  })
  nameAr: string;

  @Transform(({ value }: { value: unknown }) => normalize(value))
  @IsOptional()
  @IsString()
  @MaxLength(150)
  nameEn?: string | null;

  @IsInt()
  @Min(1)
  @Max(2147483647)
  governorateId: number;

  @Transform(({ value }: { value: unknown }) => normalize(value))
  @IsOptional()
  @IsString()
  @MaxLength(200)
  localAuthority?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  locationDescription?: string | null;

  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(-90)
  @Max(90)
  latitude?: number | null;

  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(-180)
  @Max(180)
  longitude?: number | null;

  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  elevationMeters?: number | null;

  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0.000000001)
  landAreaKm2?: number | null;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsOptional()
  @IsString()
  @Length(1, 12000)
  historicalOverview?: string | null;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsOptional()
  @IsString()
  @Length(1, 2000)
  namingOrigin?: string | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(2147483647)
  overviewSourceId?: number | null;

  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => VillageAliasDto)
  aliases: VillageAliasDto[] = [];
}

export class UpdateVillageDto extends CreateVillageDto {
  @IsInt()
  @Min(1)
  @Max(2147483646)
  version: number;
}

export class DeleteVillageDto {
  @IsInt()
  @Min(1)
  @Max(2147483646)
  version: number;
}

export class VillageIdDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  id: number;
}

export class NearbyVillagesDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit = 10;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  radiusKm = 25;
}

export class ListVillagesDto {
  @Transform(({ value }: { value: unknown }) => normalize(value))
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(2147483647)
  governorateId?: number;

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

  @IsIn(['nameAr', 'nameEn', 'updatedAt'])
  sort: 'nameAr' | 'nameEn' | 'updatedAt' = 'nameEn';

  @IsIn(['asc', 'desc'])
  order: 'asc' | 'desc' = 'asc';
}
