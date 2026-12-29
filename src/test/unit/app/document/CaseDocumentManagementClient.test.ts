import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import axios, { AxiosInstance } from 'axios';
import { Response } from 'express';
import FormData from 'form-data';
import { Readable } from 'stream';

import { UserDetails } from '../../../../main/app/controller/AppRequest';
import {
  CaseDocumentManagementClient,
  Classification,
} from '../../../../main/app/document/CaseDocumentManagementClient';

jest.mock('axios');
jest.mock('config', () => ({
  get: jest.fn().mockImplementation((key: string) => {
    if (key === 'documentUpload.timeoutMs') {
      return 120000;
    }

    return 'http://cdam';
  }),
}));
jest.mock('../../../../main/app/auth/service/get-service-auth-token', () => ({
  getServiceAuthToken: jest.fn().mockReturnValue('service-token'),
}));

describe('CaseDocumentManagementClient', () => {
  let mockAxios: jest.Mocked<
    Pick<AxiosInstance, 'post' | 'delete' | 'get'>
  >;
  let client: CaseDocumentManagementClient;

  const userDetails: UserDetails = {
    accessToken: 'access-token',
    idToken: '',
    refreshToken: undefined,
    sub: '',
    email: 'test@test.com',
    givenName: 'Test',
    familyName: 'User',
    id: 'user-id',
    roles: ['citizen'],
  };

  beforeEach(() => {
    mockAxios = {
      post: jest.fn(),
      delete: jest.fn(),
      get: jest.fn(),
    };

    (axios.create as jest.Mock).mockReturnValue(mockAxios);

    client = new CaseDocumentManagementClient(userDetails);
  });

  test('configures axios timeout for CDAM client', () => {
    expect(axios.create).toHaveBeenCalledWith(expect.objectContaining({
      baseURL: 'http://cdam',
      timeout: 120000,
    }));
  });

  test('posts documents and returns created documents', async () => {
    mockAxios.post.mockResolvedValue({
      data: {
        documents: [
          {
            originalDocumentName: 'file.pdf',
            size: 100,
            mimeType: 'application/pdf',
            createdOn: '2024-01-01',
            modifiedOn: '2024-01-01',
            classification: Classification.Public,
            _links: {
              self: { href: '/documents/1' },
              binary: { href: '/documents/1/binary' },
              thumbnail: { href: '/documents/1/thumb' },
            },
          },
        ],
      },
    });

    const files: Express.Multer.File[] = [
      {
        fieldname: 'files',
        originalname: 'file.pdf',
        encoding: '7bit',
        mimetype: 'application/pdf',
        size: 100,
        buffer: Buffer.from('file'),
        stream: Readable.from([]),
        destination: '',
        filename: '',
        path: '',
      },
    ];

    const result = await client.create({
      files,
      classification: Classification.Public,
    });

    expect(mockAxios.post).toHaveBeenCalledWith(
      expect.any(String),
      expect.any(FormData),
      expect.objectContaining({
        headers: expect.objectContaining({
          'Content-Length': expect.any(Number),
        }),
        maxContentLength: Infinity,
        maxBodyLength: Infinity,
      })
    );

    expect(result).toHaveLength(1);
    expect(result[0].originalDocumentName).toBe('file.pdf');
  });

  test('sets content length for disk-backed uploaded files', async () => {
    mockAxios.post.mockResolvedValue({
      data: {
        documents: [],
      },
    });

    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'finrem-cdam-upload-'));
    const tempFile = path.join(tempDir, 'file.pdf');
    await fs.writeFile(tempFile, Buffer.from('file'));

    const files: Express.Multer.File[] = [
      {
        fieldname: 'files',
        originalname: 'file.pdf',
        encoding: '7bit',
        mimetype: 'application/pdf',
        size: 4,
        buffer: Buffer.from([]),
        stream: Readable.from([]),
        destination: tempDir,
        filename: 'file.pdf',
        path: tempFile,
      },
    ];

    try {
      await client.create({
        files,
        classification: Classification.Public,
      });
    } finally {
      await fs.rm(tempDir, { recursive: true, force: true });
    }

    expect(mockAxios.post).toHaveBeenCalledWith(
      expect.any(String),
      expect.any(FormData),
      expect.objectContaining({
        headers: expect.objectContaining({
          'Content-Length': expect.any(Number),
        }),
      })
    );
  });

  test('rejects when multipart content length cannot be calculated', async () => {
    const getLengthSpy = jest.spyOn(FormData.prototype, 'getLength').mockImplementationOnce(
      (callback: (error: Error | null, length: number) => void): void => {
        callback(new Error('Unable to calculate content length'), 0);
      }
    );

    const files: Express.Multer.File[] = [
      {
        fieldname: 'files',
        originalname: 'file.pdf',
        encoding: '7bit',
        mimetype: 'application/pdf',
        size: 100,
        buffer: Buffer.from('file'),
        stream: Readable.from([]),
        destination: '',
        filename: '',
        path: '',
      },
    ];

    try {
      await expect(client.create({
        files,
        classification: Classification.Public,
      })).rejects.toThrow('Unable to calculate content length');

      expect(mockAxios.post).not.toHaveBeenCalled();
    } finally {
      getLengthSpy.mockRestore();
    }
  });

  test('returns empty array when no documents returned', async () => {
    mockAxios.post.mockResolvedValue({ data: {} });

    const result = await client.create({
      files: [],
      classification: Classification.Private,
    });

    expect(result).toEqual([]);
  });

  test('uploads multiple files', async () => {
    mockAxios.post.mockResolvedValue({
      data: {
        documents: [
          { originalDocumentName: 'file1.pdf', _links: {} },
          { originalDocumentName: 'file2.pdf', _links: {} },
        ],
      },
    });

    const files: Express.Multer.File[] = [
      {
        fieldname: 'files',
        originalname: 'file1.pdf',
        encoding: '7bit',
        mimetype: 'application/pdf',
        size: 1,
        buffer: Buffer.from('a'),
        stream: Readable.from([]),
        destination: '',
        filename: '',
        path: '',
      },
      {
        fieldname: 'files',
        originalname: 'file2.pdf',
        encoding: '7bit',
        mimetype: 'application/pdf',
        size: 1,
        buffer: Buffer.from('b'),
        stream: Readable.from([]),
        destination: '',
        filename: '',
        path: '',
      },
    ];

    const result = await client.create({
      files,
      classification: Classification.Public,
    });

    expect(result).toHaveLength(2);
  });

  test('gets document, sets headers and pipes response', async () => {
    const mockPipe = jest.fn();

    mockAxios.get.mockResolvedValue({
      headers: {
        'content-type': 'application/pdf',
        'content-disposition': 'attachment; filename="file.pdf"',
      },
      data: {
        pipe: mockPipe,
      },
    });

    const res = {
      setHeader: jest.fn(),
    } as unknown as Response;

    await client.getDocument(res, '123');

    expect(mockAxios.get).toHaveBeenCalledWith(
      expect.any(String),
      { responseType: 'stream' }
    );

    expect(res.setHeader).toHaveBeenCalledWith(
      'Content-Type',
      'application/pdf'
    );

    expect(res.setHeader).toHaveBeenCalledWith(
      'Content-Disposition',
      'attachment; filename="file.pdf"'
    );

    expect(mockPipe).toHaveBeenCalledWith(res);
  });

  test('uses default content-type if missing', async () => {
    const mockPipe = jest.fn();

    mockAxios.get.mockResolvedValue({
      headers: {
        'content-type': undefined,
        'content-disposition': 'attachment; filename="file.pdf"',
      },
      data: {
        pipe: mockPipe,
      },
    });

    const res = {
      setHeader: jest.fn(),
    } as unknown as Response;

    await client.getDocument(res, '123');

    expect(res.setHeader).toHaveBeenCalledWith(
      'Content-Type',
      'application/octet-stream'
    );
  });

  test('does not set Content-Disposition if missing', async () => {
    const mockPipe = jest.fn();

    mockAxios.get.mockResolvedValue({
      headers: {
        'content-type': 'application/pdf',
      },
      data: {
        pipe: mockPipe,
      },
    });

    const res = {
      setHeader: jest.fn(),
    } as unknown as Response;

    await client.getDocument(res, '123');

    expect(res.setHeader).toHaveBeenCalledWith(
      'Content-Type',
      'application/pdf'
    );

    expect(res.setHeader).not.toHaveBeenCalledWith(
      'Content-Disposition',
      expect.anything()
    );

    expect(mockPipe).toHaveBeenCalledWith(res);
  });

  describe('file renaming', () => {
    beforeEach(() => {
      jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
      jest.setSystemTime(new Date(2026, 5, 23, 14, 0));
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    const getUploadedFilenames = (): string[] => {
      const formData = mockAxios.post.mock.calls[0][1] as FormData;
      const body = formData.getBuffer().toString('utf8');

      return Array.from(
        body.matchAll(/Content-Disposition: form-data; name="files"; filename="([^"]+)"/g),
        match => match[1]
      );
    };

    test('renames files for auto-rename document types', async () => {
      mockAxios.post.mockResolvedValue({
        data: {
          documents: [
            {
              originalDocumentName: 'JohnSmith-FormFM5-23-06-2026.pdf',
              size: 100,
              mimeType: 'application/pdf',
              createdOn: '2024-01-01',
              modifiedOn: '2024-01-01',
              classification: Classification.Public,
              _links: {
                self: { href: '/documents/1' },
                binary: { href: '/documents/1/binary' },
                thumbnail: { href: '/documents/1/thumb' },
              },
            },
          ],
        },
      });

      const files: Express.Multer.File[] = [
        {
          fieldname: 'files',
          originalname: 'my-document.pdf',
          encoding: '7bit',
          mimetype: 'application/pdf',
          size: 100,
          buffer: Buffer.from('file'),
          stream: Readable.from([]),
          destination: '',
          filename: '',
          path: '',
        },
      ];

      const result = await client.create({
        files,
        classification: Classification.Public,
        documentType: 'Statement of position on non-court dispute resolution (NCDR): Form FM5',
        caseUserName: 'JohnSmith',
      });

      expect(result).toHaveLength(1);
      expect(result[0].originalDocumentName).toBe('JohnSmith-FormFM5-23-06-2026.pdf');
      expect(getUploadedFilenames()).toEqual(['JohnSmith-FormFM5-23-06-2026.pdf']);
    });

    test('does not rename files when documentType is not provided', async () => {
      mockAxios.post.mockResolvedValue({
        data: {
          documents: [
            {
              originalDocumentName: 'original-file.pdf',
              _links: {},
            },
          ],
        },
      });

      const files: Express.Multer.File[] = [
        {
          fieldname: 'files',
          originalname: 'original-file.pdf',
          encoding: '7bit',
          mimetype: 'application/pdf',
          size: 100,
          buffer: Buffer.from('file'),
          stream: Readable.from([]),
          destination: '',
          filename: '',
          path: '',
        },
      ];

      const result = await client.create({
        files,
        classification: Classification.Public,
      });

      expect(result).toHaveLength(1);
      expect(result[0].originalDocumentName).toBe('original-file.pdf');
      expect(getUploadedFilenames()).toEqual(['original-file.pdf']);
    });

    test('does not rename files for document types without rename format', async () => {
      mockAxios.post.mockResolvedValue({
        data: {
          documents: [
            {
              originalDocumentName: 'bank-statement.pdf',
              _links: {},
            },
          ],
        },
      });

      const files: Express.Multer.File[] = [
        {
          fieldname: 'files',
          originalname: 'bank-statement.pdf',
          encoding: '7bit',
          mimetype: 'application/pdf',
          size: 100,
          buffer: Buffer.from('file'),
          stream: Readable.from([]),
          destination: '',
          filename: '',
          path: '',
        },
      ];

      const result = await client.create({
        files,
        classification: Classification.Public,
        documentType: 'Bank statements',
        caseUserName: 'JohnSmith',
      });

      expect(result).toHaveLength(1);
      expect(result[0].originalDocumentName).toBe('bank-statement.pdf');
      expect(getUploadedFilenames()).toEqual(['bank-statement.pdf']);
    });

    test('appends counter to duplicate filenames', async () => {
      mockAxios.post.mockResolvedValue({
        data: {
          documents: [
            {
              originalDocumentName: 'JohnSmith-FormFM5-23-06-2026 14-00 (1).pdf',
              size: 100,
              mimeType: 'application/pdf',
              createdOn: '2024-01-01',
              modifiedOn: '2024-01-01',
              classification: Classification.Public,
              _links: {
                self: { href: '/documents/1' },
                binary: { href: '/documents/1/binary' },
                thumbnail: { href: '/documents/1/thumb' },
              },
            },
          ],
        },
      });

      const files: Express.Multer.File[] = [
        {
          fieldname: 'files',
          originalname: 'my-document.pdf',
          encoding: '7bit',
          mimetype: 'application/pdf',
          size: 100,
          buffer: Buffer.from('file'),
          stream: Readable.from([]),
          destination: '',
          filename: '',
          path: '',
        },
      ];

      const result = await client.create({
        files,
        classification: Classification.Public,
        documentType: 'Statement of position on non-court dispute resolution (NCDR): Form FM5',
        caseUserName: 'JohnSmith',
        existingFilenames: ['JohnSmith-FormFM5-23-06-2026.pdf'],
      });

      expect(result).toHaveLength(1);
      expect(result[0].originalDocumentName).toBe(
        'JohnSmith-FormFM5-23-06-2026 14-00 (1).pdf'
      );
      expect(getUploadedFilenames()).toEqual([
        'JohnSmith-FormFM5-23-06-2026 14-00 (1).pdf',
      ]);
    });

    test('handles multiple files in same upload with duplicate names', async () => {
      mockAxios.post.mockResolvedValue({
        data: {
          documents: [
            {
              originalDocumentName: 'JohnSmith-FormFM5-23-06-2026.pdf',
              _links: {},
            },
            {
              originalDocumentName: 'JohnSmith-FormFM5-23-06-2026 14-00 (1).pdf',
              _links: {},
            },
            {
              originalDocumentName: 'JohnSmith-FormFM5-23-06-2026 14-00 (2).pdf',
              _links: {},
            },
          ],
        },
      });

      const files: Express.Multer.File[] = [
        {
          fieldname: 'files',
          originalname: 'file1.pdf',
          encoding: '7bit',
          mimetype: 'application/pdf',
          size: 100,
          buffer: Buffer.from('file1'),
          stream: Readable.from([]),
          destination: '',
          filename: '',
          path: '',
        },
        {
          fieldname: 'files',
          originalname: 'file2.pdf',
          encoding: '7bit',
          mimetype: 'application/pdf',
          size: 100,
          buffer: Buffer.from('file2'),
          stream: Readable.from([]),
          destination: '',
          filename: '',
          path: '',
        },
        {
          fieldname: 'files',
          originalname: 'file3.pdf',
          encoding: '7bit',
          mimetype: 'application/pdf',
          size: 100,
          buffer: Buffer.from('file3'),
          stream: Readable.from([]),
          destination: '',
          filename: '',
          path: '',
        },
      ];

      const result = await client.create({
        files,
        classification: Classification.Public,
        documentType: 'Statement of position on non-court dispute resolution (NCDR): Form FM5',
        caseUserName: 'JohnSmith',
      });

      expect(result).toHaveLength(3);
      expect(result[0].originalDocumentName).toBe('JohnSmith-FormFM5-23-06-2026.pdf');
      expect(result[1].originalDocumentName).toBe('JohnSmith-FormFM5-23-06-2026 14-00 (1).pdf');
      expect(result[2].originalDocumentName).toBe('JohnSmith-FormFM5-23-06-2026 14-00 (2).pdf');
      expect(getUploadedFilenames()).toEqual([
        'JohnSmith-FormFM5-23-06-2026.pdf',
        'JohnSmith-FormFM5-23-06-2026 14-00 (1).pdf',
        'JohnSmith-FormFM5-23-06-2026 14-00 (2).pdf',
      ]);
    });

    test('continues numbering when existing filenames have different timestamps', async () => {
      mockAxios.post.mockResolvedValue({ data: { documents: [] } });

      const files: Express.Multer.File[] = [
        {
          fieldname: 'files',
          originalname: 'my-document.pdf',
          encoding: '7bit',
          mimetype: 'application/pdf',
          size: 4,
          buffer: Buffer.from('file'),
          stream: Readable.from([]),
          destination: '',
          filename: '',
          path: '',
        },
      ];

      await client.create({
        files,
        classification: Classification.Public,
        documentType: 'Statement of position on non-court dispute resolution (NCDR): Form FM5',
        caseUserName: 'JohnSmith',
        existingFilenames: [
          'JohnSmith-FormFM5-23-06-2026.pdf',
          'JohnSmith-FormFM5-23-06-2026 13-10 (1).pdf',
          'JohnSmith-FormFM5-23-06-2026 13-50 (2).pdf',
        ],
      });

      expect(getUploadedFilenames()).toEqual([
        'JohnSmith-FormFM5-23-06-2026 14-00 (3).pdf',
      ]);
    });
  });

  describe('deleteDocument', () => {
    test('sends DELETE request to CDAM document endpoint', async () => {
      mockAxios.delete.mockResolvedValue({ status: 204 });

      await client.deleteDocument('doc-123');

      expect(mockAxios.delete).toHaveBeenCalledWith('/cases/documents/doc-123');
    });

    test('treats 404 from CDAM as success (idempotent)', async () => {
      const notFoundError = { isAxiosError: true, response: { status: 404 } };
      (axios.isAxiosError as unknown as jest.Mock).mockReturnValue(true);
      mockAxios.delete.mockRejectedValue(notFoundError);

      await expect(client.deleteDocument('doc-missing')).resolves.toBeUndefined();
    });

    test('throws non-404 errors from CDAM', async () => {
      const serverError = { isAxiosError: true, response: { status: 500 } };
      (axios.isAxiosError as unknown as jest.Mock).mockReturnValue(true);
      mockAxios.delete.mockRejectedValue(serverError);

      await expect(client.deleteDocument('doc-123')).rejects.toEqual(serverError);
    });
  });
});
