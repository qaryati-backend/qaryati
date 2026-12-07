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
import {
  CreateVillageDto,
  DeleteVillageDto,
  ListVillagesDto,
  NearbyVillagesDto,
  UpdateVillageDto,
  VillageIdDto,
} from './villages.dto';
import { VillagesService } from './villages.service';

@Controller('villages')
export class VillagesController {
  constructor(private readonly villages: VillagesService) {}

  @Public()
  @Get()
  list(@Query() query: ListVillagesDto) {
    return this.villages.list(query);
  }

  @Public()
  @Get(':id')
  findOne(@Param() params: VillageIdDto) {
    return this.villages.findOne(params.id);
  }

  @Public()
  @Get(':id/nearby')
  nearby(@Param() params: VillageIdDto, @Query() query: NearbyVillagesDto) {
    return this.villages.nearby(params.id, query);
  }

  @Public()
  @Get(':id/elevation')
  elevation(@Param() params: VillageIdDto) {
    return this.villages.elevation(params.id);
  }

  @Roles('ADMIN', 'EDITOR', 'REVIEWER')
  @Post()
  create(@Body() dto: CreateVillageDto, @Req() request: AuthRequest) {
    return this.villages.create(dto, request.user.id);
  }

  @Roles('ADMIN', 'EDITOR', 'REVIEWER')
  @Put(':id')
  update(
    @Param() params: VillageIdDto,
    @Body() dto: UpdateVillageDto,
    @Req() request: AuthRequest,
  ) {
    return this.villages.update(params.id, dto, request.user.id);
  }

  @Roles('ADMIN')
  @Delete(':id')
  remove(
    @Param() params: VillageIdDto,
    @Body() dto: DeleteVillageDto,
    @Req() request: AuthRequest,
  ) {
    return this.villages.remove(params.id, dto.version, request.user.id);
  }
}
