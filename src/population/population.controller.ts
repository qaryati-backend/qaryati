import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import { Public, Roles } from '../auth/auth.metadata';
import type { AuthRequest } from '../auth/auth.guard';
import { PopulationService } from './population.service';
import {
  PageDto,
  PopulationDto,
  PopulationParams,
  PopulationRecordParams,
  SourceDto,
  UpdatePopulationDto,
  VersionDto,
} from './population.dto';

@Controller('sources')
export class SourcesController {
  constructor(private readonly service: PopulationService) {}
  @Public() @Get() list(@Query() query: PageDto) {
    return this.service.sources(query);
  }
  @Roles('ADMIN', 'EDITOR', 'REVIEWER') @Post() create(
    @Body() dto: SourceDto,
    @Req() req: AuthRequest,
  ) {
    return this.service.createSource(dto, req.user.id);
  }
}
@Controller('villages/:villageId/population')
export class PopulationController {
  constructor(private readonly service: PopulationService) {}
  @Public() @Get() list(
    @Param() params: PopulationParams,
    @Query() query: PageDto,
  ) {
    return this.service.list(params.villageId, query);
  }
  @Roles('ADMIN', 'EDITOR', 'REVIEWER') @Get('manage') manage(
    @Param() params: PopulationParams,
    @Query() query: PageDto,
  ) {
    return this.service.list(params.villageId, query, true);
  }
  @Roles('ADMIN', 'EDITOR', 'REVIEWER') @Post() create(
    @Param() params: PopulationParams,
    @Body() dto: PopulationDto,
    @Req() req: AuthRequest,
  ) {
    return this.service.write(params.villageId, req.user.id, dto);
  }
  @Roles('ADMIN', 'EDITOR', 'REVIEWER') @Put(':id') update(
    @Param() params: PopulationRecordParams,
    @Body() dto: UpdatePopulationDto,
    @Req() req: AuthRequest,
  ) {
    return this.service.write(
      params.villageId,
      req.user.id,
      dto,
      params.id,
      dto.version,
      'UPDATE',
    );
  }
  @Roles('ADMIN', 'REVIEWER') @Post(':id/verify') verify(
    @Param() params: PopulationRecordParams,
    @Body() dto: VersionDto,
    @Req() req: AuthRequest,
  ) {
    return this.service.write(
      params.villageId,
      req.user.id,
      undefined,
      params.id,
      dto.version,
      'VERIFY',
    );
  }
  @Roles('ADMIN') @Delete(':id') remove(
    @Param() params: PopulationRecordParams,
    @Body() dto: VersionDto,
    @Req() req: AuthRequest,
  ) {
    return this.service.write(
      params.villageId,
      req.user.id,
      undefined,
      params.id,
      dto.version,
      'REMOVE',
    );
  }
}
