const logger = {
  info: jest.fn(),
  error: jest.fn(),
};

jest.mock('@hmcts/nodejs-logging', () => ({
  Logger: {
    getLogger: jest.fn(() => logger),
  },
}));

jest.mock('axios', () => ({
  __esModule: true,
  default: {
    post: jest.fn(),
  },
}));

jest.mock('otplib', () => ({
  generate: jest.fn().mockResolvedValue('12345'),
}));

jest.useFakeTimers({ legacyFakeTimers: true });

import axios, { AxiosStatic } from 'axios';

import {
  getServiceAuthToken,
  initAuthToken,
  stopAuthTokenRefresh,
} from '../../../../../main/app/auth/service/get-service-auth-token';

const mockedAxios = axios as unknown as jest.Mocked<AxiosStatic>;

beforeEach(() => {
  jest.clearAllMocks();
  jest.clearAllTimers();
  stopAuthTokenRefresh();
});

describe('initAuthToken', () => {
  test('Should set an interval to start fetching a token', async () => {
    (mockedAxios.post as jest.Mock).mockResolvedValue({ data: 'token' });

    await initAuthToken();

    expect(mockedAxios.post).toHaveBeenCalledWith(
      'http://rpe-service-auth-provider-aat.service.core-compute-aat.internal/lease',
      {
        microservice: 'finrem_citizen_ui',
        oneTimePassword: expect.anything(),
      }, 
      { timeout: 10000 }
    );
  });

  test('Should log and rethrow errors when token retrieval fails', async () => {
    const error = { response: { status: 500, data: 'Error' } };
    (mockedAxios.post as jest.Mock).mockRejectedValue(error);

    await expect(initAuthToken()).rejects.toEqual(error);

    expect(logger.error).toHaveBeenCalledWith(
      'Failed to obtain service authorisation token',
      error
    );
  });

  test('Should clear previous refresh interval before setting a new one', async () => {
    (mockedAxios.post as jest.Mock).mockResolvedValue({ data: 'token' });
    const clearIntervalSpy = jest.spyOn(global, 'clearInterval');

    await initAuthToken();
    await initAuthToken();

    expect(clearIntervalSpy).toHaveBeenCalledTimes(1);

    clearIntervalSpy.mockRestore();
  });

  test('Should log token retrieval errors when interval refresh fails', async () => {
    (mockedAxios.post as jest.Mock)
      .mockResolvedValueOnce({ data: 'token' })
      .mockRejectedValueOnce(new Error('refresh failed'));

    await initAuthToken();
    jest.advanceTimersByTime(1000 * 60 * 60);
    await Promise.resolve();
    await Promise.resolve();

    expect(logger.error).toHaveBeenCalledWith(
      'Failed to obtain service authorisation token',
      expect.any(Error)
    );
  });
});

describe('stopAuthTokenRefresh', () => {
  test('Should clear interval and handle being called more than once', async () => {
    (mockedAxios.post as jest.Mock).mockResolvedValue({ data: 'token' });
    const clearIntervalSpy = jest.spyOn(global, 'clearInterval');

    await initAuthToken();
    stopAuthTokenRefresh();
    stopAuthTokenRefresh();

    expect(clearIntervalSpy).toHaveBeenCalled();

    clearIntervalSpy.mockRestore();
  });
});

describe('getServiceAuthToken', () => {
  test('Should return a token', async () => {
    (mockedAxios.post as jest.Mock).mockResolvedValue({ data: 'token' });

    await initAuthToken();

    expect(getServiceAuthToken()).toBe('token');
  });

  test('Should throw an error if token is not available', async () => {
    (mockedAxios.post as jest.Mock).mockResolvedValue({ data: null });

    await initAuthToken();

    expect(() => getServiceAuthToken()).toThrow(
      'Service authorisation token is unavailable'
    );
  });
});
