import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import express from 'express';

jest.mock('@hmcts/nodejs-logging', () => ({
  Logger: {
    getLogger: () => ({ info: jest.fn(), error: jest.fn(), warn: jest.fn(), debug: jest.fn() }),
  },
}));

jest.mock('connect-redis', () => {
  class MockRedisStore {
    public get = jest.fn();
    public set = jest.fn();
    public destroy = jest.fn();
  }

  return { RedisStore: MockRedisStore };
});

const mockFileStoreConstructor = jest.fn().mockImplementation(() => ({
  get: jest.fn(),
  set: jest.fn(),
  destroy: jest.fn(),
}));

jest.mock('session-file-store', () => jest.fn(() => mockFileStoreConstructor));

const redisOnMock = jest.fn();
const redisQuitMock = jest.fn();

jest.mock('ioredis', () => ({
  Redis: jest.fn().mockImplementation(() => ({
    on: redisOnMock,
    quit: redisQuitMock,
  })),
  Cluster: jest.fn().mockImplementation(() => ({
    on: redisOnMock,
    quit: redisQuitMock,
  })),
}));

jest.mock('express-session', () => {
  const mockSession = jest.fn(() => (_req: unknown, _res: unknown, next: () => void) => next());
  (mockSession as jest.Mock & { Store: object }).Store = class {};
  return mockSession;
});

jest.mock('config', () => ({
  get: jest.fn(),
}));

const mockSessionMiddleware = jest.requireMock('express-session') as jest.Mock;
const configGetMock = (jest.requireMock('config') as { get: jest.MockedFunction<(key: string) => unknown> }).get;
const redisModule = jest.requireMock('ioredis') as { Redis: jest.Mock; Cluster: jest.Mock };

import {
  parseSessionSecret,
  parseSessionStore,
  Session,
  SESSION_STORE_FILE,
  SESSION_STORE_IN_MEMORY,
  SESSION_STORE_REDIS,
} from '../../../../main/modules/session/index';

const defaultConfig: Record<string, unknown> = {
  'session.ttlInSeconds': 3600,
  'secrets.finrem.session-secret': 'test-secret',
  'session.cookieName': 'finrem_session',
  'session.prefix': 'finrem-session',
  'session.store': SESSION_STORE_IN_MEMORY,
  'secrets.finrem.azure-managed-redis-connection-string': 'redis://localhost:6379',
};

function mockConfig(overrides: Record<string, unknown> = {}): void {
  const values = {
    ...defaultConfig,
    ...overrides,
  };

  configGetMock.mockImplementation((key: string) => values[key]);
}

describe('parseSessionSecret', () => {
  it('returns plain string unchanged', () => {
    expect(parseSessionSecret('my-secret')).toBe('my-secret');
  });

  it('returns JSON array of strings as an array', () => {
    const result = parseSessionSecret('["secret1","secret2"]');
    expect(result).toEqual(['secret1', 'secret2']);
  });

  it('returns raw string when JSON parses to a non-array', () => {
    const input = '{"key":"value"}';
    expect(parseSessionSecret(input)).toBe(input);
  });

  it('returns raw string when JSON array contains non-strings', () => {
    const input = '[1,2,3]';
    expect(parseSessionSecret(input)).toBe(input);
  });

  it('returns raw string when JSON starting with [ is invalid', () => {
    const input = '[invalid json';
    expect(parseSessionSecret(input)).toBe(input);
  });

  it('trims whitespace before checking for JSON', () => {
    const result = parseSessionSecret('  ["s1","s2"]  ');
    expect(result).toEqual(['s1', 's2']);
  });

  it('returns string that does not start with [ unchanged', () => {
    expect(parseSessionSecret('plain-string')).toBe('plain-string');
  });
});

describe('parseSessionStore', () => {
  it('returns redis when configured as redis', () => {
    expect(parseSessionStore('redis')).toBe(SESSION_STORE_REDIS);
  });

  it('returns file for supported file store aliases', () => {
    expect(parseSessionStore('file')).toBe(SESSION_STORE_FILE);
    expect(parseSessionStore('file store')).toBe(SESSION_STORE_FILE);
    expect(parseSessionStore('tmp')).toBe(SESSION_STORE_FILE);
  });

  it('returns in-memory for supported in-memory aliases', () => {
    expect(parseSessionStore('in-memory')).toBe(SESSION_STORE_IN_MEMORY);
    expect(parseSessionStore('In Memory')).toBe(SESSION_STORE_IN_MEMORY);
    expect(parseSessionStore('in_memory')).toBe(SESSION_STORE_IN_MEMORY);
    expect(parseSessionStore('memory')).toBe(SESSION_STORE_IN_MEMORY);
  });

  it('throws for unsupported session store values', () => {
    expect(() => parseSessionStore('database')).toThrow(
      'Unsupported session.store "database". Expected "in-memory", "file", or "redis".'
    );
  });
});

