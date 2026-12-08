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
): (signal: string) => void {
  const handlerEntry = processOnSpy.mock.calls.find(([registeredSignal]) => registeredSignal === signal);
  if (!handlerEntry) {
    throw new Error(`Signal handler for ${signal} was not registered`);
  }

  return handlerEntry[1] as (signal: string) => void;
}

describe('server graceful shutdown', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.resetModules();

    app.locals = {};
    listenMock.mockReturnValue({ close: closeMock });
    enableMock.mockImplementation(async () => undefined);
  });

  it('disables auth refresh and exits 0 when server closes cleanly', async () => {
    closeMock.mockImplementation((callback: CloseCallback) => callback());

    const processOnSpy = jest.spyOn(process, 'on').mockImplementation(() => process);
    const processExitSpy = jest.spyOn(process, 'exit').mockImplementation((() => undefined) as never);

    await import('../../main/server');
    await Promise.resolve();

    const handler = getSignalHandler(processOnSpy, 'SIGTERM');
    handler('SIGTERM');

    expect(disableMock).toHaveBeenCalledTimes(1);
    expect(app.locals.shutdown).toBe(true);
    expect(closeMock).toHaveBeenCalledTimes(1);
    expect(processExitSpy).toHaveBeenCalledWith(0);

    processOnSpy.mockRestore();
    processExitSpy.mockRestore();
  });

  it('exits 1 when server close returns an error', async () => {
    const closeError = new Error('close failed');
    closeMock.mockImplementation((callback: CloseCallback) => callback(closeError));

    const processOnSpy = jest.spyOn(process, 'on').mockImplementation(() => process);
    const processExitSpy = jest.spyOn(process, 'exit').mockImplementation((() => undefined) as never);

    await import('../../main/server');
    await Promise.resolve();

    const handler = getSignalHandler(processOnSpy, 'SIGINT');
    handler('SIGINT');

    expect(disableMock).toHaveBeenCalledTimes(1);
    expect(closeMock).toHaveBeenCalledTimes(1);
    expect(logger.error).toHaveBeenCalledWith('Failed to close server cleanly', closeError);
    expect(processExitSpy).toHaveBeenCalledWith(1);

    processOnSpy.mockRestore();
    processExitSpy.mockRestore();
  });

  it('exits 0 immediately when server is not running', async () => {
    enableMock.mockImplementation(() => new Promise(() => undefined));

    const processOnSpy = jest.spyOn(process, 'on').mockImplementation(() => process);
    const processExitSpy = jest.spyOn(process, 'exit').mockImplementation((() => undefined) as never);

    await import('../../main/server');

    const handler = getSignalHandler(processOnSpy, 'SIGINT');
    handler('SIGINT');

    expect(disableMock).toHaveBeenCalledTimes(1);
    expect(closeMock).not.toHaveBeenCalled();
    expect(processExitSpy).toHaveBeenCalledWith(0);

    processOnSpy.mockRestore();
    processExitSpy.mockRestore();
  });
});
