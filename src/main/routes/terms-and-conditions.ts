import { Application, Request, Response } from 'express';

import { RouteNames, ViewNames } from '../constants';
import { renderLocalizedView } from '../modules/i18n';
import { generateTermsAndConditionsContent as pageContent } from '../views/terms-and-conditions/content';

export default function setupTermsAndConditionsRoute(app: Application): void {
  app.get(RouteNames.termsAndConditions, (req: Request, res: Response) => {
    renderLocalizedView(
      req, res, ViewNames.TermsAndConditions, pageContent
    );
  });
}
