import { ForbiddenException } from '@nestjs/common';
import type { User } from '../users/user.js';

/** Only after they've proved who they are, so strangers don't get to know. */
export function refuseSuspended(user: User) {
  if (user.suspendedAt) {
    throw new ForbiddenException('This account is suspended');
  }
}
