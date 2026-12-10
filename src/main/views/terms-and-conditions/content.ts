import { getLocalizedContent, LocalizedPageContent, SupportedLanguages } from '../../modules/i18n';

const en = {
  title: 'Terms and conditions',
  introPrefix: "By using this service you're agreeing to these terms of use. This includes the",
  privacyPolicyLinkText: 'privacy policy',
  introSuffix: '.',
  professionalUsersHeading: 'Terms and conditions for professional users',
  professionalUsersText:
    "If you are a professional user, you'll be asked to agree to the additional terms and conditions of the service after you create a MyHMCTS account.",
  whoWeAreHeading: 'Who we are',
  whoWeAreText:
    "This service is managed by His Majesty's Courts and Tribunals Service (referred to as 'us' or 'we' from now on). You should check these terms and conditions regularly. We may update them at any time without notice. If you continue to use this service after the terms and conditions have changed, you are deemed to have agreed to the changes.",
  informationProvidedHeading: 'Information provided by this service',
  informationProvidedText:
    'This service provides information to support your claim or application. We cannot give legal advice on individual cases. You should answer the questions in the service based on your circumstances and seek legal advice if you need it.',
  sharingAndStoringDataHeading: 'Sharing and storing data',
  sharingAndStoringDataPrefix: 'Our',
  sharingAndStoringDataSuffix: '. Our cookie policy explains how this service uses and stores cookies.',
  lawsApplyingHeading: 'Laws applying to this service',
  lawsApplyingText:
    'Your use of this service and any dispute arising from its use will be governed by and construed in accordance with the laws of England and Wales, including but not limited to the:',
  lawsApplyingItems: [
    'Computer Misuse Act 1990',
    'UK General Data Protection Regulation',
    'Mental Capacity Act 2005',
  ],
  responsibleUseHeading: 'How to use this service responsibly',
  responsibleUseParagraphs: [
    "There are risks in using a shared computer (for example, in a library) to access this service. It's your responsibility to be aware of these risks and to avoid using any computer which may leave your personal information accessible to others. You're responsible if you choose to leave a computer unprotected while using this service.",
    'You should take your own precautions to ensure that the way you access this service does not expose you to the risk of:',
  ],
  responsibleUseRisks: [
    'viruses',
    'malicious computer code',
    'other forms of interference which may damage your computer system',
  ],
  responsibleUseFinalParagraph:
    'You must not misuse this service by knowingly introducing viruses, trojans, worms, logic bombs or other material which is malicious or technologically harmful. You must not attempt to gain unauthorised access to this service, the system on which it is stored, or any server, computer or database connected to it. You must not attack this site using a denial-of-service attack or a distributed denial-of-service attack.',
  sensitiveInfoHeading: 'Entering personally sensitive information',
  sensitiveInfoIntro:
    'This online service contains several free-text fields in which you may choose to enter information which is personally sensitive. If you enter information about your:',
  sensitiveInfoItems: [
    'religious beliefs',
    'sexual orientation or sex life',
    'racial or ethnic origins',
    'political opinions',
    'religious or philosophical beliefs',
    'trade union membership',
    'genetic data or biometric data',
    'health data',
  ],
  sensitiveInfoOutroPrefix:
    'you give us your consent to processing this information for the purpose of dealing with your application. For more information about how we collect and store your personal data, see the',
  sensitiveInfoOutroSuffix: '.',
  disclaimerHeading: 'Disclaimer',
  disclaimerIntro:
    "While we make every effort to keep information up to date, we don't provide any guarantees, conditions or warranties that it will be:",
  disclaimerGuaranteeItems: [
    'current',
    'secure',
    'accurate',
    'complete',
    'free from bugs or viruses',
  ],
  disclaimerLossIntro:
    "We don't publish advice. You should get professional or specialist advice before doing anything on the basis of the information in the service. We're not liable for any loss or damage that may come from using this service. This includes:",
  disclaimerLossItems: [
    'any direct, indirect or consequential losses',
    "any loss or damage caused by civil wrongs ('tort', including negligence), breach of contract or otherwise",
    'the use of this service, GOV.UK and any websites that are linked to or from it',
    'the inability to use this service, GOV.UK and any websites that are linked to or from it',
  ],
  disclaimerForeseeableIntro:
    "This applies if the loss or damage was foreseeable, arose in the normal course of things or you advised us that it might happen. This includes (but isn't limited to) the loss of your:",
  disclaimerForeseeableItems: [
    'income or revenue',
    'salary, benefits or other payments',
    'business',
    'profits or contracts',
    'opportunity',
    'anticipated savings',
    'data',
    'goodwill or reputation',
    'tangible property',
    'intangible property, including loss, corruption or damage to data or any computer system',
    'wasted management or office time',
  ],
  disclaimerLiabilityIntro: 'We may still be liable for:',
  disclaimerLiabilityItems: [
    'death or personal injury arising from our negligence',
    'fraudulent misrepresentation',
    'any other liability which cannot be excluded or limited under applicable law',
  ],
  contactUsTextSuffix: 'for further information.',
} satisfies LocalizedPageContent;

const cy: typeof en = {
  ...en,
  title: 'Telerau ac amodau',
};

const contentByLanguage: Record<SupportedLanguages, typeof en> = {
  en,
  cy,
};

export function generateTermsAndConditionsContent(language: SupportedLanguages): typeof en {
  return getLocalizedContent(contentByLanguage, language);
}
