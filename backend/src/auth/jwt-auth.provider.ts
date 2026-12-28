import { Injectable, type ExecutionContext } from '@nestjs/common';
import {
  AuthenticationRegistry,
  JwtBearerProvider,
  type JwtClaims,
} from '@nestjs/authentication';
import type { User } from '../users/user.js';
import { UsersRepository } from '../users/users.repository.js';

/** Three parts with dots between them. Uploader keys never have any. */
const JWT = /^Bearer [\w-]+\.[\w-]+\.[\w-]+$/i;

/**
 * Signs in apps, by the short-lived token from TokensController. The website
 * doesn't use it: a cookie that scripts can't read is safer in a browser, and
 * ends the moment someone logs out.
 */
@Injectable()
export class JwtAuth extends JwtBearerProvider<User> {
  constructor(
    private readonly users: UsersRepository,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this, { order: 1 });
  }

  override async authenticate(context: ExecutionContext) {
    const header = this.header(context, 'authorization');
    // Anything else is ApiKeyAuth's.
    return header && JWT.test(header) ? super.authenticate(context) : null;
  }

  validate({ sub }: JwtClaims) {
    return sub ? this.users.findActive(sub) : null;
  }
}
