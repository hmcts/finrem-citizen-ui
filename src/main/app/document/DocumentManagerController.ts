import { Response } from 'express';
import { v4 as generateUuid } from 'uuid';
import { LoggerInstance } from 'winston';

import { extractDocumentIdFromUrl, getCaseDocumentsByRole } from '../../functions/util/documentAccess';
import { loadCaseAndReloadSession } from '../../functions/util/homePageUtil';
import { getSystemUser } from '../auth/user';
import { getCaseApi } from '../case/case-api';
import { CITIZEN_APPLICANT_DOCUMENT, CITIZEN_RESPONDENT_DOCUMENT, EVENT_TYPE } from '../case/case-type';
import {
  CaseRole, CitizenUploadDocument, CitizenUploadDocumentType,
  ListValue,
  YesOrNo
} from '../case/definition';
import type { AppRequest, UserDetails } from '../controller/AppRequest';
import {
  CaseDocumentManagementClient,
  Classification
} from './CaseDocumentManagementClient';
import {
  PreviouslyUploadedDocumentClient,
  PreviouslyUploadedDocumentsResponse
} from './PreviouslyUploadedDocumentClient';

export class DocumentManagerController {
  constructor(private readonly logger: LoggerInstance) {
  }

  public async uploadDocumentToEvidenceStore(
    req: AppRequest,
    documentType: CitizenUploadDocumentType
  ): Promise<void> {
    this.logger.info('Uploading document via CDAM');

    if (!req.file || req.headers.accept?.includes('application/json')) {
      throw new Error('No files were uploaded');
    }

    const user = req.session.user;
    if (!user) {
      throw new Error('No user in session');
    }

    const uploadedFile = req.file as Express.Multer.File;
    const uploadedFiles = [uploadedFile];
    const originalFilenames = [uploadedFile.originalname];

    const existingFilenames = (req.session.documents?.documentDetails ?? [])
      .map(document => document.value?.DocumentFileName)
      .filter((filename): filename is string => Boolean(filename));

    const filesCreated = await this.getApiClient(user).create({
      files: uploadedFiles,
      classification: Classification.Public,
      documentType,
      caseUserName: req.session.caseUserName,
      existingFilenames,
    });

    const newUploads: ListValue<Partial<CitizenUploadDocument> | null>[] =
      filesCreated.map((file, index) => ({
        id: generateUuid(),
        value: {
          // Note: file.originalDocumentName from CDAM actually contains the renamed filename
          DocumentFileName: file.originalDocumentName,
          OriginalFileName: originalFilenames[index],
          DocumentType: documentType,
          generalDocumentUploadDateTime: new Date().toISOString(),
          DocumentLink: {
            document_url: file._links.self.href,
            document_filename: file.originalDocumentName,
            document_binary_url: file._links.binary.href,
          },
        },
      }));

    req.session.documents ??= {
      documentDetails: [],
      isFinancialDisputeResolution: false,
    };

    req.session.documents.documentDetails = [
      ...(req.session.documents.documentDetails ?? []),
      ...newUploads,
    ];

    this.logger.info('Documents stored in session', {
      count: req.session.documents.documentDetails.length,
      ids: req.session.documents.documentDetails.map(
        doc => extractDocumentIdFromUrl(doc.value?.DocumentLink?.document_url)
      )
    });
  }

  public async LinkDocumentsToCase(req: AppRequest): Promise<void> {
    const user = req.session.user;
    if (!user) {
      throw new Error('No user in session');
    }
    const caseRole = user.caseRole;

    if (!req.session.caseNumber) {
      throw new Error('No caseNumber in session');
    }

    const documents = req.session.documents?.documentDetails ?? [];
    const isFDR = req.session.documents?.isFinancialDisputeResolution ?? false;

    if (!documents.length) {
      throw new Error('No documents in session to send');
    }

    const documentsKey =
      caseRole === CaseRole.APPLICANT
        ? CITIZEN_APPLICANT_DOCUMENT
        : CITIZEN_RESPONDENT_DOCUMENT;

    const updatedDocuments = documents.map(doc => ({
      ...doc,
      value: {
        ...doc.value,
        isFDR: isFDR ? YesOrNo.YES : YesOrNo.NO,
      },
    }));

    const systemUser = req.session.user as UserDetails;
    const caseworkerUserApi = getCaseApi(systemUser, this.logger);

    await caseworkerUserApi.triggerEvent(
      req.session.caseNumber,
      {
        [documentsKey]: updatedDocuments,
      },
      caseRole === CaseRole.APPLICANT
        ? EVENT_TYPE.APPLICANT_UPLOAD_DOCUMENT
        : EVENT_TYPE.RESPONDENT_UPLOAD_DOCUMENT
    );

    delete req.session.documents;

    // refresh caseData session with uploaded documents
    req.session.caseData = await loadCaseAndReloadSession(req, req.session.caseNumber, this.logger);

    this.logger.info('Document collection sent to CCD', {
      documentCount: updatedDocuments.length,
      isFDR,
    });
  }

