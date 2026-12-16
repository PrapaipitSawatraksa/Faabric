import { useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import type { Language } from '../../shared/i18n';
import { dashboardSystemNames, type DashboardSystem } from './dashboardLayouts';

export type SystemFilter = DashboardSystem | 'all';
export const dashboardSystems = Object.keys(dashboardSystemNames) as DashboardSystem[];

function SystemMenuIcon({ path }: { path: string }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={path} /></svg>;
}

export function DashboardSystemMenu<Value extends SystemFilter>({ value, options, onChange, label, language, toolbar = false }: {
  value: Value;
  options: readonly Value[];
  onChange: (value: Value) => void;
  label: string;
  language: Language;
  toolbar?: boolean;
}) {
  const labels = { all: language === 'th' ? 'ทุกระบบ' : 'All Systems', ...dashboardSystemNames };
  return <ThemedOptionMenu value={value} options={options.map(option => ({ value: option, label: labels[option] }))}
    label={label} onChange={onChange} toolbar={toolbar} />;
}

export function ThemedOptionMenu<Value extends string>({ value, options, onChange, label, toolbar = false, fallback, onOpen, disabled = false }: {
  value: Value;
  options: readonly { value: Value; label: string }[];
  onChange: (value: Value) => void;
  label: string;
  toolbar?: boolean;
  fallback?: string;
  onOpen?: () => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const selectedLabel = options.find(option => option.value === value)?.label ?? fallback ?? label;

  useEffect(() => {
    if (!open) return;
    const menu = menuRef.current;
    (menu?.querySelector<HTMLButtonElement>('[aria-checked="true"]') ?? menu?.querySelector('button'))?.focus();
    function onClickOutside(event: PointerEvent) {
      if (event.target instanceof Node && !containerRef.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener('pointerdown', onClickOutside);
    return () => document.removeEventListener('pointerdown', onClickOutside);
  }, [open]);

  function closeAndFocus() {
    setOpen(false);
    triggerRef.current?.focus();
  }

  function openMenu() {
    if (open) return;
    onOpen?.();
    setOpen(true);
  }

  function navigate(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeAndFocus();
      return;
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const items = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button'));
    const index = items.indexOf(document.activeElement as HTMLButtonElement);
    const step = event.key === 'ArrowUp' ? -1 : 1;
    const next = event.key === 'Home' ? 0
      : event.key === 'End' ? items.length - 1
      : (index + step + items.length) % items.length;
    items[next]?.focus();
  }

  return <div className={toolbar ? "dashboard-system dashboard-system--toolbar" : "dashboard-system"} ref={containerRef} onBlur={event => {
    if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  }}>
    <button type="button" className="dashboard-system-trigger" ref={triggerRef}
      aria-label={`${label}: ${selectedLabel}`} aria-haspopup="menu" aria-expanded={open} disabled={disabled}
      aria-controls={open ? menuId : undefined} onClick={() => open ? setOpen(false) : openMenu()}
      onKeyDown={event => {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault();
          openMenu();
        }
      }}>
      <span title={selectedLabel}>{selectedLabel}</span>
      <SystemMenuIcon path="m9 6 6 6-6 6" />
    </button>
    {open && <div className="dashboard-system-menu" id={menuId} ref={menuRef}
      role="menu" aria-label={label} onKeyDown={navigate}>
      {options.map(option => <button type="button" key={option.value} role="menuitemradio"
        aria-checked={option.value === value} tabIndex={-1} onClick={() => {
          if (option.value !== value) onChange(option.value);
          closeAndFocus();
        }}>
        <span title={option.label}>{option.label}</span>
        {option.value === value && <SystemMenuIcon path="m5 12 4 4 10-10" />}
      </button>)}
    </div>}
  </div>;
}
