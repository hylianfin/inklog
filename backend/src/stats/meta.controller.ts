import { Controller, Get, Header, Query } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { Throttle } from '@nestjs/throttler';
import { z } from 'zod';
import { CURRENT_GAME, games } from '../catalog/catalog.js';
import { StatsService } from './stats.service.js';

const metaSchema = z.object({
  game: z.enum(games).default(CURRENT_GAME),
  days: z.coerce.number().int().min(1).max(365).default(90),
  rule: z.string().max(64).optional(),
  lobby: z.string().max(64).optional(),
});

@Public()
@Controller('v1/meta')
export class MetaController {
  constructor(private readonly stats: StatsService) {}

  @Get('weapons')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Header('Cache-Control', 'public, max-age=300')
  weapons(
    @Query({ schema: metaSchema })
    { game, days, rule, lobby }: z.infer<typeof metaSchema>,
  ) {
    return this.stats.meta(game, days, rule, lobby);
  }
}
