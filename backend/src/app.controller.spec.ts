import { Logger, ServiceUnavailableException } from '@nestjs/common';
import { getDrizzleToken } from '@nestjs/drizzle';
import { Test } from '@nestjs/testing';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';

describe('AppController', () => {
  const execute = vi.fn();
  let controller: AppController;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      controllers: [AppController],
      providers: [
        AppService,
        { provide: getDrizzleToken(), useValue: { execute } },
      ],
    })
      .setLogger(new Logger())
      .compile();
    module.useLogger(false);
    controller = module.get(AppController);
  });

  it('is healthy when the database answers', async () => {
    execute.mockResolvedValueOnce({ rows: [] });
    await expect(controller.health()).resolves.toEqual({ status: 'ok' });
  });

  it('is unavailable when it does not', async () => {
    execute.mockRejectedValueOnce(new Error('connection refused'));
    await expect(controller.health()).rejects.toThrow(
      ServiceUnavailableException,
    );
  });
});
