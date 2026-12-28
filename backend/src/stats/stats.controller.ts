import {
  Controller,
  ForbiddenException,
  Get,
  Param,
  Query,
} from '@nestjs/common';
import { Authenticate, CurrentUser } from '@nestjs/authentication';
import { z } from 'zod';
import { battleFiltersSchema } from '../battles/battle-filters.js';
import { PlayersService } from '../players/players.service.js';
import type { User } from '../users/user.js';
import { dimensions, intervals, StatsService } from './stats.service.js';

const breakdownSchema = battleFiltersSchema.extend({
  by: z.enum(dimensions),
});
const timesSchema = battleFiltersSchema.extend({
  timeZone: z
    .string()
    .max(64)
    .default('UTC')
    .refine(isTimeZone, 'not a time zone, such as Europe/Paris'),
});
const trendSchema = timesSchema.extend({
  interval: z.enum(intervals).default('week'),
});
const matchupsSchema = battleFiltersSchema.extend({
  minBattles: z.coerce.number().int().min(1).max(1000).default(5),
});

function isTimeZone(timeZone: string) {
  try {
    // Names only: offsets like "+02:00" mean the opposite in Postgres.
    new Intl.DateTimeFormat('en', { timeZone });
    return /^[A-Za-z]/.test(timeZone);
  } catch {
    return false;
  }
}

@Authenticate({ optional: true })
@Controller('v1/players/:handle/stats')
export class StatsController {
  constructor(
    private readonly stats: StatsService,
    private readonly players: PlayersService,
  ) {}

  @Get('summary')
  async summary(
    @Param('handle') handle: string,
    @CurrentUser() viewer: User | null,
    @Query({ schema: battleFiltersSchema })
    filters: z.infer<typeof battleFiltersSchema>,
  ) {
    const player = await this.players.resolve(handle, viewer);
    return this.stats.summary(player.id, filters);
  }

  @Get('breakdown')
  async breakdown(
    @Param('handle') handle: string,
    @CurrentUser() viewer: User | null,
    @Query({ schema: breakdownSchema })
    { by, ...filters }: z.infer<typeof breakdownSchema>,
  ) {
    const player = await this.players.resolve(handle, viewer);
    return this.stats.breakdown(player.id, by, filters);
  }

  @Get('trend')
  async trend(
    @Param('handle') handle: string,
    @CurrentUser() viewer: User | null,
    @Query({ schema: trendSchema })
    { interval, timeZone, ...filters }: z.infer<typeof trendSchema>,
  ) {
    const player = await this.players.resolve(handle, viewer);
    return this.stats.trend(player.id, interval, timeZone, filters);
  }

  @Get('matchups')
  async matchups(
    @Param('handle') handle: string,
    @CurrentUser() viewer: User | null,
    @Query({ schema: matchupsSchema })
    { minBattles, ...filters }: z.infer<typeof matchupsSchema>,
  ) {
    const player = await this.players.resolve(handle, viewer);
    return this.stats.matchups(player.id, minBattles, filters);
  }

  @Get('details')
  async details(
    @Param('handle') handle: string,
    @CurrentUser() viewer: User | null,
    @Query({ schema: battleFiltersSchema })
    filters: z.infer<typeof battleFiltersSchema>,
  ) {
    const player = await this.players.resolve(handle, viewer);
    return this.stats.details(player.id, filters);
  }

  @Get('times')
  async times(
    @Param('handle') handle: string,
    @CurrentUser() viewer: User | null,
    @Query({ schema: timesSchema })
    { timeZone, ...filters }: z.infer<typeof timesSchema>,
  ) {
    const player = await this.players.resolve(handle, viewer);
    return this.stats.times(player.id, timeZone, filters);
  }

  /** The others never agreed to be named, so only the player sees them. */
  @Get('teammates')
  async teammates(
    @Param('handle') handle: string,
    @CurrentUser() viewer: User | null,
    @Query({ schema: battleFiltersSchema })
    filters: z.infer<typeof battleFiltersSchema>,
  ) {
    const player = await this.players.resolve(handle, viewer);
    if (player.id !== viewer?.id) {
      throw new ForbiddenException('Only they can see who they play with');
    }
    return this.stats.teammates(player.id, filters);
  }

  @Get('sessions')
  async sessions(
    @Param('handle') handle: string,
    @CurrentUser() viewer: User | null,
    @Query({ schema: battleFiltersSchema })
    filters: z.infer<typeof battleFiltersSchema>,
  ) {
    const player = await this.players.resolve(handle, viewer);
    return this.stats.sessions(player.id, filters);
  }
}
