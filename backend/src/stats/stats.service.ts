import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, desc, eq, gte, inArray, sql, type SQL } from 'drizzle-orm';
import {
  battleConditions,
  type StatsFilters,
} from '../battles/battle-filters.js';
import {
  catalogName,
  findKey,
  weaponType,
  type CatalogKind,
  type Game,
} from '../catalog/catalog.js';
import type { Database } from '../database/database.js';
import { battles, users } from '../database/schema.js';
import { claimant, owners } from '../splashtags/splashtags.service.js';

export const dimensions = ['weapon', 'stage', 'rule', 'lobby'] as const;
export type Dimension = (typeof dimensions)[number];
const dimensionKind: Record<Dimension, CatalogKind> = {
  weapon: 'weapons',
  stage: 'stages',
  rule: 'rules',
  lobby: 'lobbies',
};

export const intervals = ['day', 'week', 'month'] as const;
export type Interval = (typeof intervals)[number];

/** Draws, and losses the game itself didn't count, don't affect a win rate. */
const winRate = (wins: SQL, losses: SQL) =>
  sql<
    number | null
  >`round(100.0 * ${wins} / nullif(${wins} + ${losses}, 0), 1)::float8`;

const wins = sql`count(*) filter (where ${battles.result} = 'win')`;
const losses = sql`count(*) filter (where ${battles.result} = 'lose')`;
const average = (column: SQL | (typeof battles)['kill' | 'inked']) =>
  sql<number | null>`round(avg(${column}), 2)::float8`;
const bothKnown = sql`${battles.kill} is not null and ${battles.death} is not null`;

const metrics = {
  battles: sql<number>`count(*)::int`,
  wins: sql<number>`${wins}::int`,
  losses: sql<number>`${losses}::int`,
  winRate: winRate(wins, losses),
  killRatio: sql<
    number | null
  >`round(sum(${battles.kill}) filter (where ${bothKnown})::numeric / nullif(sum(${battles.death}) filter (where ${bothKnown}), 0), 2)::float8`,
  avgKill: average(battles.kill),
  avgDeath: average(sql`${battles.death}`),
  avgAssist: average(sql`${battles.assist}`),
  avgSpecial: average(sql`${battles.special}`),
  avgInked: average(battles.inked),
};

/** Battles shorter than this were cut off, and would distort a rate. */
const LONG_ENOUGH = 30;
/** How many of the latest battles count as someone's current form. */
const RECENT = 20;

/**
 * How `mine` compares to the average of the others in the same battle: 1 when
 * it's the same, towards 2 when it's far more, and 0 when it's nothing.
 */
const compared = (mine: SQL, others: SQL) =>
  sql`case when ${mine} + ${others} = 0 then 1 else 2.0 * ${mine} / (${mine} + ${others}) end`;

@Injectable()
export class StatsService {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  private where(userId: string, filters: StatsFilters) {
    return and(eq(battles.userId, userId), ...battleConditions(filters))!;
  }

  async summary(userId: string, filters: StatsFilters) {
    const [row] = await this.db
      .select(metrics)
      .from(battles)
      .where(this.where(userId, filters));
    return row;
  }

  async breakdown(userId: string, by: Dimension, filters: StatsFilters) {
    const column = battles[by];
    const rows = await this.db
      .select({ key: column, ...metrics })
      .from(battles)
      .where(and(this.where(userId, filters), sql`${column} is not null`))
      .groupBy(column)
      .orderBy(desc(metrics.battles), column);
    return rows.map((row) => ({
      ...row,
      name: catalogName(dimensionKind[by], row.key, filters.game),
    }));
  }

  trend(
    userId: string,
    interval: Interval,
    timeZone: string,
    filters: StatsFilters,
  ) {
    return this.db
      .select({
        start: sql<string>`to_char(date_trunc(${sql.raw(`'${interval}'`)}, ${battles.playedAt} at time zone ${timeZone}), 'YYYY-MM-DD')`,
        ...metrics,
      })
      .from(battles)
      .where(this.where(userId, filters))
      .groupBy(sql`1`)
      .orderBy(sql`1`);
  }

