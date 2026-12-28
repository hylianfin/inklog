import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { sql, type SQL } from 'drizzle-orm';
import { scoreSeenFrom } from '../battles/battle-score.js';
import {
  catalogName,
  type CatalogKind,
  CURRENT_GAME,
} from '../catalog/catalog.js';
import type { Database } from '../database/database.js';
import type { BattleDetails, BattlePlayer } from '../database/schema.js';

/**
 * How the game names a player. The number tells apart players who picked the
 * same name.
 */
export interface Splashtag {
  name: string;
  number: string;
}

/** Who a player in a battle is on InkLog. */
export interface Account {
  handle: string;
  displayName: string;
  avatarUrl: string | null;
}

/** Totals over the battles someone was seen in, shaped like StatsService's. */
interface Totals {
  battles: number;
  wins: number;
  losses: number;
  winRate: number | null;
  killRatio: number | null;
  avgKill: number | null;
  avgDeath: number | null;
  avgAssist: number | null;
  avgSpecial: number | null;
  avgInked: number | null;
}

type Dimension = 'weapon' | 'stage' | 'rule';

const LATEST = 12;
/** The most players a search returns. */
const FOUND = 100;
const iso = (time: SQL) =>
  sql`to_char(${time} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')`;

/**
 * Battles anyone may look players up in: those of public profiles, without
 * private lobbies.
 */
const publicBattles = sql`inklog.battles b
  join inklog.users u on u.id = b.user_id and u.is_public`;
const notPrivateLobby = sql`b.lobby is distinct from 'private'`;

/** InkLog players who uploaded a battle under this Splashtag as their own. */
export const owners = (tag: { name: SQL; number: SQL }) => sql`
  inklog.battle_players me
  join inklog.battles mine on mine.id = me.battle_id
  join inklog.users owner on owner.id = mine.user_id
  where me.is_me
    and lower(me.name) = lower(${tag.name}) and me.name = ${tag.name}
    and me.number = ${tag.number}`;

/** Whether they asked not to be found. */
const hidden = (tag: { name: SQL; number: SQL }) => sql`exists (
  select 1 from inklog.hidden_players h
  where h.name = ${tag.name} and h.number = ${tag.number})`;

/**
 * The public account that says this Splashtag is theirs, without a battle to
 * show for it. Nobody, once someone uploaded a battle under it.
 */
export const claimant = (tag: { name: SQL; number: SQL }) => sql`
  inklog.users claimant
  where claimant.splashtag_name = ${tag.name}
    and claimant.splashtag_number = ${tag.number}
    and claimant.is_public and claimant.suspended_at is null
    and not ${hidden(tag)}
    and not exists (select 1 from ${owners(tag)})`;

/**
 * Finds players by the name they have in the game, whether or not they're on
 * InkLog, and adds up what InkLog knows about them from everyone's battles.
 */