describe('Session.enableFor', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockConfig();
  });

  it('configures session with file store when selected outside test environment', () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'development';
    mockConfig({ 'session.store': SESSION_STORE_FILE });

    const session = new Session();
    const app = express();

    session.enableFor(app);

    expect(redisModule.Redis).not.toHaveBeenCalled();
    expect(mockFileStoreConstructor).toHaveBeenCalledWith(
      expect.objectContaining({
        fallbackSessionFn: expect.any(Function),
        logFn: expect.any(Function),
        path: expect.stringContaining('finrem-cui-sessions'),
        retries: 0,
        ttl: 3600,
      })
    );

    expect(mockSessionMiddleware).toHaveBeenCalledWith(
      expect.objectContaining({
        store: expect.anything(),
      })
    );

    process.env.NODE_ENV = originalEnv;
  });

  it('configures session with in-memory store in test environment even when redis is configured', () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'test';
    mockConfig({ 'session.store': SESSION_STORE_REDIS });

    const session = new Session();
    const app = express();

    session.enableFor(app);

    expect(redisModule.Redis).not.toHaveBeenCalled();

    expect(mockSessionMiddleware).toHaveBeenCalledWith(
      expect.objectContaining({
        resave: false,
        saveUninitialized: false,
        rolling: true,
        name: 'finrem_session',
        secret: 'test-secret',
      })
    );

    const callArg = mockSessionMiddleware.mock.calls[0][0] as Record<string, unknown>;
    expect(callArg.store).toBeUndefined();

    process.env.NODE_ENV = originalEnv;
  });

  it('configures session with in-memory store when selected outside test environment', () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'development';

    const session = new Session();
    const app = express();

    session.enableFor(app);

    expect(redisModule.Redis).not.toHaveBeenCalled();

    expect(mockSessionMiddleware).toHaveBeenCalledWith(
      expect.objectContaining({
        resave: false,
        saveUninitialized: false,
        rolling: true,
        name: 'finrem_session',
        secret: 'test-secret',
      })
    );

    const callArg = mockSessionMiddleware.mock.calls[0][0] as {
      cookie: {
        maxAge: number;
      };
      store?: unknown;
    };

    expect(callArg.store).toBeUndefined();
    expect(callArg.cookie.maxAge).toBe(3600 * 1000);
    expect(app.locals.redisClient).toBeUndefined();

    process.env.NODE_ENV = originalEnv;
  });

  it('configures session with Redis store when selected outside test environment', () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'development';
    mockConfig({ 'session.store': SESSION_STORE_REDIS });

    const session = new Session();
    const app = express();

    session.enableFor(app);

    expect(redisModule.Redis).toHaveBeenCalledWith('redis://localhost:6379');

    expect(mockSessionMiddleware).toHaveBeenCalledWith(
      expect.objectContaining({
        resave: false,
        saveUninitialized: false,
        rolling: true,
        name: 'finrem_session',
        secret: 'test-secret',
        store: expect.anything(),
      })
    );

    const callArg = mockSessionMiddleware.mock.calls[0][0] as {
      cookie: {
        maxAge: number;
        sameSite: string;
        secure: boolean;
      };
      store: unknown;
    };

    expect(callArg.store).toBeDefined();
    expect(callArg.cookie.maxAge).toBe(3600 * 1000);

    process.env.NODE_ENV = originalEnv;
  });

  it('Initialises Redis-backed session middleware in non-test environments', () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'aat';
    mockConfig({ 'session.store': SESSION_STORE_REDIS });

    const session = new Session();
    const app = express();

    session.enableFor(app);

    expect(app.locals.redisClient).toBeDefined();
    expect(mockSessionMiddleware).toHaveBeenCalledWith(
      expect.objectContaining({
        store: expect.anything(),
      })
    );
    expect(redisOnMock).toHaveBeenCalledWith('ready', expect.any(Function));
    expect(redisOnMock).toHaveBeenCalledWith('error', expect.any(Function));

    process.env.NODE_ENV = originalEnv;
  });

  it('registers redis connect and error handlers outside test environment', () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'development';
    mockConfig({ 'session.store': SESSION_STORE_REDIS });

    const session = new Session();
    const app = express();

    session.enableFor(app);

    expect(redisOnMock).toHaveBeenCalledWith('ready', expect.any(Function));
    expect(redisOnMock).toHaveBeenCalledWith('error', expect.any(Function));

    process.env.NODE_ENV = originalEnv;
  });

  it('parses JSON array session secret', () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'test';

    mockConfig({ 'secrets.finrem.session-secret': '["s1","s2"]' });

    const session = new Session();
    const app = express();

    session.enableFor(app);

    const callArg = mockSessionMiddleware.mock.calls[0][0] as {
      secret: string | string[];
    };

    expect(callArg.secret).toEqual(['s1', 's2']);

    process.env.NODE_ENV = originalEnv;
  });

  it('sets secure cookie in production', () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';

    const session = new Session();
    const app = express();

    session.enableFor(app);

    const callArg = mockSessionMiddleware.mock.calls[0][0] as {
      cookie: {
        secure: boolean;
        sameSite: string;
      };
    };

    expect(callArg.cookie.secure).toBe(true);
    expect(callArg.cookie.sameSite).toBe('none');

    process.env.NODE_ENV = originalEnv;
  });

  it('sets lax cookie outside production', () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'development';

    const session = new Session();
    const app = express();

    session.enableFor(app);

    const callArg = mockSessionMiddleware.mock.calls[0][0] as {
      cookie: {
        secure: boolean;
        sameSite: string;
      };
    };

    expect(callArg.cookie.secure).toBe(false);
    expect(callArg.cookie.sameSite).toBe('lax');

    process.env.NODE_ENV = originalEnv;
  });
});
