import { applyDecorators, Controller, UseGuards } from '@nestjs/common';
import { Authenticate } from '@nestjs/authentication';
import { AuthorizationGuard, Can } from '@nestjs/authorization';
import { SessionAuth } from '../auth/session-auth.provider.js';
import { AdminPolicy } from './admin.policy.js';

/**
 * A controller under `v1/admin` that only admins get into. Only from the
 * website: the token of a stolen app isn't enough.
 */
export const AdminOnly = () =>
  applyDecorators(
    Controller('v1/admin'),
    Authenticate({ providers: [SessionAuth] }),
    UseGuards(AuthorizationGuard),
    Can(AdminPolicy, 'enter'),
  );