@Injectable()
export class SplashtagsService {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  /**
   * Splashtags with `search` anywhere in the name, so that a team's tag such as
   * "[P]" finds all of its players. `search` may end in "#1234".
   */
  async search(search: string) {
    const [, typed, number] = /^(.*?)(?:#([0-9a-z]*))?$/is.exec(search)!;
    if (!typed.trim()) {
      return [];
    }
    const wanted = typed.trim();
    const part = `%${wanted.replace(/[\\%_]/g, '\\$&')}%`;
    const tag = { name: sql`found.name`, number: sql`found.number` };
    const { rows } = await this.db.execute<
      Splashtag & {
        title: string | null;
        battles: number;
        lastSeenAt: string;
        handle: string | null;
      }
    >(sql`
      with found as (
        select p.name, p.number,
          (array_agg(p.splashtag_title order by b.played_at desc)
            filter (where p.splashtag_title is not null))[1] as title,
          count(distinct coalesce(b.client_uuid, b.id))::int as battles,
          max(b.played_at) as last_seen_at
        from inklog.battle_players p
        join ${publicBattles} on b.id = p.battle_id
        where lower(p.name) like lower(${part})
          and p.number is not null
          ${number ? sql`and p.number = ${number}` : sql``}
          and ${notPrivateLobby}
        group by p.name, p.number
      )
      select found.name, found.number, found.title, found.battles,
        ${iso(sql`found.last_seen_at`)} as "lastSeenAt",
        (select owner.handle from ${owners(tag)} limit 1) as handle
      from found
      where not exists (select 1 from ${owners(tag)} and not owner.is_public)
        and not ${hidden(tag)}
      -- Whoever is called exactly that comes first.
      order by lower(found.name) = lower(${wanted}) desc,
        found.battles desc, found.name, found.number
      limit ${FOUND}
    `);
    return rows;
  }

  /**
   * What everyone's battles say about one player. `handle` is set when they're
   * on InkLog: their own profile knows more than this does. `claimedBy` is the
   * handle of someone who says it's them, but hasn't uploaded a battle.
   */
  async profile(splashtag: Splashtag) {
    const tag = {
      name: sql`${splashtag.name}`,
      number: sql`${splashtag.number}`,
    };
    const { rows: accounts } = await this.db.execute<{
      handle: string;
      isPublic: boolean;
    }>(sql`
      select distinct owner.handle, owner.is_public as "isPublic"
      from ${owners(tag)}
      order by owner.handle
    `);
    const { rows: summary } = await this.db.execute<
      Totals & {
        title: string | null;
        lastSeenAt: string | null;
        isHidden: boolean;
        claimedBy: string | null;
      }
    >(sql`
      with seen as (${this.seen(tag)})
      select ${totals},
        ${hidden(tag)} as "isHidden",
        (select claimant.handle from ${claimant(tag)}) as "claimedBy",
        (array_agg(title order by played_at desc) filter (where title is not null))[1] as title,
        ${iso(sql`max(played_at)`)} as "lastSeenAt"
      from seen
    `);
    const { title, lastSeenAt, isHidden, claimedBy, ...total } = summary[0];
    // Someone who made their profile private isn't to be found this way.
    if (
      total.battles === 0 ||
      isHidden ||
      accounts.some(({ isPublic }) => !isPublic)
    ) {
      throw new NotFoundException('No such player');
    }

    const [weapons, stages, modes, latest] = await Promise.all([
      this.breakdown(tag, 'weapon', 'weapons'),
      this.breakdown(tag, 'stage', 'stages'),
      this.breakdown(tag, 'rule', 'rules'),
      this.latest(tag),
    ]);
    return {
      ...splashtag,
      title,
      lastSeenAt,
      handle: accounts[0]?.handle ?? null,
      claimedBy,
      total,
      weapons,
      stages,
      modes,
      latest,
    };
  }

  /** The Splashtag a player says is theirs, unless it turned out not to be. */
  async claimedBy(userId: string): Promise<Splashtag | null> {
    const tag = {
      name: sql`self.splashtag_name`,
      number: sql`self.splashtag_number`,
    };
    const { rows } = await this.db.execute<Splashtag>(sql`
      select ${tag.name} as name, ${tag.number} as number
      from inklog.users self
      where self.id = ${userId} and ${tag.name} is not null
        and not ${hidden(tag)}
        and not exists (select 1 from ${owners(tag)} and owner.id <> self.id)
    `);
    return rows[0] ?? null;
  }

  /** Turns down a Splashtag that someone else has uploaded battles under. */
  async checkClaim(splashtag: Splashtag, userId: string): Promise<void> {
    const tag = {
      name: sql`${splashtag.name}`,
      number: sql`${splashtag.number}`,
    };
    const { rows } = await this.db.execute<{ others: boolean; own: boolean }>(
      sql`
        select coalesce(bool_or(owner.id <> ${userId}), false) as others,
          coalesce(bool_or(owner.id = ${userId}), false) as own
        from ${owners(tag)}`,
    );
    if (rows[0].others && !rows[0].own) {
      throw new ConflictException(
        'Another player already uploads battles with that name in the game',
      );
    }
  }

  /**
   * The accounts of the other players in a battle, by the id of their row. Those
   * with a private profile are left out.
   */
  async accountsIn(battleId: string): Promise<Map<number, Account>> {
    const tag = { name: sql`p.name`, number: sql`p.number` };
    const { rows } = await this.db.execute<Account & { playerId: number }>(sql`
      select p.id::int as "playerId", account.*
      from inklog.battle_players p
      join inklog.battles b on b.id = p.battle_id
      cross join lateral (
        select owner.handle, owner.display_name as "displayName",
          owner.avatar_url as "avatarUrl"
        from ${owners(tag)}
        -- Should two accounts use one Splashtag, the one that uploaded this very
        -- battle is right. Otherwise it's whoever used it first.
        order by mine.client_uuid = b.client_uuid desc nulls last,
          mine.created_at, owner.handle
        limit 1
      ) account
      where p.battle_id = ${battleId} and not p.is_me
        and not exists (select 1 from ${owners(tag)} and not owner.is_public)
      union all
      select p.id::int, claimed.*
      from inklog.battle_players p
      join inklog.battles b on b.id = p.battle_id
      cross join lateral (
        select claimant.handle, claimant.display_name, claimant.avatar_url
        from ${claimant(tag)}
          -- Whoever uploaded the battle is already in it as someone else.
          and claimant.id <> b.user_id
      ) claimed
      where p.battle_id = ${battleId} and not p.is_me
    `);
    return new Map(rows.map(({ playerId, ...account }) => [playerId, account]));
  }

  /** The player's battles, each one once and from their side. */
  private seen(tag: { name: SQL; number: SQL }) {
    return sql`
      select distinct on (coalesce(b.client_uuid, b.id))
        b.id, b.played_at, b.lobby, b.rule, b.stage, b.knockout, b.details,
        p.team, p.weapon, p.kill, p.assist, p.death, p.special, p.inked,
        p.splashtag_title as title,
        case
          when p.team = 'our' or b.result = 'draw' then b.result
          -- With three teams, the uploader losing doesn't say who won. Counting
          -- only the losses that are certain would drag win rates down.
          when b.rule = 'tricolor' or p.team = 'third' then null
          when b.result = 'win' then 'lose'
          when b.result in ('lose', 'exempted_lose') then 'win'
        end as result
      from inklog.battle_players p
      join ${publicBattles} on b.id = p.battle_id
      where lower(p.name) = lower(${tag.name}) and p.name = ${tag.name}
        and p.number = ${tag.number}
        and ${notPrivateLobby}
      order by coalesce(b.client_uuid, b.id), b.created_at`;
  }

  private async breakdown(
    tag: { name: SQL; number: SQL },
    by: Dimension,
    kind: CatalogKind,
  ) {
    const column = sql.raw(by);
    const { rows } = await this.db.execute<Totals & { key: string }>(sql`
      with seen as (${this.seen(tag)})
      select ${column} as key, ${totals}
      from seen
      where ${column} is not null
      group by ${column}
      order by count(*) desc, ${column}
    `);
    return rows.map((row) => ({ ...row, name: catalogName(kind, row.key) }));
  }

  private async latest(tag: { name: SQL; number: SQL }) {
    const { rows } = await this.db.execute<{
      id: string;
      lobby: string | null;
      rule: string | null;
      stage: string | null;
      weapon: string | null;
      result: string | null;
      knockout: boolean | null;
      kill: number | null;
      assist: number | null;
      death: number | null;
      special: number | null;
      inked: number | null;
      details: BattleDetails;
      team: BattlePlayer['team'];
      playedAt: string;
    }>(sql`
      with seen as (${this.seen(tag)})
      select id, lobby, rule, stage, weapon, result, knockout,
        kill, assist, death, special, inked, details, team,
        ${iso(sql`played_at`)} as "playedAt"
      from seen
      order by played_at desc
      limit ${LATEST}
    `);
    return rows.map(({ team, details, ...row }) => ({
      ...row,
      // The only game with Splashtags.
      game: CURRENT_GAME,
      details: scoreSeenFrom(details, team),
      lobby: named('lobbies', row.lobby),
      rule: named('rules', row.rule),
      stage: named('stages', row.stage),
      weapon: named('weapons', row.weapon),
    }));
  }
}

const named = (kind: CatalogKind, key: string | null) =>
  key === null ? null : { key, name: catalogName(kind, key) };

const totals = sql`
  count(*)::int as "battles",
  (count(*) filter (where result = 'win'))::int as "wins",
  (count(*) filter (where result = 'lose'))::int as "losses",
  round(100.0 * count(*) filter (where result = 'win')
    / nullif(count(*) filter (where result in ('win', 'lose')), 0), 1)::float8 as "winRate",
  round(sum(kill) filter (where kill is not null and death is not null)::numeric
    / nullif(sum(death) filter (where kill is not null and death is not null), 0), 2)::float8 as "killRatio",
  round(avg(kill), 2)::float8 as "avgKill",
  round(avg(death), 2)::float8 as "avgDeath",
  round(avg(assist), 2)::float8 as "avgAssist",
  round(avg(special), 2)::float8 as "avgSpecial",
  round(avg(inked), 2)::float8 as "avgInked"`;
