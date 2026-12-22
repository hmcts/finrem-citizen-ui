import config from 'config';
import type { Application, NextFunction, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { LoggerInstance } from 'winston';

import { CaseRole, CitizenUploadDocument, ListValue } from '../../app/case/definition';
import { AppRequest } from '../../app/controller/AppRequest';
import { DocumentManagerController } from '../../app/document/DocumentManagerController';
import type {
  PreviouslyUploadedDocument,
  PreviouslyUploadedDocumentsCaseData,
} from '../../app/document/PreviouslyUploadedDocumentClient';
import { RouteNames } from '../../constants';
import { FileUploadInputFieldNames } from '../../constants/file-upload';
import { resolveContactEmail } from '../../functions/util/contactEmail';
import { formatUploadDate } from '../../functions/util/dateUtils';
import { extractDocumentIdFromUrl, getCaseDocumentsByRole } from '../../functions/util/documentAccess';
import { generateRenamedFilename, getCombinedPDFFormat, getDocumentRenameFormat, getSelectedDocumentTypesForDisplay, shouldAutoRename, shouldCombineIntoPDF, toDocumentTypeKey } from '../../functions/util/documentUtil';
import { oidcMiddleware } from '../../middleware';
import { GENERAL_UPLOAD_BASE_URL, UploadStepId, uploadSteps } from '../../steps/general-upload-sequence';

const previouslyUploadedDocumentsRoute = RouteNames.previouslyUploadedDocuments;
const documentIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function getUploadedFilesByType(req: Request): Record<string, { id: string; filename: string; url: string; displayFilename: string }[]> {
  const uploadedDocuments = req.session.documents?.documentDetails || [];
  const uploadedFilesByType: Record<string, { id: string; filename: string; url: string; displayFilename: string }[]> = {};

  uploadedDocuments.forEach(doc => {
    // DocumentType is stored as enum value (e.g., "Chronology")
    // Convert to kebab-case to match template expectations (e.g., "chronology")
    const enumValue = doc.value?.DocumentType || '';
    const kebabCase = enumValue
      .toLowerCase()
      .replace(/\s+/g, '-')
      .replace(/\//g, '-')  // Replace slashes with hyphens
      .replace(/[():,]/g, '')  // Remove parentheses, colons, and commas
      .replace(/-+/g, '-');  // Collapse multiple hyphens into one

    const filename = doc.value?.DocumentFileName || '';

    // Extract document ID from URL and construct download route
    const documentUrl = doc.value?.DocumentLink?.document_url || '';
    const extractedDocumentId = extractDocumentIdFromUrl(documentUrl) || '';
    const downloadUrl = extractedDocumentId ? `/documents/${extractedDocumentId}/download` : '';

    if (!uploadedFilesByType[kebabCase]) {
      uploadedFilesByType[kebabCase] = [];
    }
    uploadedFilesByType[kebabCase].push({
      id: doc.id || '',
      filename,
      url: downloadUrl,
      displayFilename: filename,
    });
  });

  return uploadedFilesByType;
}

function getUploadedFilesByCombinedFormat(req: Request): Record<string, { id: string; filename: string; url: string; displayFilename: string; originalDocumentType: string }[]> {
  const uploadedDocuments = req.session.documents?.documentDetails || [];
  const uploadedFilesByCombinedFormat: Record<string, { id: string; filename: string; url: string; displayFilename: string; originalDocumentType: string }[]> = {};

  uploadedDocuments.forEach(doc => {
    // DocumentType is stored as enum value (e.g., "Chronology")
    // Convert to kebab-case to match template expectations (e.g., "chronology")
    const enumValue = doc.value?.DocumentType || '';
    const kebabCase = enumValue
      .toLowerCase()
      .replace(/\s+/g, '-')
      .replace(/\//g, '-')  // Replace slashes with hyphens
      .replace(/[():,]/g, '')  // Remove parentheses, colons, and commas
      .replace(/-+/g, '-');  // Collapse multiple hyphens into one

    const filename = doc.value?.DocumentFileName || '';

    // Extract document ID from URL and construct download route
    const documentUrl = doc.value?.DocumentLink?.document_url || '';
    const extractedDocumentId = extractDocumentIdFromUrl(documentUrl) || '';
    const downloadUrl = extractedDocumentId ? `/documents/${extractedDocumentId}/download` : '';

    // Group by combined PDF format if applicable, otherwise by original document type
    const groupKey = shouldCombineIntoPDF(kebabCase)
      ? getCombinedPDFFormat(kebabCase)
      : kebabCase;

    if (!uploadedFilesByCombinedFormat[groupKey]) {
      uploadedFilesByCombinedFormat[groupKey] = [];
    }
    uploadedFilesByCombinedFormat[groupKey].push({
      id: doc.id || '',
      filename,
      url: downloadUrl,
      displayFilename: filename,
      originalDocumentType: kebabCase,
    });
  });

  return uploadedFilesByCombinedFormat;
}

// This has bug,  see workaround implemented in DFR-5760.
// When combined files are enabled, the groupKey in the result must reflect the categorisation group.
// At the moment, on 'Check your uploaded documents' the first file in the group is chosen, and the label for that used.
function getCategorisedDocumentGroupsForCheckPage(req: Request): { groupKey: string; label: string; files: { id: string; filename: string; url: string; displayFilename: string }[]; willCombine: boolean }[] {
  const filesByCombinedFormat = getUploadedFilesByCombinedFormat(req);
  const selectedDocumentTypes = getSelectedDocumentTypesForDisplay(req);

  const labelMap = new Map<string, string>();
  selectedDocumentTypes.forEach(docType => {
    labelMap.set(docType.value, docType.label);
  });

  const groups: { groupKey: string; label: string; files: { id: string; filename: string; url: string; displayFilename: string }[]; willCombine: boolean }[] = [];

  // Process each group
  Object.entries(filesByCombinedFormat).forEach(([groupKey, files]) => {
    // Check if this is a combined format or original document type
    const isCombinedFormat = files.length > 0 && shouldCombineIntoPDF(files[0].originalDocumentType);

    let label: string;
    if (isCombinedFormat) {
      // For combined formats, use the label from the first document type in the group
      label = labelMap.get(files[0].originalDocumentType) || groupKey;
    } else {
      // For non-combined, use the original document type label
      label = labelMap.get(groupKey) || groupKey;
    }

    groups.push({
      groupKey,
      label,
      files: files.map(f => ({
        id: f.id,
        filename: f.filename,
        url: f.url,
        displayFilename: f.displayFilename,
      })),
      willCombine: isCombinedFormat,
    });
  });

  return groups;
}

/**
 * Builds document groups for display on the check page.
 *
 * Groups are the selected document type labels, falling back to the document group name when no
 * label is available. Preserves file details and sets willCombine to false, as combined files not supported yet.
 * Workround for DFR-5760.  
 *
 * @param req - Express request containing uploaded files and selected document types.
 * @returns Document groups with their keys, labels, file details, and combination flags.
 */
function getDocumentLabelsForCheckPage(req: Request): { groupKey: string; label: string; files: { id: string; filename: string; url: string; displayFilename: string }[]; willCombine: boolean }[] {
  const filesByCombinedFormat = getUploadedFilesByType(req);
  const selectedDocumentTypes = getSelectedDocumentTypesForDisplay(req);

  const labelMap = new Map<string, string>();
  selectedDocumentTypes.forEach(docType => {
    labelMap.set(docType.value, docType.label);
  });

  const groups: { groupKey: string; label: string; files: { id: string; filename: string; url: string; displayFilename: string }[]; willCombine: boolean }[] = [];

  // Process each group
  Object.entries(filesByCombinedFormat).forEach(([groupKey, files]) => {
    // Check if this is a combined format or original document type
    let label: string;
    // For non-combined, use the original document type label
    label = labelMap.get(groupKey) || groupKey;

    groups.push({
      groupKey,
      label,
      files: files.map(f => ({
        id: f.id,
        filename: f.filename,
        url: f.url,
        displayFilename: f.displayFilename,
      })),
      willCombine: false,
    });
  });

  return groups;
}

export default function setupGeneralUploadRoute(app: Application): void {
  // POST /upload/document-type-selection/add - Add a document type to selection
  app.post(`${RouteNames.uploadJourney}/document-type-selection/add`, oidcMiddleware, (req: Request, res: Response) => {
    if (!req.session.DocumentSelection) {
      req.session.DocumentSelection = {};
    }

    const documentDetails = req.session.DocumentSelection.documentDetails || [];

    const newDocument: ListValue<Partial<CitizenUploadDocument>> = {
      id: uuidv4(),
      value: {
        DocumentType: req.body.value,
      },
    };

    documentDetails.push(newDocument);
    req.session.DocumentSelection.documentDetails = documentDetails;

    // Map to display format for frontend
    const displayDocs = getSelectedDocumentTypesForDisplay(req);

    res.json({ success: true, documents: displayDocs });
  });

  // DELETE /upload/document-type-selection/remove/:index - Remove a document type from selection
  app.delete(`${RouteNames.uploadJourney}/document-type-selection/remove/:index`, oidcMiddleware, async (req: Request, res: Response, next) => {
    try {
      const documentDetails = req.session.DocumentSelection?.documentDetails || [];
      const indexParam = Array.isArray(req.params.index) ? req.params.index[0] : req.params.index;
      const index = parseInt(indexParam, 10);

      if (index >= 0 && index < documentDetails.length) {
        // Capture the document type being removed
        const removedDocType = documentDetails[index]?.value?.DocumentType;

        // Clean up uploaded files for this document type in CDAM and session
        if (removedDocType && req.session.documents?.documentDetails) {
          // Normalize both document types to kebab-case for comparison
          // removedDocType is already kebab-case from DocumentSelection
          // but uploaded DocumentType is an enum value, so normalize it
          const removedDocTypeKey = toDocumentTypeKey(removedDocType);
          const documentsToRemove = req.session.documents.documentDetails.filter(doc => {
            const uploadedDocTypeKey = doc.value?.DocumentType
              ? toDocumentTypeKey(doc.value.DocumentType)
              : '';
            return uploadedDocTypeKey === removedDocTypeKey;
          });

          if (documentsToRemove.length) {
            const logger: LoggerInstance = console as unknown as LoggerInstance;
            const documentManagerController = new DocumentManagerController(logger);
            await documentManagerController.deleteDocuments(req as unknown as AppRequest, documentsToRemove);
          }

          req.session.documents.documentDetails =
            req.session.documents.documentDetails.filter(doc => {
              const uploadedDocTypeKey = doc.value?.DocumentType
                ? toDocumentTypeKey(doc.value.DocumentType)
                : '';
              return uploadedDocTypeKey !== removedDocTypeKey;
            });
        }

        // Remove from DocumentSelection
        documentDetails.splice(index, 1);

        if (req.session.DocumentSelection) {
          req.session.DocumentSelection.documentDetails = documentDetails;
        }

        // Clear upload errors for this document type
        if (removedDocType && req.session.uploadErrors) {
          delete req.session.uploadErrors[removedDocType];
        }
      }

      req.session.save((err) => {
        if (err) {
          return res.status(500).json({ success: false, error: 'Failed to save session' });
        }

        // Map to display format for frontend
        const displayDocs = getSelectedDocumentTypesForDisplay(req);
        res.json({ success: true, documents: displayDocs });
      });
    } catch (error) {
      next(error);
    }
  });

  app.get(
    previouslyUploadedDocumentsRoute,
    oidcMiddleware,
    async (req: Request, res: Response, next) => {
      const logger: LoggerInstance = console as unknown as LoggerInstance;
      const documentManagerController = new DocumentManagerController(logger);

      try {
        if (!req.session.caseNumber) {
          throw new Error('No case number in session');
        }

        const caseRole = req.session.user?.caseRole;
        if (!caseRole) {
          throw new Error('No case role in session');
        }

        const response =
          await documentManagerController.previouslyUploadedDocuments(
            req as unknown as AppRequest,
            res,
            req.session.caseNumber
          );

        const caseData = response?.case_details?.case_data;
        const documents = getPreviouslyUploadedDocumentsByRole(caseRole, caseData);

        // descending (newest first), null uploads are treated as the oldest
        const sortedDocuments = [...documents].sort((a, b) => {
          const aTime = a.value?.DocumentLink?.upload_timestamp
            ? Date.parse(a.value.DocumentLink.upload_timestamp)
            : Number.NEGATIVE_INFINITY;
          const bTime = b.value?.DocumentLink?.upload_timestamp
            ? Date.parse(b.value.DocumentLink.upload_timestamp)
            : Number.NEGATIVE_INFINITY;

          return bTime - aTime; 
        });

        const documentRows = sortedDocuments.map(document => {
          const value = document.value;
          const documentLink = value?.DocumentLink;
          const documentId = getDocumentIdFromUrl(documentLink?.document_url);
          const fileName = value?.DocumentFileName ?? documentLink?.document_filename ?? '';
          const documentNameCell = createdocumentNameCell(documentId, fileName);

          return [
            {
              text: documentLink?.upload_timestamp
                ? formatUploadDate(documentLink.upload_timestamp)
                : '',
            },
            {
              text: value?.DocumentType ?? '',
            },
            documentNameCell,
          ];
        });

        res.render('generalUpload/previously-uploaded-documents', {
          documentRows,
        });
      } catch (error) {
        next(error);
      }
    }
  );

  app.get(`${GENERAL_UPLOAD_BASE_URL}/:stepId`, oidcMiddleware, (req: Request, res: Response) => {
    const step = uploadSteps[req.params.stepId as UploadStepId];
    if (!step) {
      return res.status(404).send('Step not found');
    }

    // Clear referrer when visiting check-upload to prevent infinite loop with browser back button
    if (req.params.stepId === 'check-upload' && req.session.DocumentSelection?.documentTypeSelectionReferrer) {
      delete req.session.DocumentSelection.documentTypeSelectionReferrer;
    }

    const previousStep = step.previous ? step.previous(req) : null;

    // Map DocumentSelection to display format
    const selectedDocumentTypes = getSelectedDocumentTypesForDisplay(req);

    // Get FDR value from session
    const fdrHearing = req.session.DocumentSelection?.isFinancialDisputeResolution;

    // Get uploaded documents
    const uploadedFilesByType = getUploadedFilesByType(req);
    const documentGroups = req.params.stepId === 'check-upload'
      ? getDocumentGroupsForCheckPage(req)
      : undefined;

    const uploadErrors = req.session.uploadErrors || {};
    delete req.session.uploadErrors;


    const contactEmail = resolveContactEmail(req);

    res.render(step.template, {
      data: { selectedDocumentTypes, uploadedFiles: uploadedFilesByType, documentGroups },
      errors: uploadErrors,
      values: { selectedDocumentTypes, fdrHearing },
      previousStep,
      caseUserName: req.session.caseUserName,
      contactEmail,
      FileUploadInputFieldNames,
      shouldAutoRename,
      getDocumentRenameFormat,
      shouldCombineIntoPDF,
      generateRenamedFilename,
      getCombinedPDFFormat,
    });
  });

  // POST /upload/:stepId - Handle form submission for any upload journey step
  app.post(`${GENERAL_UPLOAD_BASE_URL}/:stepId`, oidcMiddleware, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const step = uploadSteps[req.params.stepId as UploadStepId];
      if (!step) {
        return res.status(404).send('Step not found');
      }

      const errors = step.validate ? step.validate(req.body, req) : {};
      if (Object.keys(errors).length > 0) {
        const previousStep = step.previous ? step.previous(req) : null;

        // Map DocumentSelection to display format
        const selectedDocumentTypes = getSelectedDocumentTypesForDisplay(req);

        const fdrHearing = req.body.fdrHearing
          ? req.body.fdrHearing === 'true'
          : undefined;

        // Get uploaded documents grouped by document type
        const uploadedFilesByType = getUploadedFilesByType(req);
        const documentGroups = req.params.stepId === 'check-upload'
          ? getDocumentGroupsForCheckPage(req)
          : undefined;

        return res.render(step.template, {
          data: { selectedDocumentTypes, uploadedFiles: uploadedFilesByType, documentGroups },
          errors,
          values: { selectedDocumentTypes, fdrHearing, uploadMore: req.body.uploadMore, understand: req.body.understand },
          previousStep,
          caseUserName: req.session.caseUserName,
          FileUploadInputFieldNames,
          shouldAutoRename,
          getDocumentRenameFormat,
          generateRenamedFilename,
          shouldCombineIntoPDF,
          getCombinedPDFFormat,
        });
      }

      // Save FDR hearing answer to DocumentSelection
      if (req.body.fdrHearing) {
        if (!req.session.DocumentSelection) {
          req.session.DocumentSelection = {};
        }
        req.session.DocumentSelection.isFinancialDisputeResolution = req.body.fdrHearing === 'true';
      }

      // Set referrer when navigating from check-upload to document-type-selection
      if (req.params.stepId === 'check-upload' && req.body.uploadMore === 'yes') {
        if (!req.session.DocumentSelection) {
          req.session.DocumentSelection = {};
        }
        req.session.DocumentSelection.documentTypeSelectionReferrer = 'check-upload';
      }

      // Clear referrer when leaving document-type-selection
      if (req.params.stepId === 'document-type-selection') {
        if (req.session.DocumentSelection) {
          delete req.session.DocumentSelection.documentTypeSelectionReferrer;
        }
      }

      // Handle send-to-other-party submission - send documents to CCD
      if (req.params.stepId === 'send-to-other-party') {
        if (!req.session.documents?.documentDetails?.length) {
          delete req.session.DocumentSelection;
          await saveAndRedirectToConfirmationPage(req, res);
          return;
        }

        // Transfer FDR flag from DocumentSelection to documents
        if (req.session.DocumentSelection?.isFinancialDisputeResolution !== undefined) {
          if (!req.session.documents) {
            req.session.documents = {};
          }
          req.session.documents.isFinancialDisputeResolution = req.session.DocumentSelection.isFinancialDisputeResolution;
        }

        if (req.session.caseData?.consentOrderFRCEmail) {
          req.session.preservedContactEmail = req.session.caseData.consentOrderFRCEmail;
        }

        // Submit documents to CCD
        const logger: LoggerInstance = console as unknown as LoggerInstance;
        const documentManagerController = new DocumentManagerController(logger);

        await documentManagerController.LinkDocumentsToCase(req as unknown as AppRequest);

        // Delete DocumentSelection after successful submission
        delete req.session.DocumentSelection;

        // Save session and redirect to confirmation page
        await saveAndRedirectToConfirmationPage(req, res);
        return;
      }

      const nextStep = step.next ? step.next(req.body) : null;
      const redirectUrl = nextStep
        ? `${RouteNames.uploadJourney}/${nextStep}`
        : `${RouteNames.uploadJourney}/${req.params.stepId}`;

      req.session.save((err) => {
        if (err) {
          return next(err);
        }
        res.redirect(redirectUrl);
      });
    } catch (error) {
      return next(error);
    }
  });

  // GET /upload - Redirect to first step of upload journey
  app.get(RouteNames.uploadJourney, oidcMiddleware, (req: Request, res: Response) => {
    res.redirect(`${RouteNames.uploadJourney}/before-you-start`);
  });

}

async function saveAndRedirectToConfirmationPage(req: Request, res: Response): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    req.session.save(err => {
      if (err) {
        return reject(err);
      }
      res.redirect(`${RouteNames.uploadJourney}/confirmation`);
      resolve();
    });
  });
}