  /** How the player does against each weapon on the other team. */
  async matchups(userId: string, minBattles: number, filters: StatsFilters) {
    const { rows } = await this.db.execute<{
      key: string;
      battles: number;
      wins: number;
      losses: number;
      winRate: number;
    }>(sql`
      with faced as (
        select distinct ${battles.id} as battle_id, ${battles.result} as result, p.weapon
        from ${battles}
        join inklog.battle_players p on p.battle_id = ${battles.id}
        where ${this.where(userId, filters)}
          and ${battles.result} in ('win', 'lose')
          and p.team <> 'our' and p.weapon is not null
      )
      select weapon as "key",
        count(*)::int as "battles",
        (count(*) filter (where result = 'win'))::int as "wins",
        (count(*) filter (where result = 'lose'))::int as "losses",
        round(100.0 * count(*) filter (where result = 'win') / count(*), 1)::float8 as "winRate"
      from faced
      group by weapon
      having count(*) >= ${minBattles}
      order by "winRate" desc, "battles" desc, "key"
    `);
    return rows.map((row) => ({
      ...row,
      name: catalogName('weapons', row.key, filters.game),
    }));
  }

  /**
   * Win rate by how far into a play session a battle was, to show when it's
   * time to stop. A break of over an hour starts a new session.
   */
  async sessions(userId: string, filters: StatsFilters) {
    const { rows } = await this.db.execute<{
      fromBattle: number;
      battles: number;
      wins: number;
      losses: number;
      winRate: number | null;
    }>(sql`
      with ordered as (
        select ${battles.id} as id, ${battles.result} as result, ${battles.playedAt} as played_at,
          coalesce(${battles.playedAt} - lag(${battles.playedAt}) over (order by ${battles.playedAt}, ${battles.id}) > interval '1 hour', true) as starts
        from ${battles}
        where ${this.where(userId, filters)}
      ), numbered as (
        select *, sum(starts::int) over (order by played_at, id) as session from ordered
      ), placed as (
        select result, row_number() over (partition by session order by played_at, id) as nth from numbered
      )
      select case when nth <= 5 then 1 when nth <= 10 then 6 when nth <= 15 then 11 else 16 end as "fromBattle",
        count(*)::int as "battles",
        (count(*) filter (where result = 'win'))::int as "wins",
        (count(*) filter (where result = 'lose'))::int as "losses",
        round(100.0 * count(*) filter (where result = 'win')
          / nullif(count(*) filter (where result in ('win', 'lose')), 0), 1)::float8 as "winRate"
      from placed
      group by 1
      order by 1
    `);
    return rows;
  }

