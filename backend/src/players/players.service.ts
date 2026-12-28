import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, ilike, inArray, isNotNull, or, sql } from 'drizzle-orm';
import { catalogName, type Game } from '../catalog/catalog.js';
import type { Database } from '../database/database.js';
import {
  battles,
  follows,
  identities,
  teamMembers,
  users,
} from '../database/schema.js';
import type { User } from '../users/user.js';
import { UsersRepository } from '../users/users.repository.js';

@Injectable()
export class PlayersService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly users: UsersRepository,
  ) {}

  /** The player in a URL, if the viewer may see them. `me` is the viewer. */
  async resolve(handle: string, viewer: User | null): Promise<User> {
    if (handle === 'me') {
      if (!viewer) {
        throw new UnauthorizedException();
      }
      return viewer;
    }
    const player = await this.users.findByHandle(handle);
    if (!player) {
      throw new NotFoundException('No such player');
    }
    if (!(await this.canView(player, viewer?.id ?? null))) {
      throw new ForbiddenException('This profile is private');
    }
    return player;
  }

  /** A private profile is still open to its owner and to their teammates. */
  async canView(
    player: Pick<User, 'id' | 'isPublic'>,
    viewerId: string | null,
  ): Promise<boolean> {
    if (player.isPublic || player.id === viewerId) {
      return true;
    }
    if (!viewerId) {
      return false;
    }
    const viewersTeams = this.db
      .select({ teamId: teamMembers.teamId })
      .from(teamMembers)
      .where(eq(teamMembers.userId, viewerId));
    const shared = await this.db
      .select({ teamId: teamMembers.teamId })
      .from(teamMembers)
      .where(
        and(
          eq(teamMembers.userId, player.id),
          inArray(teamMembers.teamId, viewersTeams),
        ),
      )
      .limit(1);
    return shared.length > 0;
  }

  /** Public players with their totals, those with the most battles first. */
  async search(
    viewerId: string | null,
    { search, following }: { search?: string; following: boolean },
  ) {
    const typed = search?.replace('@', '').replace(/[\\%_]/g, '\\$&');
    const isFollowed = sql<boolean>`exists (
      select 1 from ${follows}
      where ${follows.followerId} = ${viewerId}::uuid and ${follows.followeeId} = ${users.id}
    )`;
    const total = sql<number>`(select count(*)::int from ${battles} where ${battles.userId} = ${users.id})`;
    const rows = await this.db
      .select({
        id: users.id,
        handle: users.handle,
        displayName: users.displayName,
        avatarUrl: users.avatarUrl,
        battles: total,
        winRate: sql<number | null>`(
          select round(100.0 * count(*) filter (where ${battles.result} = 'win')
            / nullif(count(*) filter (where ${battles.result} in ('win', 'lose')), 0), 1)::float8
          from ${battles} where ${battles.userId} = ${users.id}
        )`,
        mainWeapon: sql<string | null>`(
          select ${battles.game} || ' ' || ${battles.weapon} from ${battles}
          where ${battles.userId} = ${users.id} and ${battles.weapon} is not null
          group by ${battles.game}, ${battles.weapon}
          order by count(*) desc, ${battles.weapon} limit 1
        )`,
        isFollowing: isFollowed,
      })
      .from(users)
      .where(
        and(
          eq(users.isPublic, true),
          following ? isFollowed : undefined,
          typed
            ? or(
                ilike(users.handle, `%${typed}%`),
                ilike(users.displayName, `%${typed}%`),
              )
            : undefined,
        ),
      )
      .orderBy(sql`${total} desc`, users.handle)
      .limit(50);
    return rows.map(({ id, ...row }) => ({
      ...row,
      isMe: id === viewerId,
      mainWeapon: weaponName(row.mainWeapon),
    }));
  }

  async profile(player: User, viewer: User | null) {
    const [perGame, followers, following, isFollowing] = await Promise.all([
      this.db
        .select({ game: battles.game, battles: sql<number>`count(*)::int` })
        .from(battles)
        .where(eq(battles.userId, player.id))
        .groupBy(battles.game),
      this.db.$count(follows, eq(follows.followeeId, player.id)),
      this.db.$count(follows, eq(follows.followerId, player.id)),
      viewer
        ? this.db.$count(
            follows,
            and(
              eq(follows.followerId, viewer.id),
              eq(follows.followeeId, player.id),
            ),
          )
        : 0,
    ]);
    return {
      handle: player.handle,
      displayName: player.displayName,
      avatarUrl: player.avatarUrl,
      bio: player.bio,
      isPublic: player.isPublic,
      joinedAt: player.createdAt,
      battles: perGame.reduce((sum, { battles }) => sum + battles, 0),
      /** Only the games they have battles of. */
      battlesByGame: Object.fromEntries(
        perGame.map(({ game, battles }) => [game, battles]),
      ),
      followers,
      following,
      isFollowing: isFollowing > 0,
      isMe: player.id === viewer?.id,
      ...(player.id === viewer?.id && (await this.accountOf(player))),
    };
  }

  /** What only the owner gets to know about their account. */
  private async accountOf(player: User) {
    const [[credentials], discord] = await Promise.all([
      this.db
        .select({ hasPassword: isNotNull(users.passwordHash).mapWith(Boolean) })
        .from(users)
        .where(eq(users.id, player.id)),
      this.db.$count(
        identities,
        and(
          eq(identities.userId, player.id),
          eq(identities.provider, 'discord'),
        ),
      ),
    ]);
    return {
      email: player.email,
      /** Their name in the game, if they filled it in. */
      splashtag:
        player.splashtagName !== null && player.splashtagNumber !== null
          ? { name: player.splashtagName, number: player.splashtagNumber }
          : null,
      role: player.role,
      hasPassword: credentials.hasPassword,
      hasDiscord: discord > 0,
    };
  }

  async follow(viewer: User, player: User): Promise<void> {
    if (viewer.id === player.id) {
      throw new BadRequestException("You can't follow yourself");
    }
    await this.db
      .insert(follows)
      .values({ followerId: viewer.id, followeeId: player.id })
      .onConflictDoNothing();
  }

  async unfollow(viewerId: string, handle: string): Promise<void> {
    // Not resolve(): a player who has gone private can still be unfollowed.
    const player = await this.users.findByHandle(handle);
    if (player) {
      await this.db
        .delete(follows)
        .where(
          and(
            eq(follows.followerId, viewerId),
            eq(follows.followeeId, player.id),
          ),
        );
    }
  }
}

/** For a game and a weapon's key, such as "splatoon-2 sshooter". */
function weaponName(found: string | null) {
  const [game, weapon] = found?.split(' ') ?? [];
  return weapon ? catalogName('weapons', weapon, game as Game) : null;
}
