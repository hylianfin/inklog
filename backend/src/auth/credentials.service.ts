import { BadRequestException, Injectable } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { AuditService } from '../audit/audit.service.js';
import type { User } from '../users/user.js';
import { UsersRepository } from '../users/users.repository.js';
import { PasswordAttempts } from './attempts.js';
import type {
  ChangeEmailDto,
  ChangePasswordDto,
  SignUpDto,
} from './auth.schemas.js';

@Injectable()
export class CredentialsService {
  constructor(
    private readonly users: UsersRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly attempts: PasswordAttempts,
    private readonly audit: AuditService,
  ) {}

  async register(input: SignUpDto): Promise<User> {
    return this.users.create({
      email: input.email,
      handle: input.handle,
      displayName: input.displayName ?? input.handle,
      passwordHash: await this.passwordHasher.hash(input.password),
    });
  }

  /**
   * The user, or `null` when the email or the password is wrong. Throws after
   * too many wrong ones.
   */
  async verify(email: string, password: string): Promise<User | null> {
    const { last } = this.attempts.start(email);
    const found = await this.users.findCredentials(email);
    // Without a stored hash this checks a dummy one, so the response time
    // doesn't tell which emails have an account.
    const valid = await this.passwordHasher.verify(
      password,
      found?.passwordHash,
    );
    if (!valid || !found?.passwordHash) {
      if (found) {
        await this.audit.record(
          last ? 'sign-in-blocked' : 'sign-in-failed',
          found.user.id,
        );
      }
      return null;
    }
    this.attempts.succeed(email);
    if (this.passwordHasher.needsRehash(found.passwordHash)) {
      await this.users.updatePasswordHash(
        found.user.id,
        await this.passwordHasher.hash(password),
      );
    }
    return found.user;
  }

  async changePassword(user: User, input: ChangePasswordDto): Promise<void> {
    await this.confirm(user, input.current);
    await this.users.updatePasswordHash(
      user.id,
      await this.passwordHasher.hash(input.next),
    );
  }

  async changeEmail(user: User, input: ChangeEmailDto): Promise<void> {
    await this.confirm(user, input.password);
    await this.users.update(user.id, {
      email: input.email,
      emailVerified: false, // nobody has shown yet that it's theirs
    });
  }

  /** Refuses unless the password is right, for accounts that have one. */
  async confirm(user: User, password = ''): Promise<void> {
    const found = await this.users.findCredentials(user.email);
    if (!found?.passwordHash) {
      return;
    }
    // Whoever got hold of a session shouldn't get to guess either.
    this.attempts.start(user.email);
    if (!(await this.passwordHasher.verify(password, found.passwordHash))) {
      throw new BadRequestException('Your current password is wrong');
    }
    this.attempts.succeed(user.email);
  }
}
