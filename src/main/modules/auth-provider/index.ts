import { initAuthToken, stopAuthTokenRefresh } from '../../app/auth/service/get-service-auth-token';

export class AuthProvider {
  public async enable(): Promise<void> {
    await initAuthToken();
  }

  public disable(): void {
    stopAuthTokenRefresh();
  }
}
