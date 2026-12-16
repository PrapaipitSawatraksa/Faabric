import { t, type Language } from './i18n';

export function LanguageToggle({
  language,
  onToggle
}: {
  language: Language;
  onToggle: () => void;
}) {
  const nextLanguage: Language = language === 'th' ? 'en' : 'th';

  return (
    <button
      className="language-toggle"
      type="button"
      onClick={onToggle}
      aria-label={`${t(language, 'languageToggleLabel')}: ${t(language, nextLanguage === 'th' ? 'languageThai' : 'languageEnglish')}`}
      title={`${t(language, 'languageToggleLabel')}: ${t(language, nextLanguage === 'th' ? 'languageThai' : 'languageEnglish')}`}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M3.5 9h17M3.5 15h17M12 3c2.2 2.4 3.2 5.4 3.2 9s-1 6.6-3.2 9c-2.2-2.4-3.2-5.4-3.2-9S9.8 5.4 12 3Z" />
      </svg>
      <span>{language.toUpperCase()}</span>
    </button>
  );
}