import { useEffect, useRef, useState } from 'react';
import type { Language } from '../../shared/i18n';
import { DashboardSystemMenu, dashboardSystems, type SystemFilter } from './DashboardSystemMenu';
import { canDeleteDashboard, dashboardSystemNames, type DashboardLayout, type DashboardSystem, type DashboardTemplate } from './dashboardLayouts';

const iconPaths = {
  star: 'm12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2L3 9.6l6.2-.9L12 3Z',
  plus: 'M12 4v16M4 12h16',
  layout: 'M4 4h16v16H4zM4 9h16M9 9v11',
  search: 'M20 20l-4-4M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0Z',
  chevron: 'm9 6 6 6-6 6',
  trash: 'M3 6h18M8 6V3h8v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
} as const;

function LauncherIcon({ icon }: { icon: keyof typeof iconPaths }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={iconPaths[icon]} /></svg>;
}

function modifiedTime(at: number, language: Language) {
  const minutes = Math.max(0, Math.floor((Date.now() - at) / 60000));
  if (minutes < 1) return language === 'th' ? 'เมื่อสักครู่' : 'Just now';
  const formatter = new Intl.RelativeTimeFormat(language === 'th' ? 'th-TH' : 'en-GB', { numeric: 'auto' });
  if (minutes < 60) return formatter.format(-minutes, 'minute');
  if (minutes < 1440) return formatter.format(-Math.floor(minutes / 60), 'hour');
  return formatter.format(-Math.floor(minutes / 1440), 'day');
}

export function DashboardLauncher({ language, layouts, recent, pinned, onTogglePin, onCreate, onOpen, onRemove, deleteFailed }: {
  language: Language;
  layouts: DashboardLayout[];
  recent: string[];
  pinned: string[];
  onTogglePin: (id: string) => void;
  onCreate: (template: DashboardTemplate, blankSystem?: DashboardSystem) => void;
  onOpen: (layout: DashboardLayout) => void;
  onRemove: (layout: DashboardLayout) => void;
  deleteFailed: boolean;
}) {
  const [query, setQuery] = useState('');
  const [system, setSystem] = useState<SystemFilter>('all');
  const [pinnedOnly, setPinnedOnly] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const thai = language === 'th';
  const rank = new Map(recent.map((id, index) => [id, index]));
  const search = query.trim().toLocaleLowerCase();
  const sorted = layouts.filter(layout =>
    (system === 'all' || (layout.system ?? 'edi') === system) &&
    (!pinnedOnly || pinned.includes(layout.id)) &&
    layout.name.toLocaleLowerCase().includes(search)
  ).sort((first, second) =>
    (rank.get(first.id) ?? recent.length) - (rank.get(second.id) ?? recent.length) ||
    (second.updatedAt ?? 0) - (first.updatedAt ?? 0));

  useEffect(() => {
    function focusSearch(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchRef.current?.focus();
      }
    }
    window.addEventListener('keydown', focusSearch);
    return () => window.removeEventListener('keydown', focusSearch);
  }, []);

  return <section className="dashboard-launch-stage" aria-labelledby="dashboard-launch-title">
    <div className="dashboard-launch-collection">
      <header className="dashboard-launch-section-heading">
        <h1 id="dashboard-launch-title">
          <span>{thai ? 'แดชบอร์ดของคุณ' : 'Your Dashboards'}</span>
          <span className="dashboard-launch-count">{sorted.length}</span>
        </h1>
        <div className="dashboard-launch-controls">
          <label className="dashboard-launch-filter"><LauncherIcon icon="search" />
            <input ref={searchRef} type="search" value={query} onChange={event => setQuery(event.currentTarget.value)}
              placeholder={thai ? 'ค้นหาแดชบอร์ด...' : 'Search dashboards…'}
              aria-label={thai ? 'ค้นหาแดชบอร์ด' : 'Search dashboards'} aria-keyshortcuts="Control+K Meta+K" />
          </label>
          <DashboardSystemMenu
            value={system} options={['all', ...dashboardSystems]} onChange={setSystem}
            label={thai ? 'ตัวกรองระบบ' : 'Filter by system'} language={language} />
          <button type="button" className="dashboard-launch-pinned-filter" aria-pressed={pinnedOnly}
            aria-label={thai ? 'เฉพาะที่ปักหมุด' : 'Pinned Only'} title={thai ? 'เฉพาะที่ปักหมุด' : 'Pinned Only'}
            onClick={() => setPinnedOnly(value => !value)}>
            <LauncherIcon icon="star" />
          </button>
          <button type="button" className="dashboard-launch-new" onClick={() => onCreate('blank', system === 'all' ? undefined : system)}>
            <LauncherIcon icon="plus" />{thai ? 'สร้างแดชบอร์ด' : 'New Dashboard'}
          </button>
        </div>
      </header>
      {deleteFailed && <p role="alert">{thai ? 'ลบแดชบอร์ดไม่ได้ กรุณาลองใหม่' : 'Could not remove the dashboard. Please try again.'}</p>}
      {sorted.length ? <ul className="dashboard-launch-list">
        {sorted.map(layout => <li className="dashboard-launch-recent-row" key={layout.id}>
          <button type="button" className="dashboard-launch-open" title={layout.name} onClick={() => onOpen(layout)}>
            <span className="dashboard-launch-icon"><LauncherIcon icon="layout" /></span>
            <span className="dashboard-launch-row-copy">
              <strong>{layout.name}</strong>
              <span>{dashboardSystemNames[layout.system ?? 'edi']}
                {layout.updatedAt !== undefined && ` · ${modifiedTime(layout.updatedAt, language)}`}</span>
            </span>
          </button>
          <small>{layout.widgets.length} {thai ? 'วิดเจ็ต' : layout.widgets.length === 1 ? 'widget' : 'widgets'}</small>
          <button type="button" className="dashboard-launch-pin" aria-pressed={pinned.includes(layout.id)}
            aria-label={thai ? `ปักหมุด ${layout.name}` : `Pin ${layout.name}`} onClick={() => onTogglePin(layout.id)}>
            <LauncherIcon icon="star" />
          </button>
          {canDeleteDashboard(layout.id) && <button type="button" className="dashboard-launch-remove"
            aria-label={thai ? `ลบแดชบอร์ด ${layout.name}` : `Remove dashboard ${layout.name}`} onClick={() => onRemove(layout)}>
            <LauncherIcon icon="trash" />
          </button>}
          <span className="dashboard-launch-row-chevron" aria-hidden="true"><LauncherIcon icon="chevron" /></span>
        </li>)}
      </ul> : <p className="dashboard-launch-empty">
        {search ? (thai ? 'ไม่พบแดชบอร์ดที่ค้นหา' : 'No matching dashboards')
          : pinnedOnly ? (thai ? 'ยังไม่มีแดชบอร์ดที่ปักหมุด' : 'No pinned dashboards')
          : (thai ? 'ยังไม่มีแดชบอร์ดในระบบนี้' : 'No saved dashboards for this system')}
      </p>}
    </div>
  </section>;
}
