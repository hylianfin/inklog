import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import {
  and,
  desc,
  eq,
  getColumns,
  inArray,
  isNotNull,
  lt,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import {
  catalogName,
  CURRENT_GAME,
  findKey,
  type Game,
  weaponKit,
} from '../catalog/catalog.js';
import type { Database } from '../database/database.js';
import {
  battlePlayers,
  battles,
  users,
  type Battle,
  type BattlePlayer,
  type BattleSource,
} from '../database/schema.js';
import { PlayersService } from '../players/players.service.js';
import {
  type Account,
  SplashtagsService,
} from '../splashtags/splashtags.service.js';
import type { User } from '../users/user.js';
import { battleConditions, type BattleListQuery } from './battle-filters.js';
import type { ParsedBattle } from './battle-input.js';
import { scoreSeenFrom } from './battle-score.js';
import { gearsWithNames, playerKey } from './fill-in.js';

type Owner = Pick<User, 'id' | 'handle' | 'displayName' | 'avatarUrl'>;
type BattleChanges = Partial<
  Pick<
    Battle,
    | 'note'
    | 'privateNote'
    | 'mood'
    | 'tags'
    | 'replayCode'
    | 'partySize'
    | (typeof facts)[number]
  >
>;
/** What the game recorded, so it's only changed in battles logged by hand. */
const facts = ['result', 'rule', 'stage', 'weapon'] as const;

@Injectable()
export class BattlesService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly players: PlayersService,
    private readonly splashtags: SplashtagsService,
  ) {}

  /** Saves the battles the player doesn't have yet, and returns how many. */
  async insertMany(
    userId: string,
    source: BattleSource,
    parsed: ParsedBattle[],
  ): Promise<number> {
    if (parsed.length === 0) {
      return 0;
    }
    const rows = parsed.map((item) => ({ id: randomUUID(), ...item }));
    return this.db.transaction(async (tx) => {
      const inserted = await tx
        .insert(battles)
        .values(
          rows.map(({ id, battle }) => ({ ...battle, id, userId, source })),
        )
        .onConflictDoNothing({ target: [battles.userId, battles.clientUuid] })
        .returning({ id: battles.id });
      const ids = new Set(inserted.map(({ id }) => id));
      const members = rows
        .filter(({ id }) => ids.has(id))
        .flatMap(({ id, players }) =>
          players.map((player) => ({ ...player, battleId: id })),
        );
      if (members.length > 0) {
        await tx.insert(battlePlayers).values(members);
      }
      return inserted.length;
    });
  }

  /** Saves one battle. Sending it again returns the one already saved. */
  async insertOne(
    userId: string,
    source: BattleSource,
    parsed: ParsedBattle,
  ): Promise<Battle> {
    const clientUuid = parsed.battle.clientUuid ?? randomUUID();
    const added = await this.insertMany(userId, source, [
      { ...parsed, battle: { ...parsed.battle, clientUuid } },
    ]);
    const [battle] = await this.db
      .select()
      .from(battles)
      .where(
        and(eq(battles.userId, userId), eq(battles.clientUuid, clientUuid)),
      );
    if (added === 0) {
      await this.fillIn(battle, parsed);
    }
    return battle;
  }

  /**
   * Adds the names of gear and of the event to a battle that was saved without
   * them. Nothing that's already there changes.
   */
  private async fillIn(
    battle: Battle,
    { battle: sent, players }: ParsedBattle,
  ) {
    const eventName = sent.details?.eventName;
    const named = players.some(({ gears }) =>
      Object.values(gears ?? {}).some((gear) => gear?.name),
    );
    if (eventName && !battle.details.eventName) {
      await this.db
        .update(battles)
        .set({ details: { ...battle.details, eventName } })
        .where(eq(battles.id, battle.id));
    }
    if (!named) return;
    const sentByKey = new Map(
      players.map((player) => [playerKey(player), player]),
    );
    const saved = await this.db
      .select()
      .from(battlePlayers)
      .where(eq(battlePlayers.battleId, battle.id));
    for (const player of saved) {
      const key = playerKey(player);
      const match = key && sentByKey.get(key);
      const gears = match && gearsWithNames(player, match);
      if (gears) {
        await this.db
          .update(battlePlayers)
          .set({ gears })
          .where(eq(battlePlayers.id, player.id));
      }
    }
  }

  /**
   * The battles of some players, or of everyone with a public profile. `only`
   * narrows them down further.
   */
  async list(
    from: string[] | 'public',
    viewerId: string | null,
    query: BattleListQuery,
    only?: SQL,
  ) {
    if (from.length === 0) {
      return { battles: [], nextCursor: null };
    }
    const conditions = [
      from === 'public'
        ? eq(users.isPublic, true)
        : inArray(battles.userId, from),
      ...battleConditions(query),
      only,
    ];
    if (query.cursor) {
      const [ms, id] = query.cursor.split('_');
      const playedAt = new Date(Number(ms));
      conditions.push(
        or(
          lt(battles.playedAt, playedAt),
          and(eq(battles.playedAt, playedAt), lt(battles.id, id)),
        )!,
      );
    }
    const rows = await this.db
      .select({ battle: getColumns(battles), owner: ownerColumns })
      .from(battles)
      .innerJoin(users, eq(users.id, battles.userId))
      .where(and(...conditions))
      .orderBy(desc(battles.playedAt), desc(battles.id))
      .limit(query.limit + 1);
    const page = rows.slice(0, query.limit);
    const last = page.at(-1)?.battle;
    return {
      battles: page.map(({ battle, owner }) =>
        toBattleView(battle, owner, viewerId),
      ),
      nextCursor:
        rows.length > query.limit && last
          ? `${last.playedAt.getTime()}_${last.id}`
          : null,
    };
  }

  /**
   * Public battles that others uploaded with this user in them, found by the
   * names they had in their own, or the one they said is theirs. Shown from their side, so a loss for whoever
   * uploaded it can be a win.
   */
  async mentions(
    userId: string,
    { limit, cursor }: { limit: number; cursor?: string },
  ) {
    const [ms, beforeId] = cursor?.split('_') ?? [];
    const uploaded = await this.db
      .selectDistinct({
        name: battlePlayers.name,
        number: battlePlayers.number,
      })
      .from(battlePlayers)
      .innerJoin(battles, eq(battles.id, battlePlayers.battleId))
      .where(
        and(
          eq(battles.userId, userId),
          battlePlayers.isMe,
          isNotNull(battlePlayers.name),
          isNotNull(battlePlayers.number),
        ),
      )
      .orderBy(battlePlayers.name);
    const claimed = await this.splashtags.claimedBy(userId);
    const names =
      claimed &&
      !uploaded.some(
        ({ name, number }) =>
          name === claimed.name && number === claimed.number,
      )
        ? [...uploaded, claimed]
        : uploaded;
    if (names.length === 0) {
      return { names, total: 0, battles: [], nextCursor: null };
    }

    const found = sql`
      select distinct on (b.played_at, b.id) b.id, b.played_at, b.client_uuid,
        p.team, p.weapon, p.kill, p.assist, p.death, p.special, p.inked,
        case
          when p.team = 'our' or b.result = 'draw' then b.result
          -- With three teams, the uploader losing doesn't say who won.
          when b.rule = 'tricolor' or p.team = 'third' then null
          when b.result = 'win' then 'lose'
          when b.result in ('lose', 'exempted_lose') then 'win'
        end as result
      from inklog.battle_players p
      join inklog.battles b on b.id = p.battle_id
      join inklog.users u on u.id = b.user_id and u.is_public
      where not p.is_me and b.user_id <> ${userId}
        and (${or(
          ...names.map(
            ({ name, number }) =>
              sql`(lower(p.name) = lower(${name}) and p.name = ${name} and p.number = ${number})`,
          ),
        )})
      order by b.played_at desc, b.id desc`;
    const [{ rows: total }, { rows }] = await Promise.all([
      this.db.execute<{ total: number }>(
        sql`select count(*)::int as total from (${found}) found`,
      ),
      this.db.execute<
        Pick<
          Battle,
          | 'id'
          | 'weapon'
          | 'result'
          | 'kill'
          | 'assist'
          | 'death'
          | 'special'
          | 'inked'
        > &
          Pick<BattlePlayer, 'team'> & { ownId: string | null }
      >(sql`
        select found.id, found.team, found.weapon, found.result, found.kill,
          found.assist,
          found.death, found.special, found.inked,
          (select own.id from inklog.battles own
            where own.user_id = ${userId}
              and own.client_uuid = found.client_uuid) as "ownId"
        from (${found}) found
        ${ms ? sql`where (found.played_at, found.id) < (${new Date(Number(ms)).toISOString()}::timestamptz, ${beforeId}::uuid)` : sql``}
        order by found.played_at desc, found.id desc
        limit ${limit + 1}
      `),
    ]);

    const page = rows.slice(0, limit);
    const uploads = page.length
      ? await this.db
          .select({ battle: getColumns(battles), owner: ownerColumns })
          .from(battles)
          .innerJoin(users, eq(users.id, battles.userId))
          .where(
            inArray(
              battles.id,
              page.map(({ id }) => id),
            ),
          )
      : [];
    const byId = new Map(uploads.map((upload) => [upload.battle.id, upload]));
    const last = byId.get(page.at(-1)?.id ?? '')?.battle;
    return {
      names,
      total: total[0].total,
      battles: page.flatMap(({ id, team, weapon, ownId, ...mine }) => {
        const upload = byId.get(id);
        return upload
          ? {
              ...toBattleView(upload.battle, upload.owner, userId),
              ...mine,
              weapon: named('weapons', weapon, upload.battle.game),
              details: scoreSeenFrom(upload.battle.details, team),
              /** The same battle among the user's own, if they have it too. */
              ownId,
            }
          : [];
      }),
      nextCursor:
        rows.length > limit && last
          ? `${last.playedAt.getTime()}_${last.id}`
          : null,
    };
  }

  async findOne(id: string, viewerId: string | null) {
    const [row] = await this.db
      .select({
        battle: getColumns(battles),
        owner: { ...ownerColumns, isPublic: users.isPublic },
      })
      .from(battles)
      .innerJoin(users, eq(users.id, battles.userId))
      .where(eq(battles.id, id));
    if (!row || !(await this.players.canView(row.owner, viewerId))) {
      throw new NotFoundException('No such battle');
    }
    const [members, accounts] = await Promise.all([
      this.db
        .select()
        .from(battlePlayers)
        .where(eq(battlePlayers.battleId, id))
        .orderBy(battlePlayers.id),
      this.splashtags.accountsIn(id),
    ]);
    const isOwner = row.owner.id === viewerId;
    const battle = toBattleView(row.battle, row.owner, viewerId);
    // These would tell anyone which stat.ink account is theirs.
    const { splatnetNumber: _, statinkId: __, ...details } = row.battle.details;
    return {
      ...battle,
      weapon: withKit(row.battle.weapon, row.battle.game),
      details,
      players: members.map((member) =>
        toPlayerView(
          member,
          row.battle.game,
          isOwner,
          member.isMe ? battle.player : (accounts.get(member.id) ?? null),
        ),
      ),
    };
  }

  async update(id: string, userId: string, changes: BattleChanges) {
    if (facts.some((fact) => changes[fact] !== undefined)) {
      const [battle] = await this.db
        .select({ source: battles.source, game: battles.game })
        .from(battles)
        .where(and(eq(battles.id, id), eq(battles.userId, userId)));
      if (battle && battle.source !== 'manual') {
        throw new BadRequestException(
          'The game recorded this battle, so its result can’t be changed',
        );
      }
      changes = { ...changes, ...keysOf(changes, battle?.game) };
    }
    const updated = await this.db
      .update(battles)
      .set(changes)
      .where(and(eq(battles.id, id), eq(battles.userId, userId)))
      .returning({ id: battles.id });
    if (updated.length === 0) {
      throw new NotFoundException('No such battle');
    }
    return this.findOne(id, userId);
  }

  async remove(id: string, userId: string): Promise<void> {
    const removed = await this.db
      .delete(battles)
      .where(and(eq(battles.id, id), eq(battles.userId, userId)))
      .returning({ id: battles.id });
    if (removed.length === 0) {
      throw new NotFoundException('No such battle');
    }
  }

  /** So that uploaders for Splatoon 3 only send what is missing. */
  async recentClientUuids(userId: string, limit = 500): Promise<string[]> {
    const rows = await this.db
      .select({ clientUuid: battles.clientUuid })
      .from(battles)
      .where(
        and(
          eq(battles.userId, userId),
          eq(battles.game, CURRENT_GAME),
          isNotNull(battles.clientUuid),
        ),
      )
      .orderBy(desc(battles.playedAt))
      .limit(limit);
    return rows.map(({ clientUuid }) => clientUuid!);
  }

  /** The oldest Splatoon 2 battle from stat.ink, by its number there. */
  async oldestStatinkId(userId: string): Promise<number | null> {
    const [{ oldest }] = await this.db
      .select({
        oldest: sql<
          number | null
        >`min((${battles.details} ->> 'statinkId')::bigint)::float8`,
      })
      .from(battles)
      .where(and(eq(battles.userId, userId), eq(battles.game, 'splatoon-2')));
    return oldest;
  }

  /** What Splatoon 2's uploaders skip: they go by SplatNet 2's numbers. */
  async recentSplatnetNumbers(userId: string, limit: number) {
    const number = sql<number>`(${battles.details} ->> 'splatnetNumber')::int`;
    const rows = await this.db
      .select({ number })
      .from(battles)
      .where(
        and(
          eq(battles.userId, userId),
          eq(battles.game, 'splatoon-2'),
          isNotNull(number),
        ),
      )
      .orderBy(desc(number))
      .limit(limit);
    return rows.map((row) => row.number);
  }
}

