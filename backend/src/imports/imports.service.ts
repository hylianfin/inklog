import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { waitUntil } from '@vercel/functions';
import { and, desc, eq, inArray, lt } from 'drizzle-orm';
import {
  battleInputSchema,
  type ParsedBattle,
} from '../battles/battle-input.js';
import { BattlesService } from '../battles/battles.service.js';
import { isUniqueViolation, type Database } from '../database/database.js';
import { imports, type Import } from '../database/schema.js';
import { readLines, UnreadableFileError } from './battle-lines.js';
import { PAGE_SIZE, StatinkClient, StatinkError } from './statink.client.js';

const BATCH = 100;
const HEARTBEAT_MS = 60_000;
/** An import that hasn't moved for this long was cut off by a restart. */
const STALE_MS = 5 * HEARTBEAT_MS;

const INTERRUPTED =
  'The import was interrupted. Start it again: battles you already have are skipped.';
const NO_BATTLES =
  'No Splatoon 3 battles found. On stat.ink, use "JSON (stat.ink format, gzipped)" under "Export (Splatoon 3)".';

@Injectable()
export class ImportsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ImportsService.name);
  /** Imports this server is working on, or has waiting. */
  private readonly active = new Set<string>();
  /** API imports run one after another: see StatinkClient. */
  private apiQueue: Promise<void> = Promise.resolve();
  private heartbeat?: NodeJS.Timeout;
  private stopping = false;

  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly battles: BattlesService,
    private readonly statink: StatinkClient,
  ) {}

  onModuleInit() {
    this.heartbeat = setInterval(() => {
      this.touchActive().catch((error) => this.logger.warn(error));
    }, HEARTBEAT_MS);
    this.heartbeat.unref();
  }

  async onModuleDestroy() {
    this.stopping = true;
    clearInterval(this.heartbeat);
    if (this.active.size > 0) {
      await this.db
        .update(imports)
        .set({ status: 'failed', error: INTERRUPTED })
        .where(inArray(imports.id, [...this.active]));
    }
  }

  async startFile(userId: string, file: Buffer): Promise<Import> {
    const job = await this.create(userId, 'file');
    // Vercel stops a server that has answered, unless it's told to wait.
    // Anywhere else this does nothing.
    waitUntil(this.run(job, () => this.importFile(job, file)));
    return job;
  }

  /** The token is only used to prove whose battles these are. It isn't kept. */
  async startApi(
    userId: string,
    screenName: string,
    token: string,
  ): Promise<Import> {
    const job = await this.create(userId, 'api');
    this.apiQueue = this.apiQueue.then(() =>
      this.run(job, () => this.importFromApi(job, screenName, token)),
    );
    waitUntil(this.apiQueue);
    return job;
  }

  async list(userId: string): Promise<Import[]> {
    await this.failStale(userId);
    return this.db
      .select()
      .from(imports)
      .where(eq(imports.userId, userId))
      .orderBy(desc(imports.createdAt))
      .limit(20);
  }

  async findOne(id: string, userId: string): Promise<Import> {
    await this.failStale(userId);
    const [job] = await this.db
      .select()
      .from(imports)
      .where(and(eq(imports.id, id), eq(imports.userId, userId)));
    if (!job) {
      throw new NotFoundException('No such import');
    }
    return job;
  }

  private async create(
    userId: string,
    source: Import['source'],
  ): Promise<Import> {
    await this.failStale(userId);
    try {
      const [job] = await this.db
        .insert(imports)
        .values({ userId, source })
        .returning();
      this.active.add(job.id);
      return job;
    } catch (error) {
      if (isUniqueViolation(error, 'imports_one_active_per_user_idx')) {
        throw new ConflictException('You already have an import running');
      }
      throw error;
    }
  }

  /** Never rejects: whatever goes wrong is recorded on the import. */
  private async run(job: Import, work: () => Promise<void>): Promise<void> {
    try {
      if (this.stopping) {
        return;
      }
      await this.save(job, { status: 'running' });
      await work();
      const found = job.imported + job.skipped > 0;
      await this.save(
        job,
        found || job.invalid === 0
          ? { status: 'done' }
          : { status: 'failed', error: NO_BATTLES },
      );
    } catch (error) {
      const expected =
        error instanceof UnreadableFileError || error instanceof StatinkError;
      if (!expected) {
        this.logger.error(`Import ${job.id} failed`, error);
      }
      await this.save(job, {
        status: 'failed',
        error: expected ? error.message : 'Something went wrong on our side.',
      }).catch((e) => this.logger.error(`Import ${job.id} was not saved`, e));
    } finally {
      this.active.delete(job.id);
    }
  }

  private async importFile(job: Import, file: Buffer): Promise<void> {
    let batch: unknown[] = [];
    for await (const line of readLines(file)) {
      batch.push(parseJson(line));
      if (batch.length === BATCH) {
        await this.saveBatch(job, batch);
        batch = [];
        if (this.stopping || job.imported + job.skipped === 0) {
          // A whole batch without a battle: this is some other file.
          return;
        }
      }
    }
    await this.saveBatch(job, batch);
  }

  private async importFromApi(
    job: Import,
    screenName: string,
    token: string,
  ): Promise<void> {
    const own = await this.statink.ownBattleIds(token);
    // Battles come newest first, so once an import has finished, a page
    // without anything new means that the rest is already here.
    const [finished] = await this.db
      .select({ id: imports.id })
      .from(imports)
      .where(
        and(
          eq(imports.userId, job.userId),
          eq(imports.source, 'api'),
          eq(imports.status, 'done'),
        ),
      )
      .limit(1);
    let previousPage = '';
    for (let page = 1; !this.stopping; page++) {
      const battles = await this.statink.battles(screenName, page);
      if (page === 1 && battles.length > 0 && !battles.some(isIn(own))) {
        throw new StatinkError(
          `That API token doesn't belong to ${screenName}. Use the screen name and the token from the same stat.ink profile.`,
        );
      }
      // Past the end, stat.ink repeats its last page.
      const thisPage = JSON.stringify(battles.map(battleId));
      if (battles.length === 0 || thisPage === previousPage) {
        return;
      }
      previousPage = thisPage;
      const before = job.imported;
      await this.saveBatch(job, battles);
      const nothingNew = job.imported === before;
      if (battles.length < PAGE_SIZE || (finished && nothingNew)) {
        return;
      }
    }
  }

  private async saveBatch(job: Import, items: unknown[]): Promise<void> {
    const parsed: ParsedBattle[] = [];
    for (const item of items) {
      const result = battleInputSchema.safeParse(withId(item));
      if (result.success) {
        parsed.push(result.data);
      }
    }
    const inserted = await this.battles.insertMany(
      job.userId,
      job.source === 'file' ? 'statink_file' : 'statink_api',
      parsed,
    );
    job.imported += inserted;
    job.skipped += parsed.length - inserted;
    job.invalid += items.length - parsed.length;
    if (!this.stopping) {
      await this.save(job, {});
    }
  }

  private async save(
    job: Import,
    changes: Partial<Pick<Import, 'status' | 'error'>>,
  ): Promise<void> {
    if (this.stopping) {
      return; // onModuleDestroy has the last word.
    }
    Object.assign(job, changes, { updatedAt: new Date() });
    const { status, error, imported, skipped, invalid, updatedAt } = job;
    await this.db
      .update(imports)
      .set({ status, error, imported, skipped, invalid, updatedAt })
      .where(eq(imports.id, job.id));
  }

  private async touchActive(): Promise<void> {
    if (this.active.size > 0) {
      await this.db
        .update(imports)
        .set({ updatedAt: new Date() })
        .where(inArray(imports.id, [...this.active]));
    }
  }

  private async failStale(userId: string): Promise<void> {
    await this.db
      .update(imports)
      .set({ status: 'failed', error: INTERRUPTED })
      .where(
        and(
          eq(imports.userId, userId),
          inArray(imports.status, ['queued', 'running']),
          lt(imports.updatedAt, new Date(Date.now() - STALE_MS)),
        ),
      );
  }
}

function parseJson(line: string): unknown {
  try {
    return JSON.parse(line);
  } catch {
    return undefined;
  }
}

/** `uuid` is the game's battle id; `id` is stat.ink's own, always present. */
function battleId(battle: unknown): string | undefined {
  const { uuid, id } = (battle ?? {}) as { uuid?: unknown; id?: unknown };
  const value = uuid ?? id;
  return typeof value === 'string' ? value.toLowerCase() : undefined;
}

const isIn = (ids: Set<string>) => (battle: unknown) =>
  ids.has(battleId(battle) ?? '');

/** So that importing twice finds the battles that have no `uuid` as well. */
const withId = (battle: unknown) =>
  typeof battle === 'object' && battle !== null
    ? { ...battle, uuid: battleId(battle) }
    : battle;
