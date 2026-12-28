import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Put,
  Query,
} from '@nestjs/common';
import { Authenticate, CurrentUser } from '@nestjs/authentication';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, or } from 'drizzle-orm';
import { z } from 'zod';
import { AuditService } from '../audit/audit.service.js';
import {
  battleListSchema,
  type BattleListQuery,
} from '../battles/battle-filters.js';
import { BattlesService } from '../battles/battles.service.js';
import type { Database } from '../database/database.js';
import { follows, users } from '../database/schema.js';
import { PlayersService } from '../players/players.service.js';
import { splashtagSchema } from '../splashtags/splashtags.controller.js';
import { SplashtagsService } from '../splashtags/splashtags.service.js';
import { displayNameSchema, handleSchema, type User } from '../users/user.js';
import { UsersRepository } from '../users/users.repository.js';

const updateProfileSchema = z
  .object({
    handle: handleSchema,
    displayName: displayNameSchema,
    bio: z.string().trim().max(300).nullable(),
    isPublic: z.boolean(),
    splashtag: splashtagSchema.nullable(),
  })
  .partial()
  .refine((changes) => Object.keys(changes).length > 0, 'nothing to change');
type UpdateProfileDto = z.infer<typeof updateProfileSchema>;

const searchSchema = z.object({
  search: z.string().trim().max(40).optional(),
  /** Only the players the viewer follows. */
  following: z.stringbool().default(false),
});

@Controller('v1')
export class PlayersController {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly players: PlayersService,
    private readonly battles: BattlesService,
    private readonly users: UsersRepository,
    private readonly audit: AuditService,
    private readonly splashtags: SplashtagsService,
  ) {}

  @Authenticate({ optional: true })
  @Get('players')
  search(
    @CurrentUser('id') viewerId: string | null,
    @Query({ schema: searchSchema }) query: z.infer<typeof searchSchema>,
  ) {
    return this.players.search(viewerId ?? null, query);
  }

  @Patch('players/me')
  async update(
    @CurrentUser() viewer: User,
    @Body({ schema: updateProfileSchema })
    { splashtag, ...changes }: UpdateProfileDto,
  ) {
    if (splashtag) {
      await this.splashtags.checkClaim(splashtag, viewer.id);
    }
    const user = await this.users.update(viewer.id, {
      ...changes,
      ...(splashtag !== undefined && {
        splashtagName: splashtag?.name ?? null,
        splashtagNumber: splashtag?.number ?? null,
      }),
    });
    if (user.isPublic !== viewer.isPublic) {
      await this.audit.record(
        user.isPublic ? 'profile-public' : 'profile-private',
        user.id,
      );
    }
    return this.players.profile(user, user);
  }

  @Authenticate({ optional: true })
  @Get('players/:handle')
  async profile(
    @Param('handle') handle: string,
    @CurrentUser() viewer: User | null,
  ) {
    const player = await this.players.resolve(handle, viewer);
    return this.players.profile(player, viewer);
  }

  @Authenticate({ optional: true })
  @Get('players/:handle/battles')
  async list(
    @Param('handle') handle: string,
    @CurrentUser() viewer: User | null,
    @Query({ schema: battleListSchema }) query: BattleListQuery,
  ) {
    const player = await this.players.resolve(handle, viewer);
    return this.battles.list([player.id], viewer?.id ?? null, query);
  }

  @Put('players/:handle/follow')
  @HttpCode(204)
  async follow(@Param('handle') handle: string, @CurrentUser() viewer: User) {
    await this.players.follow(
      viewer,
      await this.players.resolve(handle, viewer),
    );
  }

  @Delete('players/:handle/follow')
  @HttpCode(204)
  unfollow(@Param('handle') handle: string, @CurrentUser('id') userId: string) {
    return this.players.unfollow(userId, handle);
  }

  /** The viewer's battles and those of the public players they follow. */
  @Get('feed')
  async feed(
    @CurrentUser() viewer: User,
    @Query({ schema: battleListSchema }) query: BattleListQuery,
  ) {
    const followed = await this.db
      .select({ id: users.id })
      .from(follows)
      .innerJoin(users, eq(users.id, follows.followeeId))
      .where(
        and(
          eq(follows.followerId, viewer.id),
          or(eq(users.isPublic, true), eq(users.id, viewer.id)),
        ),
      );
    return this.battles.list(
      [viewer.id, ...followed.map(({ id }) => id)],
      viewer.id,
      query,
    );
  }
}
