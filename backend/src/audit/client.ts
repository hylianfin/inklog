import { AsyncLocalStorage } from 'node:async_hooks';
import { isIPv4, isIPv6 } from 'node:net';
import type { NextFunction, Request, Response } from 'express';

/** What is remembered about who sent a request. */
export interface Client {
  network: string | null;
  userAgent: string | null;
}

const clients = new AsyncLocalStorage<Client>();

/** Whoever sent the request that's being handled, from anywhere in the code. */
export const currentClient = (): Client =>
  clients.getStore() ?? { network: null, userAgent: null };

/** Middleware that makes `currentClient` work. */
export function rememberClient(
  request: Request,
  _response: Response,
  next: NextFunction,
) {
  const client = {
    network: networkOf(request.ip),
    userAgent: request.get('user-agent')?.slice(0, 300) ?? null,
  };
  clients.run(client, next);
}

/**
 * The network an address is in, such as 84.12.7.0/24. That's enough to notice a
 * login from somewhere else, without keeping anyone's exact address.
 */
export function networkOf(address?: string): string | null {
  const ip = address?.replace(/^::ffff:(?=\d+\.)/i, '') ?? '';
  if (isIPv4(ip)) {
    return `${ip.split('.').slice(0, 3).join('.')}.0/24`;
  }
  if (!isIPv6(ip)) {
    return null;
  }
  // "::" stands for as many zeros as are missing.
  const [before, after] = ip
    .split('%')[0]
    .split('::')
    .map((part) => (part ? part.split(':') : []));
  const missing = 8 - before.length - (after?.length ?? 0);
  const groups = after
    ? [...before, ...Array<string>(missing).fill('0'), ...after]
    : before;
  const start = groups.slice(0, 3).map((group) => parseInt(group, 16) || 0);
  return `${start.map((group) => group.toString(16)).join(':')}::/48`;
}