  /**
   * The battle score, and the numbers that need more than an average.
   *
   * The score compares a player with the others in each battle, so it doesn't
   * depend on the mode, the length or how strong everyone was. Kills (an assist
   * is half a kill) and staying alive count double: on InkLog's battles they go
   * with winning about twice as much as specials and ink do.
   */
  async details(userId: string, filters: StatsFilters) {
    const minutes = sql`extract(epoch from ended_at - played_at) / 60`;
    const perMinute = (column: string) => {
      const known = sql`filter (where ${sql.raw(column)} is not null
        and ended_at - played_at >= make_interval(secs => ${LONG_ENOUGH}))`;
      return sql`round((sum(${sql.raw(column)}) ${known} / nullif(sum(${minutes}) ${known}, 0))::numeric, 2)::float8`;
    };
    const mine = sql`
      select ${battles.id} as id, ${battles.playedAt} as played_at,
        ${battles.endedAt} as ended_at, ${battles.result} as result,
        ${battles.kill} as kill, ${battles.assist} as assist,
        ${battles.death} as death, ${battles.special} as special,
        ${battles.inked} as inked
      from ${battles}
      where ${this.where(userId, filters)}`;

    const [score, rates, streaks] = await Promise.all([
      this.db.execute<{
        battles: number;
        score: number | null;
        recentScore: number | null;
        kills: number | null;
        survival: number | null;
        specials: number | null;
        ink: number | null;
      }>(sql`
        with mine as (${mine}), others as (
          select p.battle_id, avg(p.kill + p.assist / 2.0) as kills,
            avg(p.death) as deaths, avg(p.special) as specials, avg(p.inked) as ink
          from inklog.battle_players p
          join mine on mine.id = p.battle_id
          where not p.is_me and not p.disconnected
            and p.kill is not null and p.assist is not null
            and p.death is not null and p.special is not null
            and p.inked is not null
          group by p.battle_id
          having count(*) >= 3
        ), parts as (
          select mine.id, mine.played_at,
            ${compared(sql`(mine.kill + mine.assist / 2.0)`, sql`others.kills`)} as kills,
            2 - (${compared(sql`mine.death`, sql`others.deaths`)}) as survival,
            ${compared(sql`mine.special`, sql`others.specials`)} as specials,
            ${compared(sql`mine.inked`, sql`others.ink`)} as ink
          from mine join others on others.battle_id = mine.id
          where mine.kill is not null and mine.assist is not null
            and mine.death is not null and mine.special is not null
            and mine.inked is not null
        ), scored as (
          select *, (2 * kills + 2 * survival + specials + ink) / 6 as score,
            row_number() over (order by played_at desc, id desc) as latest
          from parts
        )
        select count(*)::int as "battles",
          round(avg(score), 2)::float8 as "score",
          round(avg(score) filter (where latest <= ${RECENT}), 2)::float8 as "recentScore",
          round(avg(kills), 2)::float8 as "kills",
          round(avg(survival), 2)::float8 as "survival",
          round(avg(specials), 2)::float8 as "specials",
          round(avg(ink), 2)::float8 as "ink"
        from scored
      `),
      this.db.execute<{
        kill: number | null;
        assist: number | null;
        death: number | null;
        special: number | null;
        inked: number | null;
        killShare: number | null;
        inkShare: number | null;
      }>(sql`
        with mine as (${mine}), teams as (
          select p.battle_id, sum(p.kill) as kills, sum(p.inked) as ink
          from inklog.battle_players p
          join mine on mine.id = p.battle_id
          where p.team = 'our'
          group by p.battle_id
          having count(*) > 1 and count(p.kill) = count(*) and count(p.inked) = count(*)
        )
        select ${perMinute('kill')} as "kill", ${perMinute('assist')} as "assist",
          ${perMinute('death')} as "death", ${perMinute('special')} as "special",
          ${perMinute('inked')} as "inked",
          round(100.0 * sum(kill) filter (where teams.battle_id is not null)
            / nullif(sum(teams.kills) filter (where kill is not null), 0), 1)::float8 as "killShare",
          round(100.0 * sum(inked) filter (where teams.battle_id is not null)
            / nullif(sum(teams.ink) filter (where inked is not null), 0), 1)::float8 as "inkShare"
        from mine left join teams on teams.battle_id = mine.id
      `),
      this.db.execute<{
        current: number;
        currentResult: 'win' | 'lose' | null;
        bestWin: number;
        recentWins: number;
        recentLosses: number;
      }>(sql`
        with mine as (${mine}), decided as (
          select result, played_at, id,
            row_number() over (order by played_at desc, id desc) as latest,
            -- The same for all battles of one streak.
            row_number() over (order by played_at desc, id desc)
              - row_number() over (partition by result order by played_at desc, id desc) as streak
          from mine where result in ('win', 'lose')
        ), streaks as (
          select result, count(*) as length, min(latest) as latest
          from decided group by result, streak
        )
        select coalesce((select length from streaks where latest = 1), 0)::int as "current",
          (select result from streaks where latest = 1) as "currentResult",
          coalesce((select max(length) from streaks where result = 'win'), 0)::int as "bestWin",
          (select count(*) from decided where latest <= ${RECENT} and result = 'win')::int as "recentWins",
          (select count(*) from decided where latest <= ${RECENT} and result = 'lose')::int as "recentLosses"
      `),
    ]);
    return {
      score: score.rows[0],
      perMinute: rates.rows[0],
      streaks: streaks.rows[0],
    };
  }

  /** Win rate by the time of day, in blocks of six hours. */
  async times(userId: string, timeZone: string, filters: StatsFilters) {
    return this.db
      .select({
        fromHour: sql<number>`(extract(hour from ${battles.playedAt} at time zone ${timeZone})::int / 6 * 6)`,
        ...metrics,
      })
      .from(battles)
      .where(this.where(userId, filters))
      .groupBy(sql`1`)
      .orderBy(sql`1`);
  }

