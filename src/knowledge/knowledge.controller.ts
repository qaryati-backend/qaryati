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
import { PageDto, VersionDto } from '../population/population.dto';
import {
  KnowledgeDto,
  KnowledgeCatalogParams,
  KnowledgeParams,
  KnowledgeRecordParams,
  UpdateKnowledgeDto,
} from './knowledge.dto';
import { KnowledgeService } from './knowledge.service';

@Controller('knowledge')
export class KnowledgeCatalogController {
  constructor(private readonly service: KnowledgeService) {}

  @Public()
  @Get(':kind')
  list(@Param() params: KnowledgeCatalogParams, @Query() query: PageDto) {
    return this.service.catalog(params.kind, query);
  }
}

@Controller('villages/:villageId/knowledge/:kind')
export class KnowledgeController {
  constructor(private readonly service: KnowledgeService) {}
  @Public() @Get() list(@Param() p: KnowledgeParams, @Query() q: PageDto) {
    return this.service.list(p.villageId, p.kind, q);
  }
  @Roles('ADMIN', 'EDITOR', 'REVIEWER') @Get('manage') manage(
    @Param() p: KnowledgeParams,
    @Query() q: PageDto,
  ) {
    return this.service.list(p.villageId, p.kind, q, true);
  }
  @Roles('ADMIN', 'EDITOR', 'REVIEWER') @Post() create(
    @Param() p: KnowledgeParams,
    @Body() d: KnowledgeDto,
    @Req() r: AuthRequest,
  ) {
    return this.service.write(p.villageId, p.kind, r.user.id, d);
  }
  @Roles('ADMIN', 'EDITOR', 'REVIEWER') @Put(':id') update(
    @Param() p: KnowledgeRecordParams,
    @Body() d: UpdateKnowledgeDto,
    @Req() r: AuthRequest,
  ) {
    return this.service.write(
      p.villageId,
      p.kind,
      r.user.id,
      d,
      p.id,
      d.version,
      'UPDATE',
    );
  }
  @Roles('ADMIN', 'REVIEWER') @Post(':id/verify') verify(
    @Param() p: KnowledgeRecordParams,
    @Body() d: VersionDto,
    @Req() r: AuthRequest,
  ) {
    return this.service.write(
      p.villageId,
      p.kind,
      r.user.id,
      undefined,
      p.id,
      d.version,
      'VERIFY',
    );
  }
  @Roles('ADMIN') @Delete(':id') remove(
    @Param() p: KnowledgeRecordParams,
    @Body() d: VersionDto,
    @Req() r: AuthRequest,
  ) {
    return this.service.write(
      p.villageId,
      p.kind,
      r.user.id,
      undefined,
      p.id,
      d.version,
      'REMOVE',
    );
  }
}
