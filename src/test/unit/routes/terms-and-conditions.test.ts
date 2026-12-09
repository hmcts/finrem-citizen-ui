import { describe, expect, jest, test } from '@jest/globals';

import { PublicRoutes } from '../../../main/constants';
import { renderLocalizedView } from '../../../main/modules/i18n';
import setupTermsAndConditionsRoute from '../../../main/routes/terms-and-conditions';
import { generateTermsAndConditionsContent } from '../../../main/views/terms-and-conditions/content';

jest.mock('../../../main/modules/i18n', () => ({
  renderLocalizedView: jest.fn(),
}));

describe('terms and conditions route', () => {
  test('registers GET /terms-and-conditions and renders view', () => {
    const renderLocalizedViewMock = renderLocalizedView as jest.MockedFunction<typeof renderLocalizedView>;
    const get = jest.fn();
    const app = { get } as unknown as { get: (path: string, handler: (...args: unknown[]) => void) => void };

    setupTermsAndConditionsRoute(app as never);

    expect(get).toHaveBeenCalledTimes(1);
    expect(get.mock.calls[0][0]).toBe(PublicRoutes.termsAndConditions);

    const handler = get.mock.calls[0][1] as (req: unknown, res: unknown) => void;
    const req = {};
    const res = {};

    handler(req, res);

    expect(renderLocalizedViewMock).toHaveBeenCalledTimes(1);
    expect(renderLocalizedViewMock).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      'terms-and-conditions/index',
      generateTermsAndConditionsContent
    );
  });
});
