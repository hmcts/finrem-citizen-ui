import { Application, Request, Response } from 'express';

import { RouteNames, ViewNames } from '../constants';
import { renderLocalizedView } from '../modules/i18n';
import { generatePrivacyPolicyContent as pageContent } from '../views/privacy-policy/content';

export default function setupPrivacyPolicyRoute(app: Application): void {
  app.get(RouteNames.privacyPolicy, (req: Request, res: Response) => {
    renderLocalizedView(
      req, res, ViewNames.PrivacyPolicy, pageContent
    );
  });
}
