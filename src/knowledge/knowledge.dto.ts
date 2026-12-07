import { Transform } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
} from 'class-validator';
import {
  PopulationParams,
  PopulationRecordParams,
} from '../population/population.dto';

export class KnowledgeParams extends PopulationParams {
  @IsIn(['history', 'landmarks', 'heritage', 'economy', 'facilities']) kind:
    'history' | 'landmarks' | 'heritage' | 'economy' | 'facilities';
}
export class KnowledgeCatalogParams {
  @IsIn(['history', 'landmarks', 'heritage', 'economy', 'facilities'])
  kind: KnowledgeParams['kind'];
}
export class KnowledgeRecordParams extends PopulationRecordParams {
  @IsIn(['history', 'landmarks', 'heritage', 'economy', 'facilities']) kind:
    'history' | 'landmarks' | 'heritage' | 'economy' | 'facilities';
}
export class KnowledgeDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 250)
  title: string;
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 12000)
  description: string;
  @IsInt() @Min(1) @Max(2147483647) sourceId: number;
  @IsOptional() @IsString() @Length(1, 40) category?: string | null;
  @IsOptional() @IsInt() @Min(-2147483647) @Max(2147483647) year?:
    number | null;
  @IsOptional() @IsIn(['YEAR', 'UNKNOWN']) datePrecision?:
    'YEAR' | 'UNKNOWN' | null;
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
}
export class UpdateKnowledgeDto extends KnowledgeDto {
  @IsInt() @Min(1) @Max(2147483646) version: number;
}
