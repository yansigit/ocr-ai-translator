const chromeWebStoreExtensionId = import.meta.env.VITE_CWS_EXTENSION_ID?.trim();

export const CHROME_WEB_STORE_URL = chromeWebStoreExtensionId
  ? `https://chromewebstore.google.com/detail/kimchigoose-ai-translator/${chromeWebStoreExtensionId}`
  : 'https://chromewebstore.google.com/detail/kimchigoose-ai-translator';

export const CONTACT_EMAIL = 'donotreply@kimchigoose.com';

export const SITE_NAME = 'Kimchigoose AI Translator';
