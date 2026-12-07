import { Module } from '@nestjs/common';
import {
  PopulationController,
  SourcesController,
} from './population.controller';
import { PopulationService } from './population.service';
@Module({
  controllers: [PopulationController, SourcesController],
  providers: [PopulationService],
})
export class PopulationModule {}
