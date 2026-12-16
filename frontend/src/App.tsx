import { accountRoles } from './shared/accountRoles';
import { UserManagement } from './features/auth/UserManagement';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { api, ApiError } from './shared/api';
import type { AppUser, MqttStatus } from './shared/types';
import { Login } from './features/auth/Login';
import { Dashboard } from './features/dashboard/Dashboard';
import { DigitalTwin, type TwinView } from './features/digital-twin/DigitalTwin';
import { Simulation } from './features/simulation/Simulation';
import { DesignMode } from './features/design-mode/DesignMode';
import { SystemManual } from './features/manual/SystemManual';
import { Mqtt } from './features/mqtt/Mqtt';
import { ThemeToggle, type Theme } from './shared/ThemeToggle';
import { LanguageToggle } from './shared/LanguageToggle';
import { t, type Language, type MessageKey } from './shared/i18n';

const tabs = [
  { id: 'dashboard', key: 'dashboard' }, { id: 'twin', key: 'twin' },
  { id: 'simulation', key: 'simulation' }, { id: 'design', key: 'design' },
  { id: 'manual', key: 'manual' }, { id: 'mqtt', key: 'mqtt' }, { id: 'users', key: 'users' },
] as const satisfies readonly { id: string; key: MessageKey }[];

type Tab = (typeof tabs)[number]['id'];
const compactSidebarQuery = '(max-width: 600px)';

function MenuIcon({ name }: { name: Tab }) {
  const common = {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.7,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true as const,
    className: 'sidebar-icon',
  };

  switch (name) {
    case 'dashboard':
      return <svg {...common}><path d="m3 11 9-8 9 8M5.5 9v10a1.5 1.5 0 0 0 1.5 1.5h10a1.5 1.5 0 0 0 1.5-1.5V9" /></svg>;
    case 'twin':
      return <svg {...common}><path d="m12 3 8.5 4.7v8.6L12 21l-8.5-4.7V7.7L12 3Z" /><path d="m3.8 7.8 8.2 4.6 8.2-4.6M12 12.5V21" /></svg>;
    case 'simulation':
      return <svg {...common}><path d="M4 19.5h16M5.5 16l4-4 3 2.5 6-7" /><path d="M15.5 7.5h3v3" /></svg>;
    case 'design':
      return <svg {...common}><path d="m4 16.8-.8 4 4-.8L19 8.2 15.8 5 4 16.8Z" /><path d="m13.8 7 3.2 3.2M12 21h8" /></svg>;
    case 'mqtt':
      return <svg {...common}><path d="M3 8a14 14 0 0 1 18 0M6 12a9 9 0 0 1 12 0m-9 4a4.5 4.5 0 0 1 6 0" /><circle cx="12" cy="20" r=".8" /></svg>;
    case 'users':
      return <svg {...common}><circle cx="10" cy="7" r="3" /><path d="M3 20v-2a7 7 0 0 1 14 0v2M17 6a3 3 0 0 1 0 6m2 2a5 5 0 0 1 2 4v2" /></svg>;
    case 'manual':
      return <svg {...common}><path d="M3 5h6a3 3 0 0 1 3 3v12a3 3 0 0 0-3-3H3zM12 8a3 3 0 0 1 3-3h6v12h-6a3 3 0 0 0-3 3" /></svg>;
  }
}

