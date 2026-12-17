import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const logger = {
  info: jest.fn(),
  error: jest.fn(),
};

type CloseCallback = (error?: Error) => void;

const enableMock = jest.fn(async () => undefined);
const disableMock = jest.fn(() => undefined);
const closeMock = jest.fn((callback: CloseCallback) => callback());
const listenMock = jest.fn(() => ({ close: closeMock }));

const app: {
  locals: { shutdown?: boolean };
  listen: typeof listenMock;
} = {
  locals: {},
  listen: listenMock,
};

jest.mock('config', () => ({
  get: jest.fn((key: string) => {
    if (key === 'use-ssl') {
      return false;
    }

    return undefined;
  }),
}));

jest.mock('../../main/app', () => ({
  app,
}));

jest.mock('../../main/modules/auth-provider', () => ({
  AuthProvider: class {
    public enable = enableMock;
    public disable = disableMock;
  },
}));

jest.mock('@hmcts/nodejs-logging', () => ({
  Logger: {
    getLogger: jest.fn(() => logger),
  },
}));

function getSignalHandler(
  processOnSpy: jest.SpiedFunction<typeof process.on>,
  signal: NodeJS.Signals
): () => void {
  const handlerEntry = processOnSpy.mock.calls.find(([registeredSignal]) => registeredSignal === signal);
  if (!handlerEntry) {
    throw new Error(`Signal handler for ${signal} was not registered`);
  }

  return () => (handlerEntry[1] as (s: string) => void)(signal);
}

async function loadServerWithSpies() {
  const processOnSpy = jest.spyOn(process, 'on').mockImplementation(() => process);
  const processExitSpy = jest.spyOn(process, 'exit').mockImplementation((() => undefined) as never);

  await import('../../main/server');
  await Promise.resolve();

  return { processOnSpy, processExitSpy };
}

describe('server shutdown', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.restoreAllMocks();
    jest.resetModules();

    app.locals = {};
    listenMock.mockReturnValue({ close: closeMock });
    enableMock.mockImplementation(async () => undefined);
  });

  it('exits with 0 status code on clean shutdown', async () => {
    const { processOnSpy, processExitSpy } = await loadServerWithSpies();
    getSignalHandler(processOnSpy, 'SIGTERM')();

    expect(closeMock).toHaveBeenCalled();
    expect(processExitSpy).toHaveBeenCalledWith(0);
    expect(app.locals.shutdown).toBe(true);
  });

  it('exits with 1 status code when server close fails', async () => {
    const closeError = new Error('close failed');
    closeMock.mockImplementation((callback: CloseCallback) => callback(closeError));
    const { processOnSpy, processExitSpy } = await loadServerWithSpies();
    getSignalHandler(processOnSpy, 'SIGINT')();

    expect(logger.error).toHaveBeenCalledWith('Failed to close server cleanly', closeError);
    expect(processExitSpy).toHaveBeenCalledWith(1);
  });

  it('returns immediately when server is not running', async () => {
    enableMock.mockImplementation(() => new Promise(() => undefined));
    const { processOnSpy, processExitSpy } = await loadServerWithSpies();
    getSignalHandler(processOnSpy, 'SIGINT')();

    expect(closeMock).not.toHaveBeenCalled();
    expect(processExitSpy).toHaveBeenCalledWith(0);
  });
});
