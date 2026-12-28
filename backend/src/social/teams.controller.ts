import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Throttle } from '@nestjs/throttler';
import { z } from 'zod';
import {
  battleListSchema,
  type BattleListQuery,
} from '../battles/battle-filters.js';
import { BattlesService } from '../battles/battles.service.js';
import { CURRENT_GAME, games } from '../catalog/catalog.js';
import { StatsService } from '../stats/stats.service.js';
import { TeamsService } from './teams.service.js';

const createTeamSchema = z.object({ name: z.string().trim().min(1).max(40) });
const joinTeamSchema = z.object({ inviteCode: z.string().max(64) });
const leaderboardSchema = z.object({
  game: z.enum(games).default(CURRENT_GAME),
  days: z.coerce.number().int().min(1).max(365).default(30),
});

@Controller('v1/teams')
export class TeamsController {
  constructor(
    private readonly teams: TeamsService,
    private readonly battles: BattlesService,
    private readonly stats: StatsService,
  ) {}

  @Post()
  create(
    @CurrentUser('id') userId: string,
    @Body({ schema: createTeamSchema })
    { name }: z.infer<typeof createTeamSchema>,
  ) {
    return this.teams.create(userId, name);
  }

  @Get()
  list(@CurrentUser('id') userId: string) {
    return this.teams.listFor(userId);
  }

  @Post('join')
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  join(
    @CurrentUser('id') userId: string,
    @Body({ schema: joinTeamSchema })
    { inviteCode }: z.infer<typeof joinTeamSchema>,
  ) {
    return this.teams.join(userId, inviteCode);
  }

  @Get(':id')
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.teams.findOne(id, userId);
  }

  @Get(':id/battles')
  async feed(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') userId: string,
    @Query({ schema: battleListSchema }) query: BattleListQuery,
  ) {
    const members = await this.teams.memberIds(id, userId);
    return this.battles.list(members, userId, query);
  }

  @Get(':id/leaderboard')
  async leaderboard(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') userId: string,
    @Query({ schema: leaderboardSchema })
    { game, days }: z.infer<typeof leaderboardSchema>,
  ) {
    const members = await this.teams.memberIds(id, userId);
    const from = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    return this.stats.leaderboard(members, game, from);
  }

  @Post(':id/invite')
  @HttpCode(200)
  renewInvite(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.teams.renewInvite(id, userId);
  }

  @Delete(':id/members/:handle')
  @HttpCode(204)
  removeMember(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('handle') handle: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.teams.removeMember(id, userId, handle);
  }
}