function SidebarBrand() {
  return <div className="sidebar-drawer-brand">
    <svg className="sidebar-symbol" viewBox="0 0 64 64" fill="none" aria-hidden="true">
    <defs>
    <linearGradient id="ribbonCyanBlue" x1="16" y1="8" x2="28" y2="56" gradientUnits="userSpaceOnUse">
    <stop offset="0%" stopColor="#00C2FF"/>
    <stop offset="50%" stopColor="#1D4ED8"/>
    <stop offset="100%" stopColor="#00C2FF"/>
    </linearGradient>
    <linearGradient id="ribbonViolet" x1="36" y1="8" x2="48" y2="56" gradientUnits="userSpaceOnUse">
    <stop offset="0%" stopColor="#7C3AED"/>
    <stop offset="50%" stopColor="#4F46E5"/>
    <stop offset="100%" stopColor="#9333EA"/>
    </linearGradient>
    </defs>
    <circle cx="8" cy="32" r="3.4" fill="#0B4F9F"/>
    <path d="M29 10L16 17.5V23.5L29 31L16 38.5V44.5L29 52V45.5L21 41L29 36.5V25.5L21 21L29 16.5V10Z" fill="url(#ribbonCyanBlue)"/>
    <path d="M35 10L48 17.5V23.5L35 31L48 38.5V44.5L35 52V45.5L43 41L35 36.5V25.5L43 21L35 16.5V10Z" fill="url(#ribbonViolet)"/>
    <circle cx="56" cy="32" r="3.4" fill="#7C3AED"/>
    </svg>
    <div className="sidebar-brand-copy">
    <svg className="sidebar-wordmark" viewBox="0 0 144 24" fill="none" aria-label="FAABRIC" role="img">
    <defs>
    <linearGradient id="aaBrandGrad" x1="21" y1="20" x2="62" y2="4" gradientUnits="userSpaceOnUse">
    <stop offset="0%" stopColor="#00C2FF"/>
    <stop offset="45%" stopColor="#1D4ED8"/>
    <stop offset="100%" stopColor="#7C3AED"/>
    </linearGradient>
    </defs>
    <path d="M2 21V5.5C2 4.1 3.1 3 4.5 3H18V6.2H5.6V10.8H16V13.8H5.6V21H2Z" fill="currentColor"/>
    <path d="M21 21L31.5 3.5C32.2 2.4 33.8 2.4 34.5 3.5L44.5 20L41.2 21.5L33 7.8L24.8 21H21Z" fill="url(#aaBrandGrad)"/>
    <path d="M37.5 21L48 3.5C48.7 2.4 50.3 2.4 51 3.5L61.5 21H57.5L49.5 7.8L41.3 21H37.5Z" fill="url(#aaBrandGrad)"/>
    <circle cx="49.5" cy="18.2" r="2.3" fill="#00C2FF"/>
    <path d="M67 3H78.5C81.8 3 83.8 4.8 83.8 7.6C83.8 9.6 82.6 11.1 80.7 11.7C83 12.2 84.5 13.9 84.5 16.2C84.5 19.3 82.2 21 78.6 21H67V3ZM70.5 10.4H77.8C79.4 10.4 80.3 9.5 80.3 8.1C80.3 6.8 79.4 6 77.8 6H70.5V10.4ZM70.5 18H78.2C80 18 81 17.1 81 15.6C81 14.1 80 13.2 78.2 13.2H70.5V18Z" fill="currentColor"/>
    <path d="M90 3H101.8C105.4 3 107.6 5.1 107.6 8.4C107.6 11.1 106 13 103.3 13.6L108 21H103.9L99.7 14H93.5V21H90V3ZM93.5 11H101.3C103.1 11 104.1 10 104.1 8.5C104.1 7 103.1 6 101.3 6H93.5V11Z" fill="currentColor"/>
    <rect x="113.5" y="3" width="3.6" height="18" fill="currentColor"/>
    <path d="M123.5 12C123.5 6.8 127.3 3 132.8 3H141V6.2H133C129.4 6.2 127.1 8.6 127.1 12C127.1 15.4 129.4 17.8 133 17.8H141V21H132.8C127.3 21 123.5 17.2 123.5 12Z" fill="currentColor"/>
    </svg>
      <span>Digital Twin</span>
    </div>
  </div>;
}

function SearchIcon() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></svg>;
}

function AccountIcon() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="8" r="3.4" /><path d="M5.2 20c.5-3.5 2.8-5.4 6.8-5.4s6.3 1.9 6.8 5.4" /></svg>;
}

function SignOutButton({ language, onClick }: { language: Language; onClick: () => void }) {
  const label = t(language, 'signOut');
  return (
    <button type="button" className="logout" onClick={onClick} aria-label={label} title={label}>
      <svg className="sidebar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M10 4H5v16h5m0-8h10m-4-4 4 4-4 4" />
      </svg>
    </button>
  );
}

function getInitialSetting(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}

function getInitialTab(): Tab {
  const savedTab = getInitialSetting('dplus-active-tab');
  if (savedTab === 'reports') return 'manual';
  return tabs.find(tab => tab.id === savedTab)?.id ?? 'dashboard';
}

