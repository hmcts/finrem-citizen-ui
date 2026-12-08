import { describe, expect, it, jest } from '@jest/globals';

const initAuthTokenMock = jest.fn();
const stopAuthTokenRefreshMock = jest.fn();

jest.mock('../../../../main/app/auth/service/get-service-auth-token', () => ({
  initAuthToken: initAuthTokenMock,
  stopAuthTokenRefresh: stopAuthTokenRefreshMock,
}));

import { AuthProvider } from '../../../../main/modules/auth-provider';

describe('AuthProvider', () => {
  it('calls initAuthToken when enabled', async () => {
    initAuthTokenMock.mockImplementation(async () => undefined);

    const authProvider = new AuthProvider();
    await authProvider.enable();

    expect(initAuthTokenMock).toHaveBeenCalledTimes(1);
  });

  it('calls stopAuthTokenRefresh when disabled', () => {
    const authProvider = new AuthProvider();
    authProvider.disable();

    expect(stopAuthTokenRefreshMock).toHaveBeenCalledTimes(1);
  });
});
