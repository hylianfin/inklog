import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Authenticate, CurrentUser } from '@nestjs/authentication';
import { z } from 'zod';
import { CURRENT_GAME, findKey, games } from '../catalog/catalog.js';
import { SiteService } from '../site/site.service.js';
import { battleListSchema, type BattleListQuery } from './battle-filters.js';
import { extrasSchema } from './battle-input.js';
import { BattlesService, unknownName } from './battles.service.js';

const { mood, tags, replay_code, party_size } = extrasSchema.shape;

/** A key or an English name, as the pickers of the web app show it. */
const catalogValue = z.string().max(64);
const result = z.enum(['win', 'lose', 'draw']);

const updateBattleSchema = z
  .object({
    result,
    rule: catalogValue,
    stage: catalogValue,
    weapon: catalogValue,
    note: z.string().trim().max(2000).nullable(),
    privateNote: z.string().trim().max(2000).nullable(),
    mood: mood.nullable(),
    tags: tags.nullable(),
    replayCode: replay_code.nullable(),
    partySize: party_size.nullable(),
  })
  .partial()
  .refine((changes) => Object.keys(changes).length > 0, 'nothing to change');
type UpdateBattleDto = z.infer<typeof updateBattleSchema>;

const count = z.number().int().min(0).max(99).optional();

const mentionsSchema = battleListSchema.pick({ limit: true, cursor: true });

const kinds = {
  lobby: 'lobbies',
  rule: 'rules',
  stage: 'stages',
  weapon: 'weapons',
} as const;

const logBattleSchema = z
  .object({
    /** Made up by the form, so that sending it twice logs one battle. */
    uuid: z.uuid().toLowerCase().optional(),
    game: z.enum(games).default(CURRENT_GAME),
    result: result.optional(),
    lobby: catalogValue.optional(),
    rule: catalogValue.optional(),
    stage: catalogValue.optional(),
    weapon: catalogValue.optional(),
    playedAt: z.iso
      .datetime({ offset: true })
      .transform((value) => new Date(value))
      .refine((date) => date.getTime() <= Date.now() + 60_000, 'in the future')
      .optional(),
    knockout: z.boolean().optional(),
    kill: count,
    assist: count,
    death: count,
    special: count,
    inked: z.number().int().min(0).max(9999).optional(),
    mood,
    tags,
    replayCode: replay_code,
    partySize: party_size,
    note: z.string().trim().max(2000).optional(),
    privateNote: z.string().trim().max(2000).optional(),
  })
  .transform((battle, context) => {
    const keyOf = (field: keyof typeof kinds) => {
      const value = battle[field];
      if (value === undefined) return undefined;
      const key = findKey(kinds[field], value, battle.game);
      if (!key) {
        context.addIssue({
          code: 'custom',
          path: [field],
          message: unknownName(value),
        });
      }
      return key;
    };
    return {
      ...battle,
      lobby: keyOf('lobby'),
      rule: keyOf('rule'),
      stage: keyOf('stage'),
      weapon: keyOf('weapon'),
    };
  })
  // A replay code is enough to find the battle again. Anything else can follow.
  .superRefine((battle, context) => {
    if (battle.replayCode) {
      if (battle.game !== CURRENT_GAME) {
        context.addIssue({
          code: 'custom',
          path: ['replayCode'],
          message: 'only Splatoon 3 has them',
        });
      }
      return;
    }
    for (const field of ['result', 'rule', 'stage', 'weapon'] as const) {
      if (battle[field] === undefined) {
        context.addIssue({
          code: 'custom',
          path: [field],
          message: 'needed without a replay code',
        });
      }
    }
  });
type LogBattleDto = z.infer<typeof logBattleSchema>;

@Controller('v1/battles')
export class BattlesController {
  constructor(
    private readonly battles: BattlesService,
    private readonly site: SiteService,
  ) {}

  /** Everyone's latest battles, for the home page. */
  @Authenticate({ optional: true })
  @Get()
  latest(
    @CurrentUser('id') viewerId: string | null,
    @Query({ schema: battleListSchema }) query: BattleListQuery,
  ) {
    return this.battles.list('public', viewerId ?? null, query);
  }

  /** Logs a battle by hand. */
  @Post()
  async log(
    @CurrentUser('id') userId: string,
    @Body({ schema: logBattleSchema })
    { uuid, playedAt = new Date(), ...battle }: LogBattleDto,
  ) {
    await this.site.refuseWhileUploadsPaused();
    const { id } = await this.battles.insertOne(userId, 'manual', {
      battle: { ...battle, clientUuid: uuid, playedAt },
      players: [],
    });
    return this.battles.findOne(id, userId);
  }

  /** Battles that others uploaded with the viewer in them. */
  @Get('mentions')
  mentions(
    @CurrentUser('id') userId: string,
    @Query({ schema: mentionsSchema }) query: z.infer<typeof mentionsSchema>,
  ) {
    return this.battles.mentions(userId, query);
  }

  @Authenticate({ optional: true })
  @Get(':id')
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') viewerId: string | null,
  ) {
    return this.battles.findOne(id, viewerId ?? null);
  }

  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') userId: string,
    @Body({ schema: updateBattleSchema }) changes: UpdateBattleDto,
  ) {
    return this.battles.update(id, userId, changes);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.battles.remove(id, userId);
  }
}
