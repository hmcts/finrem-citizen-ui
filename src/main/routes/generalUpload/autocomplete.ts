import { Application, Request, Response } from 'express';

import { RouteNames } from '../../constants';
import { oidcMiddleware } from '../../middleware';
import documentTypes from '../../models/document-types.json';

interface DocumentType {
  id: number;
  label: string;
  value: string;
  aliases: string[];
}

const typedDocumentTypes: DocumentType[] = documentTypes as DocumentType[];

export default (app: Application): void => {
  app.get(RouteNames.autocomplete, oidcMiddleware, (req: Request, res: Response) => {
    const results = typedDocumentTypes;

    const selectedDocumentTypes = req.session?.DocumentSelection?.documentDetails || [];
    const selectedValues = new Set<string>(
      selectedDocumentTypes
        .map(doc => doc.value?.DocumentType as string | undefined)
        .filter((value): value is string => !!value)
    );

    const availableResults = results.filter(docType => !selectedValues.has(docType.value));

    res.json(
      availableResults.map(docType => ({
        id: docType.id,
        label: docType.label,
        value: docType.value,
        aliases: docType.aliases,
      }))
    );
  });
};
