import { t } from './i18n';

export type Theme = 'dark' | 'light';

export function ThemeToggle({ theme, language, onToggle }: { theme: Theme; language: 'th' | 'en'; onToggle: () => void }) {
  const nextTheme = theme === 'dark' ? 'light' : 'dark';
  const label = theme === 'dark' ? 'themeDark' : 'themeLight';
  const nextLabel = nextTheme === 'dark' ? 'switchToDark' : 'switchToLight';

  return (
    <button
      className="theme-toggle"
      type="button"
      onClick={onToggle}
      aria-label={t(language, nextLabel)}
      aria-pressed={theme === 'dark'}
      title={t(language, nextLabel)}
    >
      {theme === 'dark' ? (
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.8" /><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" /></svg>
      ) : (
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.2 15.2A8.5 8.5 0 0 1 8.8 3.8 8.7 8.7 0 1 0 20.2 15.2Z" /></svg>
      )}
      <span>{t(language, label)}</span>
    </button>
  );
}