  public async downloadDocument(
    req: AppRequest,
    res: Response,
    documentId: string,
    caseId: string
  ): Promise<void> {
    const user = req.session.user;

    if (!user) {
      throw new Error('No user in session');
    }

    if (!req.session.caseNumber || req.session.caseNumber !== caseId) {
      res.status(403).send('Forbidden');
      return;
    }

    if (!this.userCanAccessDocument(req, documentId)) {
      this.logger.warn('Document download forbidden: document not accessible for user', {
        caseId,
        documentId
      });
      res.status(403).send('Forbidden');
      return;
    }

    const systemUser = await getSystemUser();
    await this.getApiClient(systemUser).getDocument(res, documentId);
  }

  public async previouslyUploadedDocuments(
    req: AppRequest,
    res: Response,
    caseId: string
  ): Promise<PreviouslyUploadedDocumentsResponse> {
    const user = req.session.user;

    if (!user) {
      throw new Error('No user in session');
    }

    if (!req.session.caseNumber || req.session.caseNumber !== caseId) {
      res.status(403).send('Forbidden');
      throw new Error('Forbidden');
    }

    const caseRole = req.session.user?.caseRole;
    this.logger.info('is Applicant or respondent', caseRole);

    const documentCollection = this.getDocumentCollection(user.caseRole as string);

    const systemUser = await getSystemUser();
    const previouslyUploadedDocumentClient = new PreviouslyUploadedDocumentClient(systemUser);

    return previouslyUploadedDocumentClient.getPreviouslyUploadedDocuments(caseId, documentCollection);
  }

  public async deleteDocuments(
    req: AppRequest,
    documents: ListValue<Partial<CitizenUploadDocument> | null>[]
  ): Promise<void> {
    const documentIds = documents
      .map(doc => extractDocumentIdFromUrl(doc?.value?.DocumentLink?.document_url))
      .filter((id): id is string => Boolean(id));

    if (!documentIds.length) {
      return;
    }

    const user = req.session.user;
    if (!user) {
      throw new Error('No user in session');
    }

    const client = this.getApiClient(user);
    await Promise.all(documentIds.map(documentId => {
      this.logger.info('Deleting document via CDAM: ', { documentId });
      return client.deleteDocument(documentId);
    }));
  }

  private userCanAccessDocument(req: AppRequest, documentId: string): boolean {
    return this.sessionContainsDocumentId(req, documentId)
      || this.caseDataContainsDocumentIdForRole(req, documentId);
  }

  private sessionContainsDocumentId(req: AppRequest, documentId: string): boolean {
    const sessionDocuments = req.session.documents?.documentDetails ?? [];

    return sessionDocuments.some(document => {
      const documentUrl = document?.value?.DocumentLink?.document_url;
      return extractDocumentIdFromUrl(documentUrl) === documentId;
    });
  }

  private caseDataContainsDocumentIdForRole(req: AppRequest, documentId: string): boolean {
    const caseRole = req.session.user?.caseRole;
    const caseData = req.session.caseData;

    if (!caseRole || !caseData) {
      return false;
    }

    const documents = getCaseDocumentsByRole(caseRole, caseData);

    return (documents ?? []).some(document => {
      const documentUrl = document?.value?.DocumentLink?.document_url;
      return extractDocumentIdFromUrl(documentUrl) === documentId;
    });
  }

  private getApiClient(user: UserDetails): CaseDocumentManagementClient {
    return new CaseDocumentManagementClient(user);
  }

  private getDocumentCollection(caseRole: string) {
    if (caseRole === CaseRole.APPLICANT) {
      return EVENT_TYPE.APPLICANT_UPLOAD_DOCUMENT;
    } else if (caseRole === CaseRole.RESPONDENT) {
      return EVENT_TYPE.RESPONDENT_UPLOAD_DOCUMENT;
    }

    throw new Error(`Unsupported case role: ${caseRole}`);
  }
}
