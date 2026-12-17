import { getLocalizedContent, LocalizedPageContent, SupportedLanguages } from '../../modules/i18n';

const en = {
  title: 'Privacy notice',
  intro:
    'This privacy policy explains why we collect your personal data and what we do with it. It also explains your rights and how to enforce them.',
  whoManagesHeading: 'Who manages Financial Remedy',
  whoManagesExecutiveAgency: 'This service is managed by HM Courts and Tribunals Service (HMCTS), which is an executive agency of the Ministry of Justice (MoJ).',
  whoManagesDataController: 'The MoJ is the data controller for data protection purposes.',
  mojPersonalInformationCharterText: 'The MoJ personal information charter',
  opensInNewTabText: '(opens in a new tab)',
  mojPersonalInformationCharterUrl:
    'https://www.gov.uk/government/organisations/ministry-of-justice/about/personal-information-charter',
  mojPersonalInformationCharterSuffix: 'explains how the MoJ processes personal data.',
  whoManagesPersonalData: 'As part of the MoJ, HMCTS is responsible for deciding how your personal data is used and for protecting the personal data you provide.',
  termsAndConditionsPrefix: 'More information about using this service is in the',
  whyCollectHeading: 'Why we collect your personal data',
  whyCollectIntro: 'We collect your personal data to:',
  whyCollectItems: ['process your application', 'meet legal requirements', 'make improvements to this service'],
  whyCollectWorkforce:
    'Our staff use your personal data to process your application. They work in the UK, and your data is stored in the UK.',
  personalDataHeading: 'The personal data we collect',
  personalDataIntro: 'When you use Manage Financial Remedy, we ask for:',
  personalDataItems: [
    'your name, and any other names you are known as',
    'your email address',
    'your phone number',
    'your address',
    'financial information',
    "children's information if applicable",
  ],
  usingDataHeading: 'Using your data',
  usingDataParagraphs: [
    "As part of your application, you'll be asked to use your email address to set up an account. You will be able to use this email address and password to sign into other HMCTS services.",
    'We may ask for your permission to use your email address to send you emails using GOV.UK Notify. This system processes emails only within the European Economic Area until the point where emails are handed over to the email provider you use.',
  ],
  cookiesIntroPrefix: 'We use',
  cookiesIntroSuffix: "to collect data that tells us about how you're using this service, including:",
  cookiesItems: [
    'if you open an email from us or click on a link in an email',
    "your computer, phone or tablet's IP address",
    'the region or town where you are using your computer, phone or tablet',
    'the web browser you use',
  ],
  aiHeading: 'Processing using Artificial Intelligence (AI)',
  aiItems: [
    'To support the efficient delivery of our services, we may use Artificial Intelligence (AI) tools when processing personal data.',
    'Artificial Intelligence (AI) may be used to assist with the administration of court and tribunal business, including the handling of correspondence and case-related information. AI will be deployed in a controlled and proportionate manner, with appropriate safeguards and human oversight, to support efficiency, accuracy and service improvement whilst protecting the rights and freedoms of individuals whose personal data we process. We are committed to using technology responsibly to improve public services.',
  ],
  beforeSubmitHeading: 'Before you submit your information',
  beforeSubmitText:
    'Information you enter in the Manage your Financial Remedy Service is saved until you decide to submit it. This allows you to save what you are doing and continue later. Saved information that you do not submit will be deleted after 180 days.',
  afterSubmitHeading: 'After you submit your information',
  afterSubmitText:
    'Information you enter in the Manage your Financial Remedy Service will be stored for 18 years and then deleted. Any Final Order that you receive will be stored for 100 years.',
  sharingDataHeading: 'Sharing your data',
  sharingDataParagraphs: [
    'While processing your application, another government department, agency or organisation might be involved, and we may share your data with them.',
    'In some circumstances we may share your data. For example, to prevent or detect crime, or to produce anonymised statistics.',
  ],
  sharingDataGoogleAnalyticsPrefix:
    'We use Google Analytics to collect data about how a website is used. This anonymous data is shared with Google. Find out about this in our',
  sharingDataGoogleAnalyticsSuffix: '.',
  internationalTransfersHeading: 'Storing and sharing your data internationally',
  internationalTransfersText:
    'Sometimes we need to send your personal information outside of the UK. When we do this, we comply with data protection law.',
  rightsHeading: 'Your rights',
  rightsIntro: 'You can ask:',
  rightsItems: [
    'to see the personal data that we hold on you',
    'to have the personal data corrected',
    'to have the personal data removed or deleted (this will depend on the circumstances, for example if you decide not to continue your application)',
    'that access to the personal data is restricted (for example, you can ask to have your data stored for longer and not automatically deleted)',
  ],
  dataHeldIntro: 'If you want to see the personal data that we hold on you, you can:',
  dataHeldItems: [
    'write to us: Disclosure Team, Post point 10.24, 102 Petty France, London, SW1H 9AJ',
    'email: data.access@justice.gov.uk',
  ],
  subjectAccessRequestText: 'complete a form to make a subject access request',
  subjectAccessRequestUrl: 'https://www.gov.uk/government/organisations/ministry-of-justice/about/personal-information-charter',
  subjectAccessRequestSuffix: 'Your request goes to the MoJ as data controller.',
  moreInfoIntro: 'You can ask for more information about:',
  moreInfoItems: [
    'agreements we have on sharing information with other organisations',
    'when we are allowed to pass on personal information without telling you',
    'our instructions to staff on how to collect, use or delete your personal information',
    'how we check that the information we hold is accurate and up-to-date',
  ],
  dpoIntro: 'You can contact the MoJ data protection officer by:',
  dpoItems: [
    'writing to us: The Data Protection Officer, Ministry of Justice, 3rd Floor, Post point 10.38, 10 South Colonnades, Canary Wharf, London, E14 4PU',
    'emailing: DPO@justice.gov.uk',
  ],
  complainHeading: 'How to complain',
  complaintsProcedureText: 'See our complaints procedure',
  complaintsProcedureUrl:
    'https://www.gov.uk/government/organisations/hm-courts-and-tribunals-service/about/complaints-procedure',
  complaintsProcedureSuffix: "if you want to complain about how we've handled your personal data.",
  complainContactItems: ['Write to: Post point 10.38, 102 Petty France, London, SW1H 9AJ', 'Email: privacy@justice.gov.uk'],
  icoPrefix: 'You can also complain to the',
  icoSuffix:
    "if you're not satisfied with our response or believe we are not processing your personal data lawfully.",
  icoLinkText: "Information Commissioner's Office",
  icoUrl: 'https://ico.org.uk/',
  lastUpdatedLabel: 'Last updated:',
  lastUpdatedDate: '13 January 2027',
} satisfies LocalizedPageContent;

const cy: typeof en = {
  ...en,
  title: 'Hysbysiad preifatrwydd',
};

const contentByLanguage: Record<SupportedLanguages, typeof en> = {
  en,
  cy,
};

export function generatePrivacyPolicyContent(language: SupportedLanguages): typeof en {
  return getLocalizedContent(contentByLanguage, language);
}
