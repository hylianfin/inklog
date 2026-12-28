import { z } from 'zod';
import {
  flag,
  integer,
  isRecord,
  key,
  lenient,
  number,
  text,
  time,
  withoutBlanks,
} from '../battles/battle-input.js';
import type { NewSalmonShift } from '../database/schema.js';
import { bigRunStageKey, salmonKey } from './salmon-catalog.js';

/**
 * Reads a Salmon Run shift in the format uploaders send to stat.ink:
 * https://github.com/fetus-hina/stat.ink/wiki/Spl3-API:-Salmon-%EF%BC%8D-Post
 */

const amount = integer(0, 100_000_000);
const hazard = number.pipe(z.number().min(0).max(333.3));

const player = z.preprocess(
  withoutBlanks,
  z.object({
    me: flag.default(false),
    name: lenient(text(32)),
    number: lenient(
      z
        .union([z.string(), z.number()])
        .transform(String)
        .pipe(z.string().regex(/^[0-9a-zA-Z]{1,32}$/)),
    ),
    splashtag_title: lenient(text(128)),
    uniform: lenient(key),
    special: lenient(key),
    // Null for a random weapon.
    weapons: lenient(z.array(key.nullable()).max(5)),
    golden_eggs: amount.optional(),
    golden_assist: amount.optional(),
    power_eggs: amount.optional(),
    rescue: amount.optional(),
    rescued: amount.optional(),
    defeat_boss: amount.optional(),
    species: lenient(key),
    disconnected: flag.default(false),
  }),
);

const wave = z.preprocess(
  withoutBlanks,
  z.object({
    tide: z.enum(['low', 'normal', 'high']).optional(),
    event: lenient(key),
    golden_quota: amount.optional(),
    golden_delivered: amount.optional(),
    golden_appearances: amount.optional(),
    danger_rate: hazard.optional(),
    special_uses: lenient(z.record(z.string().max(64), amount)),
  }),
);

const boss = z.object({
  appearances: amount,
  defeated: amount,
  defeated_by_me: amount,
});

const shift = z.object({
  uuid: z.uuid().toLowerCase().optional(),
  // Required, so that a battle doesn't pass for an empty shift.
  private: flag,
  big_run: flag,
  eggstra_work: flag.default(false),
  stage: key.optional(),
  danger_rate: hazard.optional(),
  /** Missing when the player lost the connection. */
  clear_waves: integer(0, 5).optional(),
  fail_reason: lenient(key),
  king_smell: lenient(integer(0, 5)),
  king_salmonid: lenient(key),
  clear_extra: flag.optional(),
  title_before: lenient(key),
  title_exp_before: lenient(integer(0, 999)),
  title_after: lenient(key),
  title_exp_after: lenient(integer(0, 999)),
  golden_eggs: amount.optional(),
  power_eggs: amount.optional(),
  gold_scale: lenient(amount),
  silver_scale: lenient(amount),
  bronze_scale: lenient(amount),
  job_point: lenient(amount),
  job_score: lenient(amount),
  job_rate: lenient(number.pipe(z.number().min(0))),
  job_bonus: lenient(amount),
  waves: z.array(wave).max(5).default([]),
  players: z.array(player).max(4).default([]),
  bosses: lenient(
    z
      .record(z.string().max(64), boss.nullable())
      .refine((bosses) => Object.keys(bosses).length <= 50),
  ),
  note: lenient(text(2000)),
  private_note: lenient(text(2000)),
  link_url: lenient(z.url({ protocol: /^https?$/ }).max(2000)),
  agent: lenient(text(64)),
  agent_version: lenient(text(255)),
  start_at: time.optional(),
  end_at: time.optional(),
});

export type ParsedShift = Omit<NewSalmonShift, 'id' | 'userId'>;

export const shiftInputSchema = z
  .preprocess(
    (value) => (isRecord(value) ? withoutBlanks(value) : value),
    shift,
  )
  .transform((input): ParsedShift => {
    const me = input.players.find((candidate) => candidate.me);
    const allWaves = input.eggstra_work ? 5 : 3;
    return {
      clientUuid: input.uuid,
      isPrivate: input.private,
      isBigRun: input.big_run,
      isEggstraWork: input.eggstra_work,
      stage:
        input.stage &&
        (input.big_run
          ? bigRunStageKey(input.stage)
          : salmonKey('stages', input.stage)),
      dangerRate: input.danger_rate,
      clearWaves: input.clear_waves,
      cleared: (input.clear_waves ?? 0) >= allWaves,
      king: input.king_salmonid && salmonKey('kings', input.king_salmonid),
      kingDefeated: input.clear_extra,
      titleAfter: input.title_after && salmonKey('titles', input.title_after),
      titleExpAfter: input.title_exp_after,
      goldenEggs: me?.golden_eggs,
      goldenAssist: me?.golden_assist,
      powerEggs: me?.power_eggs,
      rescues: me?.rescue,
      rescued: me?.rescued,
      bossesDefeated: me?.defeat_boss,
      teamGoldenEggs: input.golden_eggs,
      teamPowerEggs: input.power_eggs,
      details: {
        failReason: input.fail_reason,
        kingSmell: input.king_smell,
        titleBefore:
          input.title_before && salmonKey('titles', input.title_before),
        titleExpBefore: input.title_exp_before,
        goldScales: input.gold_scale,
        silverScales: input.silver_scale,
        bronzeScales: input.bronze_scale,
        jobPoints: input.job_point,
        jobScore: input.job_score,
        jobRate: input.job_rate,
        jobBonus: input.job_bonus,
        waves: input.waves,
        players: input.players,
        bosses: input.bosses,
      },
      note: input.note,
      privateNote: input.private_note,
      linkUrl: input.link_url,
      agent: input.agent,
      agentVersion: input.agent_version,
      playedAt: input.start_at ?? input.end_at ?? new Date(),
      endedAt: input.end_at,
    };
  });