function getPreviouslyUploadedDocumentsByRole(
  caseRole: CaseRole,
  caseData?: PreviouslyUploadedDocumentsCaseData
): PreviouslyUploadedDocument[] {
  return getCaseDocumentsByRole<PreviouslyUploadedDocument>(caseRole, caseData);
}

function getDocumentIdFromUrl(documentUrl?: string): string | undefined {
  const documentId = extractDocumentIdFromUrl(documentUrl);

  return documentId && documentIdPattern.test(documentId)
    ? documentId
    : undefined;
}

function getDocumentDownloadRoute(documentId: string): string {
  return RouteNames.documentDownload.replace(':documentId', encodeURIComponent(documentId));
}

function createdocumentNameCell(documentId: string | undefined, fileName: string): { html: string } | { text: string } {
  if (documentId && fileName) {
    return {
      html: `<a class="govuk-link" href="${getDocumentDownloadRoute(documentId)}">${escapeHtml(fileName)}</a>`,
    };
  }

  return {
    text: fileName,
  };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Gets document groups for display on the check page.  Outcome largely influenced by isCombiningEnabled.
 *
 * Returns group categories when document combining is enabled, like "supporting financial documents".
 * otherwise, returns groups that relate to the document type, like "P60".
 *
 * @param req - Express request containing uploaded files and selected document types.
 * @returns Document groups with their keys, labels, file details, and combination flags.
 */
function getDocumentGroupsForCheckPage(req: Request): {
  groupKey: string;
  label: string;
  files: {
    id: string;
    filename: string;
    url: string;
    displayFilename: string;
  }[];
  willCombine: boolean;
}[] {
  const isCombiningEnabled = config.get<boolean>('documentUpload.combiningEnabled');

  return isCombiningEnabled
    ? getCategorisedDocumentGroupsForCheckPage(req)
    : getDocumentLabelsForCheckPage(req);
}
