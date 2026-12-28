import { randomUUID } from 'node:crypto';
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, desc, eq, getColumns, isNotNull, lt, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { Database } from '../database/database.js';
import {
  salmonShifts,
  users,
  type SalmonShift,
  type ShiftDetails,
  type ShiftPlayer,
  type ShiftWave,
} from '../database/schema.js';
import { PlayersService } from '../players/players.service.js';
import { salmonKey, salmonNamed, type SalmonKind } from './salmon-catalog.js';
import type { ParsedShift } from './salmon-input.js';

export const shiftListSchema = z.object({
  result: z.enum(['clear', 'fail']).optional(),
  stage: z
    .string()
    .regex(/^[a-z0-9_]{1,64}$/)
    .optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
  /** `nextCursor` of the previous page. */
  cursor: z
    .string()
    .regex(/^\d{1,15}_[0-9a-f-]{36}$/)
    .optional(),
});
export type ShiftListQuery = z.infer<typeof shiftListSchema>;

@Injectable()
export class SalmonService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly players: PlayersService,
  ) {}

  /** Saves a shift. Sending it again returns the one already saved. */
  async insert(userId: string, shift: ParsedShift): Promise<SalmonShift> {
    const clientUuid = shift.clientUuid ?? randomUUID();
    await this.db
      .insert(salmonShifts)
      .values({ ...shift, clientUuid, userId })
      .onConflictDoNothing({
        target: [salmonShifts.userId, salmonShifts.clientUuid],
      });
    const [saved] = await this.db
      .select()
      .from(salmonShifts)
      .where(
        and(
          eq(salmonShifts.userId, userId),
          eq(salmonShifts.clientUuid, clientUuid),
        ),
      );
    return saved;
  }

  /** For uploaders, which skip the shifts in it. */
  async recentClientUuids(userId: string): Promise<string[]> {
    const rows = await this.db
      .select({ clientUuid: salmonShifts.clientUuid })
      .from(salmonShifts)
      .where(
        and(
          eq(salmonShifts.userId, userId),
          isNotNull(salmonShifts.clientUuid),
        ),
      )
      .orderBy(desc(salmonShifts.playedAt))
      .limit(500);
    return rows.map(({ clientUuid }) => clientUuid!);
  }

  /** A player's shifts, with totals of all that match and not just this page. */
  async list(userId: string, query: ShiftListQuery) {
    const matching = and(
      eq(salmonShifts.userId, userId),
      query.result && eq(salmonShifts.cleared, query.result === 'clear'),
      query.stage ? eq(salmonShifts.stage, query.stage) : undefined,
    );
    const [ms, id] = query.cursor?.split('_') ?? [];
    const before = new Date(Number(ms));
    const [[totals], stages, rows] = await Promise.all([
      this.db
        .select({
          total: sql<number>`count(*)::int`,
          cleared: sql<number>`(count(*) filter (where ${salmonShifts.cleared}))::int`,
          goldenEggs: sql<
            number | null
          >`round(avg(${salmonShifts.goldenEggs}), 1)::float`,
        })
        .from(salmonShifts)
        .where(matching),
      this.db
        .selectDistinct({ stage: salmonShifts.stage })
        .from(salmonShifts)
        .where(
          and(eq(salmonShifts.userId, userId), isNotNull(salmonShifts.stage)),
        ),
      this.db
        .select()
        .from(salmonShifts)
        .where(
          and(
            matching,
            id
              ? or(
                  lt(salmonShifts.playedAt, before),
                  and(
                    eq(salmonShifts.playedAt, before),
                    lt(salmonShifts.id, id),
                  ),
                )
              : undefined,
          ),
        )
        .orderBy(desc(salmonShifts.playedAt), desc(salmonShifts.id))
        .limit(query.limit + 1),
    ]);
    const page = rows.slice(0, query.limit);
    const last = page.at(-1);
    return {
      totals,
      /** Every stage the player has a shift on, for the filter. */
      stages: stages
        .map(({ stage }) => salmonNamed('stages', stage)!)
        .sort((a, b) => a.name.localeCompare(b.name)),
      shifts: page.map(toShiftView),
      nextCursor:
        rows.length > query.limit && last
          ? `${last.playedAt.getTime()}_${last.id}`
          : null,
    };
  }

  /** Everything about one shift. */
  async findOne(id: string, viewerId: string | null) {
    const [row] = await this.db
      .select({ shift: getColumns(salmonShifts), owner: getColumns(users) })
      .from(salmonShifts)
      .innerJoin(users, eq(users.id, salmonShifts.userId))
      .where(eq(salmonShifts.id, id));
    if (!row || !(await this.players.canView(row.owner, viewerId))) {
      throw new NotFoundException('No such shift');
    }
    const { shift, owner } = row;
    const { details } = shift;
    const isOwner = owner.id === viewerId;
    return {
      ...toShiftView(shift),
      player: {
        handle: owner.handle,
        displayName: owner.displayName,
        avatarUrl: owner.avatarUrl,
      },
      endedAt: shift.endedAt,
      waves: details.waves.map(toWaveView),
      players: details.players.map((player) => toPlayerView(player, isOwner)),
      bosses: bossViews(details),
      failReason: details.failReason ?? null,
      titleBefore: known('titles', details.titleBefore),
      titleExpBefore: details.titleExpBefore ?? null,
      scales: {
        gold: details.goldScales ?? null,
        silver: details.silverScales ?? null,
        bronze: details.bronzeScales ?? null,
      },
      jobPoints: details.jobPoints ?? null,
      ...(isOwner && { privateNote: shift.privateNote }),
    };
  }

  async remove(id: string, userId: string): Promise<void> {
    const removed = await this.db
      .delete(salmonShifts)
      .where(and(eq(salmonShifts.id, id), eq(salmonShifts.userId, userId)))
      .returning({ id: salmonShifts.id });
    if (removed.length === 0) {
      throw new NotFoundException('No such shift');
    }
  }
}

