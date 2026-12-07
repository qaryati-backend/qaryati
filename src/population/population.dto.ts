import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Length,
  Max,
  Min,
} from 'class-validator';

export class PageDto {
  @Type(() => Number) @IsInt() @Min(1) @Max(10000) page = 1;
  @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 20;
}
export class SourceDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 300)
  title: string;
  @IsOptional() @IsString() @Length(1, 200) publisher?: string;
  @IsOptional()
  @IsUrl({ protocols: ['https', 'http'], require_protocol: true })
  @Length(1, 2000)
  url?: string;
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(new Date().getUTCFullYear())
  publicationYear?: number;
  @IsOptional() @IsString() @Length(1, 3000) referenceText?: string;
}
export class PopulationDto {
  @IsInt() @Min(1) @Max(2147483647) sourceId: number;
  @IsInt() @Min(0) @Max(2147483647) population: number;
  @IsInt() @Min(1) @Max(new Date().getUTCFullYear()) referenceYear: number;
  @IsOptional() @IsString() @Length(1, 2000) notes?: string | null;
}
export class VersionDto {
  @IsInt() @Min(1) @Max(2147483646) version: number;
}
export class UpdatePopulationDto extends PopulationDto {
  @IsInt() @Min(1) @Max(2147483646) version: number;
}
export class PopulationParams {
  @Type(() => Number) @IsInt() @Min(1) @Max(2147483647) villageId: number;
}
export class PopulationRecordParams extends PopulationParams {
  @Type(() => Number) @IsInt() @Min(1) @Max(2147483647) id: number;
}