  /** Who the player was in a team with most. Only for their own eyes. */
  async teammates(userId: string, filters: StatsFilters) {
    const tag = { name: sql`met.name`, number: sql`met.number` };
    const { rows } = await this.db.execute<{
      name: string;
      number: string;
      handle: string | null;
      battles: number;
      wins: number;
      losses: number;
      winRate: number | null;
      lastPlayedAt: string;
    }>(sql`
      with met as (
        select p.name, p.number, count(*)::int as battles,
          (count(*) filter (where ${battles.result} = 'win'))::int as wins,
          (count(*) filter (where ${battles.result} = 'lose'))::int as losses,
          max(${battles.playedAt}) as last_played_at
        from ${battles}
        join inklog.battle_players p on p.battle_id = ${battles.id}
        where ${this.where(userId, filters)}
          and p.team = 'our' and not p.is_me
          and p.name is not null and p.number is not null
        group by p.name, p.number
        having count(*) >= 3
        order by count(*) desc, max(${battles.playedAt}) desc
        limit 10
      )
      select met.name, met.number, met.battles, met.wins, met.losses,
        round(100.0 * met.wins / nullif(met.wins + met.losses, 0), 1)::float8 as "winRate",
        to_char(met.last_played_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as "lastPlayedAt",
        coalesce(
          (select owner.handle from ${owners(tag)} and owner.is_public
            order by mine.created_at limit 1),
          (select claimant.handle from ${claimant(tag)})
        ) as "handle"
      from met
      order by met.battles desc, met.last_played_at desc
    `);
    return rows;
  }

  /** The same totals for several players, best win rate first. */
  leaderboard(userIds: string[], game: Game, from: Date) {
    return this.db
      .select({
        handle: users.handle,
        displayName: users.displayName,
        avatarUrl: users.avatarUrl,
        ...metrics,
      })
      .from(battles)
      .innerJoin(users, eq(users.id, battles.userId))
      .where(
        and(
          inArray(battles.userId, userIds),
          eq(battles.game, game),
          gte(battles.playedAt, from),
        ),
      )
      .groupBy(users.id)
      .orderBy(sql`${metrics.winRate} desc nulls last`, desc(metrics.battles));
  }

  /**
   * Usage and win rate of every weapon across InkLog.
   *
   * A battle that several of its players uploaded counts once. Uploaders are
   * left out of their own battles: they'd weigh far more than anyone else.
   */
  async meta(game: Game, days: number, rule?: string, lobby?: string) {
    const { rows } = await this.db.execute<{
      key: string;
      uses: number;
      wins: number;
      usage: number;
      winRate: number;
    }>(sql`
      with counted as (
        select distinct on (coalesce(${battles.clientUuid}, ${battles.id}))
          ${battles.id} as id, ${battles.result} as result
        from ${battles}
        where ${battles.game} = ${game}
          and ${battles.playedAt} >= now() - make_interval(days => ${days})
          and ${battles.result} in ('win', 'lose')
          and ${battles.lobby} is distinct from 'private'
          and ${battles.rule} is distinct from 'tricolor'
          ${rule ? sql`and ${battles.rule} = ${findKey('rules', rule, game) ?? rule}` : sql``}
          ${lobby ? sql`and ${battles.lobby} = ${findKey('lobbies', lobby, game) ?? lobby}` : sql``}
        order by coalesce(${battles.clientUuid}, ${battles.id}), ${battles.createdAt}
      ), used as (
        select p.weapon, (p.team = 'our') = (counted.result = 'win') as won
        from counted
        join inklog.battle_players p on p.battle_id = counted.id
        where not p.is_me and not p.disconnected and p.weapon is not null
      )
      select weapon as "key",
        count(*)::int as "uses",
        (count(*) filter (where won))::int as "wins",
        round(100.0 * count(*) / sum(count(*)) over (), 2)::float8 as "usage",
        round(100.0 * count(*) filter (where won) / count(*), 1)::float8 as "winRate"
      from used
      group by weapon
      order by "uses" desc, "key"
    `);
    return rows.map((row) => ({
      ...row,
      name: catalogName('weapons', row.key, game),
      type: weaponType(row.key, game),
    }));
  }
}
