import config from 'config';
import * as express from 'express';
import * as nunjucks from 'nunjucks';
import * as path from 'path';

import { RouteNames } from '../../constants';
import { COOKIE_PREFERENCES_COOKIE_NAME } from '../../constants/cookies';
import { generateCommonContent } from '../../content/common/content';
import { offsetDate } from '../../functions/task-list/calculate-offset-date';
import { taskListFormItems } from '../../functions/task-list/task-list-form-items';
import { taskListWarningMessage } from '../../functions/task-list/task-list-warning-message';
import { taskStatus } from '../../functions/task-list/task-status';
import { resolveLanguage } from '../i18n';

const FEEDBACK_SURVEY_BASE_URL = 'https://www.smartsurvey.co.uk/s/CFR_feedback/?pageurl=';

function isDynatraceEnabled(): boolean {
  const configValue = config.get<unknown>('dynatrace.enabled');
  return configValue === true || configValue === 'true';
}

function isGoogleAnalyticsEnabled(): boolean {
  const configValue = config.get<unknown>('googleAnalytics.enableTracking');
  return configValue === true || configValue === 'true';
}

const formatCaseNumber = (caseNumber: string): string => {
  if (!caseNumber) {
    return '';
  }
  return caseNumber.replace(/(\d{4})(?=\d)/g, '$1-');
};

const getHeaderValue = (header: string | string[] | undefined): string | undefined => {
  const value = Array.isArray(header) ? header[0] : header;

  return value?.split(',')[0].trim();
};

const getCurrentUrl = (req: express.Request): URL => {
  const forwardedProtocol = getHeaderValue(req.headers['x-forwarded-proto']);
  const forwardedHost = getHeaderValue(req.headers['x-forwarded-host']);
  const protocol = forwardedProtocol || req.protocol || 'http';
  const host = forwardedHost || req.get('host') || 'localhost:3100';

  return new URL(req.originalUrl || req.url || '/', `${protocol}://${host}`);
};

export const buildFeedbackSurveyUrl = (req: express.Request): string =>
  `${FEEDBACK_SURVEY_BASE_URL}${encodeURIComponent(getCurrentUrl(req).href)}`;

export const addNunjucksLocals: express.RequestHandler = (req, res, next) => {
  const dynatraceEnabled = isDynatraceEnabled();
  const googleAnalyticsEnabled = isGoogleAnalyticsEnabled();
  const language = resolveLanguage(req);
  const commonContent = generateCommonContent(language);

  res.locals.pagePath = req.path;
  res.locals.feedbackSurveyUrl = buildFeedbackSurveyUrl(req);
  res.locals.globals = {
    cookiePreferencesCookieName: COOKIE_PREFERENCES_COOKIE_NAME,
    nonce: (res.locals.nonce as string),
  };
  res.locals.googleAnalytics = {
    enabled: googleAnalyticsEnabled,
    googleTagManagerId: config.get<string>('googleAnalytics.googleTagManagerId'),
  };
  res.locals.appRoutes = {
    cookies: RouteNames.cookies,
    accessibilityStatement: RouteNames.accessibilityStatement,
    contactUs: RouteNames.contactUs,
    privacyPolicy: RouteNames.privacyPolicy,
    termsAndConditions: RouteNames.termsAndConditions,
  };
  res.locals.dynatrace = {
    enabled: dynatraceEnabled,
    url: dynatraceEnabled ? config.get<string>('dynatrace.url') : '',
  };
  res.locals.common = commonContent;
  res.locals.contact = commonContent.contact;
  next();
};

export class Nunjucks {
  constructor(public developmentMode: boolean) {
    this.developmentMode = developmentMode;
  }

  enableFor(app: express.Express): void {
    app.set('view engine', 'njk');
    const govukTemplates = path.dirname(require.resolve('govuk-frontend/package.json')) + '/dist';
    const viewsPath = path.join(__dirname, '..', '..', 'views');

    const env = nunjucks.configure([govukTemplates, viewsPath], {
      autoescape: true,
      watch: this.developmentMode,
      express: app,
    });

    env.addFilter('offsetDate', offsetDate);
    env.addFilter('taskStatus', taskStatus);
    env.addFilter('taskListWarningMessage', taskListWarningMessage);
    env.addFilter('taskListFormItems', taskListFormItems);
    env.addFilter('formatCaseNumber', formatCaseNumber);

    app.use(addNunjucksLocals);
  }
}