export default function App() {
  const [user, setUser] = useState<AppUser | null>(null);
  const [requestedTab, setTab] = useState<Tab>(getInitialTab);
  const [sidebarCompact, setSidebarCompact] = useState(() => {
    const saved = getInitialSetting('faabric-sidebar-compact');
    return saved !== 'false';
  });
  const sidebarToggleRef = useRef<HTMLButtonElement>(null);
  const [simulationDesignId, setSimulationDesignId] = useState('');
  const [twinView, setTwinView] = useState<TwinView>('factory');
  const [checking, setChecking] = useState(true);
  const [sessionError, setSessionError] = useState<{ status?: number } | null>(null);
  const [sessionCheckAttempt, setSessionCheckAttempt] = useState(0);
  const [mqttStatus, setMqttStatus] = useState<MqttStatus>('connecting');
  const [searchTerm, setSearchTerm] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [theme, setTheme] = useState<Theme>(() => getInitialSetting('dplus-theme') === 'light' ? 'light' : 'dark');
  const [language, setLanguage] = useState<Language>(() => getInitialSetting('dplus-language') === 'en' ? 'en' : 'th');

  const role = user?.role;
  const canEditDesign = role === 'admin' || role === 'engineering';
  const canViewUsers = role === 'admin' || role === 'plant_admin';
  const visibleTabs = tabs.filter(({ id }) => {
    if (id === 'users') return canViewUsers;
    if (id === 'design' || id === 'simulation') return canEditDesign;
    if (id === 'mqtt') return role === 'admin';
    if (id === 'manual') return role !== 'engineering';
    return true;
  });
  const tab = visibleTabs.some(item => item.id === requestedTab) ? requestedTab : 'dashboard';

  useEffect(() => {
    if (!sidebarCompact && searchOpen) searchInputRef.current?.focus();
  }, [sidebarCompact, searchOpen]);

  useEffect(() => {
    try {
      localStorage.setItem('dplus-theme', theme);
      localStorage.setItem('dplus-language', language);
      localStorage.setItem('dplus-active-tab', tab);
      localStorage.setItem('faabric-sidebar-compact', String(sidebarCompact));
    } catch {
      // Keep the selected settings for this session if browser storage is unavailable.
    }
  }, [theme, language, tab, sidebarCompact]);

  useEffect(() => {
    let active = true;

    async function restoreSession() {
      try {
        const result = await api.me();
        if (!result.user) throw new Error('Missing account in session response');
        if (active) setUser(result.user);
      } catch (error) {
        if (!active) return;
        if (error instanceof ApiError && error.status === 401) setUser(null);
        else setSessionError(error instanceof ApiError ? { status: error.status } : {});
      } finally {
        if (active) setChecking(false);
      }
    }

    void restoreSession();
    return () => { active = false; };
  }, [sessionCheckAttempt]);

  useEffect(() => {
    if (!user) return;

    let active = true;
    const checkSession = async () => {
      try {
        const result = await api.me();
        if (active && result.user.role !== user.role) setUser(result.user);
      } catch (error) {
        if (active && error instanceof ApiError && error.status === 401) {
          setUser(null);
          setTab('dashboard');
        }
      }
    };

    const timer = window.setInterval(() => { void checkSession(); }, 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [user]);

  useEffect(() => {
    let active = true;
    const checkMqtt = async () => {
      try {
        const result = await api.health();
        if (active) setMqttStatus(result.mqtt?.state ?? 'unavailable');
      } catch {
        if (active) setMqttStatus('unavailable');
      }
    };
    void checkMqtt();
    const timer = window.setInterval(checkMqtt, 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  const toggleTheme = () => setTheme(current => current === 'dark' ? 'light' : 'dark');
  const toggleLanguage = () => setLanguage(current => current === 'th' ? 'en' : 'th');
  const searchResults = visibleTabs.filter(item => {
    const query = searchTerm.trim().toLocaleLowerCase();
    return !query || `${t(language, item.key)} ${item.id}`.toLocaleLowerCase().includes(query);
  });

  const openTab = (nextTab: Tab) => {
    if (!visibleTabs.some(item => item.id === nextTab)) return;
    if (nextTab === 'twin' && tab !== 'twin') setTwinView('factory');
    setTab(nextTab);
    if (window.matchMedia(compactSidebarQuery).matches) setSidebarCompact(true);
  };

  const openMenuSearch = () => {
    setSidebarCompact(false);
    setSearchOpen(true);
    searchInputRef.current?.focus();
  };

  const chooseSearchResult = (nextTab: Tab) => {
    openTab(nextTab);
    setSearchTerm('');
    setSearchOpen(false);
    searchInputRef.current?.blur();
    if (window.matchMedia(compactSidebarQuery).matches) sidebarToggleRef.current?.focus();
  };

  const closeSidebar = () => {
    setSearchOpen(false);
    setSidebarCompact(true);
    sidebarToggleRef.current?.focus();
  };

  const signOut = async () => {
    try {
      await api.logout();
    } catch {
      // Clear the local account view even if the server is currently unreachable.
    } finally {
      setUser(null);
      setTab('dashboard');
    }
  };

  const sidebarModeLabel = sidebarCompact
    ? (language === 'th' ? 'ขยายเมนู' : 'Expand sidebar')
    : (language === 'th' ? 'ย่อเป็นไอคอน' : 'Compact sidebar');
  const accountRole = user ? accountRoles[user.role][language] : '';

  const mqttLabel = language === 'th'
    ? ({ connecting: 'กำลังเชื่อมต่อ', connected: 'เชื่อมต่อแล้ว', disconnected: 'ขาดการเชื่อมต่อ', reconnecting: 'กำลังเชื่อมต่อใหม่', unavailable: 'ตรวจสอบสถานะไม่ได้' } as const)[mqttStatus]
    : ({ connecting: 'Connecting', connected: 'Connected', disconnected: 'Disconnected', reconnecting: 'Reconnecting', unavailable: 'Status unavailable' } as const)[mqttStatus];

  return (
    <div className="app-root" data-theme={theme} lang={language}>
      {checking ? <main className="center" role="status">{t(language, 'checkingAccount')}</main> : sessionError ? (
        <main className="center">
          <section className="card" role="alert">
            <h2>{language === 'th' ? 'ตรวจสอบสถานะเข้าสู่ระบบไม่ได้' : 'Could not check your sign-in status'}</h2>
            <p>{language === 'th'
              ? 'ตรวจว่า Backend เปิดอยู่ แล้วกดลองใหม่'
              : 'Check that the backend is running, then try again.'}</p>
            {sessionError.status && <p><code>GET /api/auth/me · HTTP {sessionError.status}</code></p>}
            <button type="button" onClick={() => {
              setChecking(true);
              setSessionError(null);
              setSessionCheckAttempt(attempt => attempt + 1);
            }}>{language === 'th' ? 'ลองใหม่' : 'Try again'}</button>
          </section>
        </main>
      ) : !user ? (
        <Login onLogin={loggedInUser => { setUser(loggedInUser); setTab('dashboard'); }} theme={theme} onToggleTheme={toggleTheme} language={language} onToggleLanguage={toggleLanguage} />
      ) : (
        <div className="shell">
          <aside className="sidebar" data-compact={sidebarCompact}
            aria-label={language === 'th' ? 'แถบเมนูหลัก' : 'Main sidebar'}
            onKeyDown={event => {
              if (event.key === 'Escape' && !sidebarCompact) {
                event.preventDefault();
                if (searchOpen) setSearchOpen(false);
                else closeSidebar();
              }
            }}>
            <div className="sidebar-drawer-heading">
              <SidebarBrand />
            </div>
            <button ref={sidebarToggleRef} type="button" className="sidebar-view-toggle"
              aria-label={sidebarModeLabel} title={sidebarModeLabel} aria-expanded={!sidebarCompact}
              onClick={sidebarCompact ? () => setSidebarCompact(false) : closeSidebar}>
              <svg className="sidebar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m9 5 7 7-7 7" />
              </svg>
            </button>
            <div className="sidebar-search">
              {sidebarCompact ? (
                <button type="button" className="sidebar-search-toggle"
                  aria-label={language === 'th' ? 'ค้นหาเมนู' : 'Search menus'}
                  title={language === 'th' ? 'ค้นหาเมนู' : 'Search menus'}
                  onClick={openMenuSearch}>
                  <SearchIcon />
                </button>
              ) : (
                <div className="app-search" onBlur={event => {
                  if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setSearchOpen(false);
                }}>
                  <SearchIcon />
                  <input
                    ref={searchInputRef}
                    type="search"
                    value={searchTerm}
                    placeholder={language === 'th' ? 'ค้นหาเมนู...' : 'Search menus...'}
                    aria-label={language === 'th' ? 'ค้นหาเมนู' : 'Search menus'}
                    aria-expanded={searchOpen && searchResults.length > 0}
                    aria-controls={searchOpen && searchResults.length > 0 ? 'sidebar-search-results' : undefined}
                    onFocus={() => setSearchOpen(true)}
                    onChange={event => { setSearchTerm(event.target.value); setSearchOpen(true); }}
                    onKeyDown={event => {
                      if (event.key === 'Enter' && searchOpen && searchResults[0]) chooseSearchResult(searchResults[0].id);
                    }}
                  />
                  {searchOpen && searchResults.length > 0 && (
                    <div className="app-search-results" id="sidebar-search-results" role="group"
                      aria-label={language === 'th' ? 'ผลการค้นหา' : 'Search results'}>
                      {searchResults.map(item => (
                        <button key={item.id} type="button" aria-current={tab === item.id ? 'page' : undefined}
                          onClick={() => chooseSearchResult(item.id)}>
                          <MenuIcon name={item.id} />
                          <span>{t(language, item.key)}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
            <div className="sidebar-body">
              <nav aria-label={language === 'th' ? 'เมนูหลัก' : 'Main menu'}
                style={{ '--sidebar-active-row': visibleTabs.findIndex(item => item.id === tab) } as CSSProperties}>
                <span className="sidebar-active-marker" aria-hidden="true" />
                {visibleTabs.map(item => (
                  <button
                    type="button"
                    className={`sidebar-link${tab === item.id ? ' selected' : ''}`}
                    key={item.id}
                    onClick={() => openTab(item.id)}
                    aria-label={t(language, item.key)}
                    title={sidebarCompact ? t(language, item.key) : undefined}
                    aria-current={tab === item.id ? 'page' : undefined}
                  >
                    <MenuIcon name={item.id} />
                    <span className="sidebar-label">{t(language, item.key)}</span>
                    {item.id === 'mqtt' && <span className="sidebar-mqtt-dot" data-state={mqttStatus}
                      title={mqttLabel} aria-hidden="true" />}
                  </button>
                ))}
              </nav>
              <div className="sidebar-footer">
                {sidebarCompact ? <SignOutButton language={language} onClick={signOut} /> : (
                  <div className="sidebar-account" title={user.username}>
                    <span className="sidebar-account-icon"><AccountIcon /></span>
                    <div>
                      <strong>{user.username}</strong>
                      <small>{accountRole}</small>
                    </div>
                  </div>
                )}
              </div>
            </div>
            <div className="sidebar-rail">
              {!sidebarCompact && (
                <>
                  <div className="sidebar-rail-tools" role="group" aria-label={language === 'th' ? 'การแสดงผล' : 'Display settings'}>
                    <ThemeToggle theme={theme} language={language} onToggle={toggleTheme} />
                    <LanguageToggle language={language} onToggle={toggleLanguage} />
                  </div>
                  <SignOutButton language={language} onClick={signOut} />
                </>
              )}
            </div>
          </aside>
          {!sidebarCompact && <button className="sidebar-scrim" type="button" aria-label={language === 'th' ? 'ปิดเมนู' : 'Dismiss sidebar'} tabIndex={-1}
            onClick={closeSidebar} />}
          <div className="app-workspace">
            <div className="app-content-scroll">
              <main className={tab === 'design' ? 'content content-design-mode' : 'content'}>
                {tab === 'design' ? (
                  <DesignMode language={language} theme={theme} onOpenSimulation={canEditDesign ? id => {
                    setSimulationDesignId(id);
                    setTab('simulation');
                  } : undefined} />
                ) : (
                  <>
                    {tab !== 'manual' && tab !== 'dashboard' && tab !== 'mqtt' && (tab !== 'simulation') && <header>
                      <div>
                        {tab !== 'twin' && <small>{t(language, 'systemName')}</small>}
                        <h1>{tab === 'twin' ? 'Digital Twin 3D Model' : t(language, tabs.find(x => x.id === tab)?.key ?? 'dashboard')}</h1>
                      </div>
                    </header>}
                    {tab === 'users' && canViewUsers && <UserManagement language={language} currentUser={user} />}
                    {tab === 'dashboard' && <Dashboard key={user.id} language={language} userId={user.id} mqttStatus={mqttStatus} />}
                    {tab === 'twin' && <DigitalTwin language={language} initialView={twinView} mqttStatus={mqttStatus} theme={theme} />}
                    {tab === 'simulation' && (canEditDesign ? <Simulation language={language} theme={theme} designId={simulationDesignId} onDesignChange={setSimulationDesignId} /> : <p>{t(language, 'adminOnly')}</p>)}
                    {tab === 'mqtt' && <Mqtt language={language} status={mqttStatus} statusLabel={mqttLabel} />}
                    {tab === 'manual' && <SystemManual language={language} onOpenPage={openTab} canSimulate={canEditDesign} onViewEquipment={equipment => {
                      setTwinView(equipment);
                      setTab('twin');
                    }} />}
                  </>
                )}
              </main>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
