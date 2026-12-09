import { Select } from '@/components/ui/select';
import { SOURCE_LANGUAGES, TARGET_LANGUAGES } from '@/utils/languages';

interface LanguageSelectorProps {
  sourceLanguage: string;
  targetLanguage: string;
  onSourceChange: (value: string) => void;
  onTargetChange: (value: string) => void;
}

const row = 'flex items-center justify-between gap-4 py-2';
const select = 'w-44 min-h-10 rounded-full';

export function LanguageSelector({
  sourceLanguage,
  targetLanguage,
  onSourceChange,
  onTargetChange,
}: LanguageSelectorProps) {
  return (
    <div className="divide-y divide-divider">
      <label className={row}>
        <span className="text-sm text-foreground">Source</span>
        <Select className={select} value={sourceLanguage} onChange={(event) => onSourceChange(event.target.value)}>
          {SOURCE_LANGUAGES.map((language) => (
            <option key={language.code} value={language.code}>{language.name}</option>
          ))}
        </Select>
      </label>
      <label className={row}>
        <span className="text-sm text-foreground">Target</span>
        <Select className={select} value={targetLanguage} onChange={(event) => onTargetChange(event.target.value)}>
          {TARGET_LANGUAGES.map((language) => (
            <option key={language.code} value={language.code}>{language.name}</option>
          ))}
        </Select>
      </label>
    </div>
  );
}
