import { z } from 'zod';

export const TranslationSegmentSchema = z.object({
  original: z.string().describe('A sentence or phrase from the original text'),
  translated: z.string().describe('The translated version of the same sentence or phrase')
});

export const TranslationResultSchema = z.object({
  originalText: z.string().describe('The complete original text extracted from the image'),
  translatedText: z.string().describe('The translated text in the target language'),
  sourceLanguage: z.string().describe('ISO 639-1 source language code'),
  targetLanguage: z.string().describe('ISO 639-1 target language code'),
  confidence: z.number().min(0).max(1).describe('OCR confidence between 0 and 1'),
  segments: z.array(TranslationSegmentSchema).describe('Segment-aligned original and translated text')
});

export type TranslationResultSchemaType = z.infer<typeof TranslationResultSchema>;