import { Module } from '@nestjs/common';
import { PlayersModule } from '../players/players.module.js';
import { SalmonController } from './salmon.controller.js';
import { SalmonService } from './salmon.service.js';
import { StatinkSalmonController } from './statink-salmon.controller.js';

@Module({
  imports: [PlayersModule],
  controllers: [SalmonController, StatinkSalmonController],
  providers: [SalmonService],
})
export class SalmonModule {}
