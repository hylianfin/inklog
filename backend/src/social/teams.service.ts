import { randomBytes } from 'node:crypto';
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, eq } from 'drizzle-orm';
import type { Database } from '../database/database.js';
import { teamMembers, teams, users } from '../database/schema.js';

const MAX_MEMBERS = 50;
const MAX_TEAMS = 20;

const newInviteCode = () => randomBytes(12).toString('base64url');

@Injectable()
export class TeamsService {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async create(userId: string, name: string) {
    await this.checkTeamLimit(userId);
    const id = await this.db.transaction(async (tx) => {
      const [team] = await tx
        .insert(teams)
        .values({ name, inviteCode: newInviteCode() })
        .returning();
      await tx
        .insert(teamMembers)
        .values({ teamId: team.id, userId, role: 'owner' });
      return team.id;
    });
    return this.findOne(id, userId);
  }

  listFor(userId: string) {
    return this.db
      .select({ id: teams.id, name: teams.name, role: teamMembers.role })
      .from(teamMembers)
      .innerJoin(teams, eq(teams.id, teamMembers.teamId))
      .where(eq(teamMembers.userId, userId))
      .orderBy(asc(teams.name));
  }

  async join(userId: string, inviteCode: string) {
    await this.checkTeamLimit(userId);
    const id = await this.db.transaction(async (tx) => {
      // Locked, so that two people can't both take the last place.
      const [team] = await tx
        .select({ id: teams.id })
        .from(teams)
        .where(eq(teams.inviteCode, inviteCode))
        .for('update');
      if (!team) {
        throw new NotFoundException('That invite no longer works');
      }
      const members = await tx.$count(
        teamMembers,
        eq(teamMembers.teamId, team.id),
      );
      if (members >= MAX_MEMBERS) {
        throw new ConflictException('That team is full');
      }
      await tx
        .insert(teamMembers)
        .values({ teamId: team.id, userId, role: 'member' })
        .onConflictDoNothing();
      return team.id;
    });
    return this.findOne(id, userId);
  }

  async findOne(teamId: string, userId: string) {
    const { role } = await this.membership(teamId, userId);
    const [team] = await this.db
      .select()
      .from(teams)
      .where(eq(teams.id, teamId));
    const members = await this.members(teamId);
    return {
      id: team.id,
      name: team.name,
      role,
      inviteCode: team.inviteCode,
      members: members.map(({ id: _, ...member }) => member),
    };
  }

  async memberIds(teamId: string, userId: string): Promise<string[]> {
    await this.membership(teamId, userId);
    return (await this.members(teamId)).map(({ id }) => id);
  }

  /** Stops the current invite from working and makes a new one. */
  async renewInvite(teamId: string, userId: string) {
    await this.requireOwner(teamId, userId);
    const inviteCode = newInviteCode();
    await this.db.update(teams).set({ inviteCode }).where(eq(teams.id, teamId));
    return { inviteCode };
  }

  /** Members can leave. Owners can also remove others. */
  async removeMember(teamId: string, userId: string, handle: string) {
    const member = (await this.members(teamId)).find(
      (candidate) => candidate.handle === handle.toLowerCase(),
    );
    if (!member || member.id !== userId) {
      await this.requireOwner(teamId, userId);
    }
    if (!member) {
      throw new NotFoundException('No such member');
    }
    await this.db.transaction(async (tx) => {
      await tx
        .select({ id: teams.id })
        .from(teams)
        .where(eq(teams.id, teamId))
        .for('update');
      await tx
        .delete(teamMembers)
        .where(
          and(
            eq(teamMembers.teamId, teamId),
            eq(teamMembers.userId, member.id),
          ),
        );
      const left = await tx
        .select()
        .from(teamMembers)
        .where(eq(teamMembers.teamId, teamId))
        .orderBy(asc(teamMembers.joinedAt));
      if (left.length === 0) {
        await tx.delete(teams).where(eq(teams.id, teamId));
      } else if (!left.some(({ role }) => role === 'owner')) {
        // The longest-standing member takes over.
        await tx
          .update(teamMembers)
          .set({ role: 'owner' })
          .where(
            and(
              eq(teamMembers.teamId, teamId),
              eq(teamMembers.userId, left[0].userId),
            ),
          );
      }
    });
  }

  private members(teamId: string) {
    return this.db
      .select({
        id: users.id,
        handle: users.handle,
        displayName: users.displayName,
        avatarUrl: users.avatarUrl,
        role: teamMembers.role,
        joinedAt: teamMembers.joinedAt,
      })
      .from(teamMembers)
      .innerJoin(users, eq(users.id, teamMembers.userId))
      .where(eq(teamMembers.teamId, teamId))
      .orderBy(asc(teamMembers.joinedAt));
  }

  /** To anyone who isn't in it, a team doesn't exist. */
  private async membership(teamId: string, userId: string) {
    const [membership] = await this.db
      .select()
      .from(teamMembers)
      .where(
        and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, userId)),
      );
    if (!membership) {
      throw new NotFoundException('No such team');
    }
    return membership;
  }

  private async requireOwner(teamId: string, userId: string) {
    const { role } = await this.membership(teamId, userId);
    if (role !== 'owner') {
      throw new ForbiddenException('Only the team owner can do that');
    }
  }

  private async checkTeamLimit(userId: string) {
    const count = await this.db.$count(
      teamMembers,
      eq(teamMembers.userId, userId),
    );
    if (count >= MAX_TEAMS) {
      throw new ConflictException(`You can be in ${MAX_TEAMS} teams at most`);
    }
  }
}
