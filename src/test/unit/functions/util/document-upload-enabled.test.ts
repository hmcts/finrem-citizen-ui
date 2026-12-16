import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import config from 'config';

import { isDocumentUploadEnabled } from '../../../../main/functions/util/document-upload-enabled';

describe('isDocumentUploadEnabled', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
  });

  it('returns true when config key is missing', () => {
    jest.spyOn(config, 'has').mockReturnValue(false);

    expect(isDocumentUploadEnabled()).toBe(true);
  });

  it('returns configured value when config key exists', () => {
    jest.spyOn(config, 'has').mockReturnValue(true);
    jest.spyOn(config, 'get').mockReturnValue(false);

    expect(isDocumentUploadEnabled()).toBe(false);
  });
});
