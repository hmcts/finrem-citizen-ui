import { describe, expect, it, jest } from '@jest/globals';

import { State } from '../../../main/app/case/definition';
import {
  DashboardLatestUpdateTemplates,
  getDashboardLatestCaseUpdateTemplate,
} from '../../../main/functions/util/dashboard-template-selector';
import * as documentUploadEnabled from '../../../main/functions/util/document-upload-enabled';

describe('getDashboardLatestCaseUpdateTemplate', () => {
  it('returns represented template when user is represented', () => {
    expect(getDashboardLatestCaseUpdateTemplate(true, State.CLOSE)).toBe(
      DashboardLatestUpdateTemplates.REPRESENTED
    );
  });

  it('returns closed template when case state is close and user is not represented', () => {
    expect(getDashboardLatestCaseUpdateTemplate(false, State.CLOSE)).toBe(
      DashboardLatestUpdateTemplates.CLOSED
    );
  });

  it('returns general upload available template for non-closed states when user is not represented', () => {
    expect(getDashboardLatestCaseUpdateTemplate(false, State.ORDER_MADE)).toBe(
      DashboardLatestUpdateTemplates.GENERAL_UPLOAD_AVAILABLE
    );
  });

  it('returns general upload disabled template when document upload is disabled', () => {
    const uploadEnabledSpy = jest
      .spyOn(documentUploadEnabled, 'isDocumentUploadEnabled')
      .mockReturnValue(false);

    try {
      expect(getDashboardLatestCaseUpdateTemplate(false, State.ORDER_MADE)).toBe(
        DashboardLatestUpdateTemplates.GENERAL_UPLOAD_DISABLED
      );
    } finally {
      uploadEnabledSpy.mockRestore();
    }
  });
});