/** The keys of what was picked by its key or its name in the web app. */
function keysOf(
  { rule, stage, weapon }: BattleChanges,
  game: Game | undefined,
): BattleChanges {
  const keyOf = (
    kind: Parameters<typeof findKey>[0],
    value?: string | null,
  ) => {
    if (value == null) return undefined;
    const key = findKey(kind, value, game);
    if (!key) {
      throw new BadRequestException(unknownName(value));
    }
    return key;
  };
  return {
    rule: keyOf('rules', rule),
    stage: keyOf('stages', stage),
    weapon: keyOf('weapons', weapon),
  };
}
export const unknownName = (value: string) =>
  `InkLog doesn't know "${value.slice(0, 64)}"`;

const ownerColumns = {
  id: users.id,
  handle: users.handle,
  displayName: users.displayName,
  avatarUrl: users.avatarUrl,
};

const named = (
  kind: Parameters<typeof catalogName>[0],
  key: string | null,
  game: Game,
) => (key === null ? null : { key, name: catalogName(kind, key, game) });

const withKit = (weapon: string | null, game: Game) =>
  weapon === null
    ? null
    : { ...named('weapons', weapon, game)!, ...weaponKit(weapon, game) };

/** The mood and the private note are only for the battle's owner. */
function toBattleView(battle: Battle, owner: Owner, viewerId: string | null) {
  const isOwner = owner.id === viewerId;
  const { game } = battle;
  return {
    id: battle.id,
    game,
    player: {
      handle: owner.handle,
      displayName: owner.displayName,
      avatarUrl: owner.avatarUrl,
    },
    lobby: named('lobbies', battle.lobby, game),
    rule: named('rules', battle.rule, game),
    stage: named('stages', battle.stage, game),
    weapon: named('weapons', battle.weapon, game),
    result: battle.result,
    knockout: battle.knockout,
    kill: battle.kill,
    assist: battle.assist,
    death: battle.death,
    special: battle.special,
    inked: battle.inked,
    medals: battle.medals ?? [],
    rankAfter: battle.rankAfter,
    xPowerBefore: battle.xPowerBefore,
    xPowerAfter: battle.xPowerAfter,
    tags: battle.tags ?? [],
    replayCode: battle.replayCode,
    partySize: battle.partySize,
    note: battle.note,
    linkUrl: battle.linkUrl,
    playedAt: battle.playedAt,
    endedAt: battle.endedAt,
    details: scoreSeenFrom(battle.details),
    ...(isOwner && {
      mood: battle.mood,
      privateNote: battle.privateNote,
      source: battle.source,
      agent: battle.agent,
    }),
  };
}

/**
 * The other seven may never have agreed to be on InkLog, so only the player who
 * was in the battle with them sees here what they were called. Those who did
 * sign up, with a public profile, come with their account. SplashtagsService
 * shows what someone's battles add up to, but not who they played with.
 */
function toPlayerView(
  player: BattlePlayer,
  game: Game,
  isOwner: boolean,
  account: Account | null,
) {
  const showName = isOwner || player.isMe;
  return {
    team: player.team,
    isMe: player.isMe,
    name: showName ? player.name : null,
    number: showName ? player.number : null,
    splashtagTitle: showName ? player.splashtagTitle : null,
    account,
    weapon: withKit(player.weapon, game),
    kill: player.kill,
    assist: player.assist,
    death: player.death,
    special: player.special,
    inked: player.inked,
    disconnected: player.disconnected,
    crown: player.crown,
    species: player.species,
    gears: player.gears,
  };
}
