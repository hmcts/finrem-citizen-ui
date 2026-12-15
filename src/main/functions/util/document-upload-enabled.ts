import config from 'config';

const DOCUMENT_UPLOAD_ENABLED_KEY = 'documentUpload.enabled';

export function isDocumentUploadEnabled(): boolean {
  if (!config.has(DOCUMENT_UPLOAD_ENABLED_KEY)) {
    return true;
  }

  return config.get<boolean>(DOCUMENT_UPLOAD_ENABLED_KEY);
}
