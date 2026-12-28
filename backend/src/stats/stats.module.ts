import { Module } from '@nestjs/common';
import { PlayersModule } from '../players/players.module.js';
import { MetaController } from './meta.controller.js';
import { StatsController } from './stats.controller.js';
import { StatsService } from './stats.service.js';

@Module({
  imports: [PlayersModule],
  controllers: [StatsController, MetaController],
  providers: [StatsService],
  exports: [StatsService],
})
export class StatsModule {}