/** Uploaders name things in different ways, which `details` keeps. */
const known = (kind: SalmonKind, key: string | null | undefined) =>
  salmonNamed(kind, key ? salmonKey(kind, key) : null);

const toWaveView = (wave: ShiftWave) => ({
  tide: wave.tide ?? null,
  event: known('events', wave.event),
  /** Null in the one with the king. */
  quota: wave.golden_quota ?? null,
  delivered: wave.golden_delivered ?? null,
  appearances: wave.golden_appearances ?? null,
  /** Only Eggstra Work has one for each wave. */
  dangerRate: wave.danger_rate ?? null,
  specials: Object.entries(wave.special_uses ?? {}).map(([key, uses]) => ({
    ...known('specials', key)!,
    uses,
  })),
});

/** The ones there were most of come first. */
const bossViews = ({ bosses }: ShiftDetails) =>
  Object.entries(bosses ?? {})
    .flatMap(([key, boss]) =>
      boss
        ? {
            ...known('bosses', key)!,
            appearances: boss.appearances,
            defeated: boss.defeated,
            defeatedByPlayer: boss.defeated_by_me,
          }
        : [],
    )
    .sort(
      (a, b) => b.appearances - a.appearances || a.name.localeCompare(b.name),
    );

/** As in battles, only whoever uploaded a shift sees who was in it with them. */
const toPlayerView = (player: ShiftPlayer, isOwner: boolean) => {
  const showName = isOwner || player.me;
  return {
    isMe: player.me,
    name: (showName && player.name) || null,
    number: (showName && player.number) || null,
    special: known('specials', player.special),
    /** One for each wave. Null for a random one. */
    weapons: (player.weapons ?? []).map((key) => known('weapons', key)),
    goldenEggs: player.golden_eggs ?? null,
    goldenAssist: player.golden_assist ?? null,
    powerEggs: player.power_eggs ?? null,
    rescues: player.rescue ?? null,
    rescued: player.rescued ?? null,
    bossesDefeated: player.defeat_boss ?? null,
    disconnected: player.disconnected,
  };
};

/** What anyone may see: nothing about the teammates, and no private note. */
const toShiftView = (shift: SalmonShift) => ({
  id: shift.id,
  stage: salmonNamed('stages', shift.stage),
  isPrivate: shift.isPrivate,
  isBigRun: shift.isBigRun,
  isEggstraWork: shift.isEggstraWork,
  dangerRate: shift.dangerRate,
  /** Null when the player lost the connection. */
  clearWaves: shift.clearWaves,
  cleared: shift.cleared,
  king: salmonNamed('kings', shift.king),
  kingDefeated: shift.kingDefeated,
  title: salmonNamed('titles', shift.titleAfter),
  titleExp: shift.titleExpAfter,
  goldenEggs: shift.goldenEggs,
  goldenAssist: shift.goldenAssist,
  powerEggs: shift.powerEggs,
  rescues: shift.rescues,
  rescued: shift.rescued,
  bossesDefeated: shift.bossesDefeated,
  teamGoldenEggs: shift.teamGoldenEggs,
  teamPowerEggs: shift.teamPowerEggs,
  /** How the golden eggs came in, without the wave of the king. */
  eggs: shift.details.waves
    .slice(0, shift.isEggstraWork ? 5 : 3)
    .map((wave) => ({
      quota: wave.golden_quota ?? null,
      delivered: wave.golden_delivered ?? null,
    })),
  note: shift.note,
  playedAt: shift.playedAt,
});
