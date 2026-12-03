import { describe, expect, it } from '@jest/globals';

import { SupportedLanguages } from '../../../main/modules/i18n';
import { generateDashboardContent } from '../../../main/views/dashboard/content';

describe('generateDashboardContent', () => {
  it('returns English content for en', () => {
    const content = generateDashboardContent(SupportedLanguages.En);

    expect(content.latestUpdate.generalUploadAvailable.cta).toBe('Go to document upload');
    expect(content.latestUpdate.generalUploadDisabled.heading).toBe(
      'You cannot upload documents online at the moment'
    );
  });

  it('returns Welsh content for cy', () => {
    const content = generateDashboardContent(SupportedLanguages.Cy);

    expect(content.latestUpdate.represented.helpHeading).toBe('If you need help');
    expect(content.latestUpdate.generalUploadDisabled.heading).toBe(
      'Ni allwch uwchlwytho dogfennau ar-lein ar hyn o bryd'
    );
  });
});
