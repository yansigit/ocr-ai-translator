import Tesseract from 'tesseract.js';
import type { AppSettings, TranslationResult } from '@/lib/types';

const TESSERACT_OPTIONS = {
  workerPath: chrome.runtime.getURL('tesseract/worker.min.js'),
  corePath: chrome.runtime.getURL('tesseract/tesseract-core-simd-lstm.wasm.js'),
};

const LANGUAGE_MAP: Record<string, string> = {
  en: 'eng',
  ja: 'jpn',
  zh: 'chi_sim',
  'zh-TW': 'chi_tra',
  ko: 'kor',
  fr: 'fra',
  de: 'deu',
  es: 'spa',
  it: 'ita',
  pt: 'por',
  ru: 'rus',
  ar: 'ara',
  hi: 'hin',
  th: 'tha',
  vi: 'vie'
};

export async function translateWithTesseract(
  imageDataUrl: string,
  settings: AppSettings,
): Promise<TranslationResult> {
  const language = settings.sourceLanguage === 'auto'
    ? 'eng+jpn+chi_sim+kor'
    : (LANGUAGE_MAP[settings.sourceLanguage] ?? 'eng');

  const result = await Tesseract.recognize(imageDataUrl, language, TESSERACT_OPTIONS);
  const extractedText = result.data.text.trim();

  if (!extractedText) {
    return {
      originalText: '',
      translatedText: '',
      sourceLanguage: settings.sourceLanguage === 'auto' ? 'unknown' : settings.sourceLanguage,
      targetLanguage: settings.targetLanguage,
      confidence: 0,
      segments: []
    };
  }

  const lines = extractedText.split(/\n+/).map((line) => line.trim()).filter(Boolean);

  return {
    originalText: extractedText,
    translatedText: `[Offline OCR only]\n\n${extractedText}`,
    sourceLanguage: settings.sourceLanguage === 'auto' ? 'unknown' : settings.sourceLanguage,
    targetLanguage: settings.targetLanguage,
    confidence: result.data.confidence / 100,
    segments: lines.map((line) => ({ original: line, translated: line }))
  };
}