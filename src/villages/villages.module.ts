import { Module } from '@nestjs/common';
import { VillagesController } from './villages.controller';
import { VillagesService } from './villages.service';
import {
  ElevationProvider,
  OpenMeteoElevationProvider,
} from './elevation.provider';

@Module({
  controllers: [VillagesController],
  providers: [
    VillagesService,
    { provide: ElevationProvider, useClass: OpenMeteoElevationProvider },
  ],
})
export class VillagesModule {}
