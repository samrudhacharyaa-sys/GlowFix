import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from './locales/en.js'
import kn from './locales/kn.js'
import hi from './locales/hi.js'
import ta from './locales/ta.js'
import te from './locales/te.js'
import ja from './locales/ja.js'
import ko from './locales/ko.js'
import es from './locales/es.js'

export const LANGUAGES = [
  { code: 'en', name: 'English', native: 'English' },
  { code: 'kn', name: 'Kannada', native: 'ಕನ್ನಡ' },
  { code: 'hi', name: 'Hindi', native: 'हिन्दी' },
  { code: 'ta', name: 'Tamil', native: 'தமிழ்' },
  { code: 'te', name: 'Telugu', native: 'తెలుగు' },
  { code: 'ja', name: 'Japanese', native: '日本語' },
  { code: 'ko', name: 'Korean', native: '한국어' },
  { code: 'es', name: 'Spanish', native: 'Español' },
]

export const LANGUAGE_CODES = LANGUAGES.map((language) => language.code)
export const isLanguage = (code) => LANGUAGE_CODES.includes(code)

const STORAGE_KEY = 'glowfix.prefs'

function storedLanguage() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null')
    if (stored && isLanguage(stored.language)) return stored.language
  } catch {
    // ignore malformed storage
  }
  return 'en'
}

const resources = {
  en: { translation: en },
  kn: { translation: kn },
  hi: { translation: hi },
  ta: { translation: ta },
  te: { translation: te },
  ja: { translation: ja },
  ko: { translation: ko },
  es: { translation: es },
}

i18n.use(initReactI18next).init({
  resources,
  lng: storedLanguage(),
  fallbackLng: 'en',
  supportedLngs: LANGUAGE_CODES,
  // Keys are flat strings such as "common.signIn" and "status.In Progress".
  keySeparator: false,
  nsSeparator: false,
  interpolation: {
    escapeValue: false,
    prefix: '{',
    suffix: '}',
  },
  returnNull: false,
  react: { useSuspense: false },
})

export default i18n
