import { Policy } from '@nestjs/authorization';
import type { User } from '../users/user.js';

@Policy()
export class AdminPolicy {
  enter(user: User | null) {
    return user?.role === 'admin';
  }

  /** Not other admins, nor themselves: there's always one left to undo things. */
  manage(user: User, player: User) {
    return user.role === 'admin' && player.role !== 'admin';
  }
}
