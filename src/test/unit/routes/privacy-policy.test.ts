import { describe, expect, jest, test } from '@jest/globals';

import { PublicRoutes } from '../../../main/constants';
import { renderLocalizedView } from '../../../main/modules/i18n';
import setupPrivacyPolicyRoute from '../../../main/routes/privacy-policy';
import { generatePrivacyPolicyContent } from '../../../main/views/privacy-policy/content';

jest.mock('../../../main/modules/i18n', () => ({
  renderLocalizedView: jest.fn(),
}));

describe('privacy policy route', () => {
  test('registers GET /privacy-policy and renders view', () => {
    const renderLocalizedViewMock = renderLocalizedView as jest.MockedFunction<typeof renderLocalizedView>;
    const get = jest.fn();
    const app = { get } as unknown as { get: (path: string, handler: (...args: unknown[]) => void) => void };

    setupPrivacyPolicyRoute(app as never);

    expect(get).toHaveBeenCalledTimes(1);
    expect(get.mock.calls[0][0]).toBe(PublicRoutes.privacyPolicy);

    const handler = get.mock.calls[0][1] as (req: unknown, res: unknown) => void;
    const req = {};
    const res = {};

    handler(req, res);

    expect(renderLocalizedViewMock).toHaveBeenCalledTimes(1);
    expect(renderLocalizedViewMock).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      'privacy-policy/index',
      generatePrivacyPolicyContent
    );
  });
});
