import { Select } from '@/components/ui/select';
import { SOURCE_LANGUAGES, TARGET_LANGUAGES } from '@/utils/languages';

interface LanguageSelectorProps {
  sourceLanguage: string;
  targetLanguage: string;
  onSourceChange: (value: string) => void;
  onTargetChange: (value: string) => void;
}

export function LanguageSelector({
  sourceLanguage,
  targetLanguage,
  onSourceChange,
  onTargetChange,
}: LanguageSelectorProps) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <label className="space-y-2 text-sm text-muted-foreground">
        <span className="block font-medium text-foreground">Source</span>
        <Select value={sourceLanguage} onChange={(event) => onSourceChange(event.target.value)}>
          {SOURCE_LANGUAGES.map((language) => (
            <option key={language.code} value={language.code}>{language.name}</option>
          ))}
        </Select>
      </label>
      <label className="space-y-2 text-sm text-muted-foreground">
        <span className="block font-medium text-foreground">Target</span>
        <Select value={targetLanguage} onChange={(event) => onTargetChange(event.target.value)}>
          {TARGET_LANGUAGES.map((language) => (
            <option key={language.code} value={language.code}>{language.name}</option>
          ))}
        </Select>
      </label>
    </div>
  );
}