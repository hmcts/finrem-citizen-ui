import { State } from '../../app/case/definition';
import { isDocumentUploadEnabled } from './document-upload-enabled';

export const DashboardLatestUpdateTemplates = {
  CLOSED: 'closed',
  GENERAL_UPLOAD_AVAILABLE: 'general-upload-available',
  GENERAL_UPLOAD_DISABLED: 'general-upload-disabled',
  REPRESENTED: 'represented',
} as const;

export type DashboardLatestCaseUpdateTemplate =
  (typeof DashboardLatestUpdateTemplates)[keyof typeof DashboardLatestUpdateTemplates];

/**
 * Selects which dashboard "latest update" template partial to render.
 *
 * @remarks
 * Priority order is:
 * 1. Represented users always see `represented`.
 * 2. Unrepresented users in `State.CLOSE` see `closed`.
 * 3. Other users see 'general-upload-available' if document upload is enabled,
 *    otherwise they see 'general-upload-disabled' template.
 *
 * @param isRepresented - Whether the current user is represented by a solicitor.
 * @param caseState - Current CCD case state from session case data.
 * @returns The dashboard latest update template partial name.
 */
export function getDashboardLatestCaseUpdateTemplate(isRepresented: boolean, caseState?: string): DashboardLatestCaseUpdateTemplate {
  if (isRepresented) {
    return DashboardLatestUpdateTemplates.REPRESENTED;
  }

  if (caseState === State.CLOSE) {
    return DashboardLatestUpdateTemplates.CLOSED;
  }

  return generalUploadTemplate();
}

function generalUploadTemplate(): DashboardLatestCaseUpdateTemplate {
  return isDocumentUploadEnabled()
    ? DashboardLatestUpdateTemplates.GENERAL_UPLOAD_AVAILABLE
    : DashboardLatestUpdateTemplates.GENERAL_UPLOAD_DISABLED;
}
