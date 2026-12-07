import { Body, Controller, Get, Param, Post, Query, Req } from '@nestjs/common';
import { Public, Roles } from '../auth/auth.metadata';
import type { AuthRequest } from '../auth/auth.guard';
import {
  CreateGovernorateDto,
  GovernorateIdDto,
  ListGovernoratesDto,
} from './governorates.dto';
import { GovernoratesService } from './governorates.service';

@Controller('governorates')
export class GovernoratesController {
  constructor(private readonly governorates: GovernoratesService) {}

  @Public()
  @Get()
  list(@Query() query: ListGovernoratesDto) {
    return this.governorates.list(query);
  }

  @Public()
  @Get(':id')
  findOne(@Param() params: GovernorateIdDto) {
    return this.governorates.findOne(params.id);
  }

  @Roles('ADMIN')
  @Post()
  create(@Body() dto: CreateGovernorateDto, @Req() request: AuthRequest) {
    return this.governorates.create(dto, request.user.id);
  }
}
