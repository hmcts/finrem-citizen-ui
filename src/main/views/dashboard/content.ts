import { getLocalizedContent, SupportedLanguages } from '../../modules/i18n';

const en = {
  latestUpdate: {
    generalUploadAvailable: {
      intro: 'You are involved in a contested financial remedy case. You may need to prepare some documents and upload them for the court before your next hearing. All documents you upload for the court must be emailed to other parties in the case.',
      instructions: 'You will find instructions about which documents to prepare on the order you received from the court.',
      warning: 'You cannot use this service to submit applications such as the D11, or anything else that needs a court response, such as asking for an update from the court. You should email these to the court.',
      cta: 'Go to document upload',
    },
    caseClosed: {
      intro: 'Your case has been closed and you can no longer upload documents online.',
      helpText: 'If you think your case has been closed in error, contact the court. You may wish to seek legal advice about any options available to you.',
    },
    represented: {
      intro: 'You no longer have access to this case because you have informed the court that you are represented by a solicitor. Please contact your solicitor if you need information about your case or wish to discuss your next steps.',
      helpHeading: 'If you need help',
      helpText: 'Court staff can assist you with questions about your application, but they cannot provide legal advice. For legal advice, please contact your solicitor or an independent legal adviser.',
    },
    generalUploadDisabled: {
      heading: 'You cannot upload documents online at the moment',
      intro: 'We are currently unable to accept documents through this online service. We are working to make online document uploads available again as soon as possible.',
      postalInstruction: 'If you need to send documents to the court, you must send them by post.',
      addressLabel: 'Send your documents to:',
      addressLine1: 'HMCTS Financial Remedy',
      addressLine2: 'PO Box 12746',
      addressLine3: 'Harlow',
      addressLine4: 'CM20 9QZ',
      coverSheetInstruction: 'Include a photocopy of the cover sheet that contains your unique reference number. This cover sheet was included in the pack sent to you.',
      urgencyWarning: 'Do not delay sending your documents if they are required for your hearing.',
    }
  }
};

const cy: typeof en = {
  ...en,
  latestUpdate: {
    ...en.latestUpdate,
    generalUploadAvailable: {
      ...en.latestUpdate.generalUploadAvailable,
    },
    generalUploadDisabled: {
      ...en.latestUpdate.generalUploadDisabled,
      heading: 'Ni allwch uwchlwytho dogfennau ar-lein ar hyn o bryd',
    },
  },
};

const contentByLanguage: Record<SupportedLanguages, typeof en> = {
  en,
  cy,
};

export function generateDashboardContent(language: SupportedLanguages): typeof en {
  return getLocalizedContent(contentByLanguage, language);
}
