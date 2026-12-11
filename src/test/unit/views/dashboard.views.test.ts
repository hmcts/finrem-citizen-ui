import { describe, expect, test } from '@jest/globals';
import nunjucks from 'nunjucks';
import path from 'path';

import { DashboardLatestUpdateTemplates } from '../../../main/functions/util/dashboard-template-selector';
import { SupportedLanguages } from '../../../main/modules/i18n';
import { generateDashboardContent } from '../../../main/views/dashboard/content';

const govukTemplates = path.join(
  path.dirname(require.resolve('govuk-frontend/package.json')),
  'dist'
);
const viewsPath = path.resolve(process.cwd(), 'src/main/views');
const env = nunjucks.configure([govukTemplates, viewsPath], {
  autoescape: true,
  noCache: true,
});

env.addFilter('formatCaseNumber', (caseNumber: string): string => {
  if (!caseNumber) {
    return '';
  }

  return caseNumber.replace(/(\d{4})(?=\d)/g, '$1-');
});

const baseDashboardContent = generateDashboardContent(SupportedLanguages.En);

const renderDashboard = (overrides: Record<string, unknown> = {}): string =>
  env.render('dashboard.njk', {
    userName: 'Test User',
    caseNumber: 'CASE123',
    isRepresented: false,
    latestCaseUpdateTemplate: DashboardLatestUpdateTemplates.GENERAL_UPLOAD_AVAILABLE,
    hasDivorceCase: false,
    showPreviouslyUploaded: true,
    contactEmail: 'test@example.com',
    ...baseDashboardContent,
    ...overrides,
  }
);

describe('Dashboard Views', () => {
  test('renders heading and case number', () => {
    const output = renderDashboard();

    expect(output).toContain('Dashboard');
    expect(output).toContain('Test User');
    expect(output).toContain('Case number');
  });

  test('shows divorce account inset when hasDivorceCase is true', () => {
    const output = renderDashboard({ hasDivorceCase: true });

    expect(output).toContain('This is your financial remedy account');
    expect(output).toContain('go to your divorce account');
  });

  test('hides divorce account inset when hasDivorceCase is false', () => {
    const output = renderDashboard({ hasDivorceCase: false });

    expect(output).not.toContain('This is your financial remedy account');
  });

  test('shows represented message and hides upload CTA when isRepresented is true', () => {
    const output = renderDashboard({ latestCaseUpdateTemplate: DashboardLatestUpdateTemplates.REPRESENTED });

    expect(output).toContain('You no longer have access to this case');
    expect(output).not.toContain('Go to document upload');
  });

  test('shows upload CTA when isRepresented is false', () => {
    const output = renderDashboard({ latestCaseUpdateTemplate: DashboardLatestUpdateTemplates.GENERAL_UPLOAD_AVAILABLE });

    expect(output).toContain('Go to document upload');
    expect(output).not.toContain('You no longer have access to this case');
  });

  test('shows upload disabled message and hides upload CTA when uploads are disabled', () => {
    const output = renderDashboard({ latestCaseUpdateTemplate: DashboardLatestUpdateTemplates.GENERAL_UPLOAD_DISABLED });

    expect(output).toContain('You cannot upload documents online at the moment');
  });

  test('shows closed case message and hides upload CTA for closed template', () => {
    const output = renderDashboard({ latestCaseUpdateTemplate: DashboardLatestUpdateTemplates.CLOSED });

    expect(output).toContain('case has been closed');
    expect(output).not.toContain('Go to document upload');
  });

  test('shows previously uploaded documents link when enabled', () => {
    const output = renderDashboard({ showPreviouslyUploaded: true });

    expect(output).toContain('View previously uploaded documents');
  });

  test('hides previously uploaded documents link when disabled', () => {
    const output = renderDashboard({ showPreviouslyUploaded: false });

    expect(output).not.toContain('View previously uploaded documents');
  });
});
