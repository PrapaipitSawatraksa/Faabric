import './user-management.css';
import { ThemedOptionMenu } from '../dashboard/DashboardSystemMenu';
import { useEffect, useRef, useState } from 'react';
import { api, ApiError } from '../../shared/api';
import { accountRoles, roleOptions } from '../../shared/accountRoles';
import type { Language } from '../../shared/i18n';
import type { AppUser, ManagedUser, Role } from '../../shared/types';

export function UserManagement({ currentUser, language }: { currentUser: AppUser; language: Language }) {
  const thai = language === 'th';
  const isAdmin = currentUser.role === 'admin';
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<Role | ''>('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [users, setUsers] = useState<ManagedUser[]>();
  const [draftRoles, setDraftRoles] = useState<Partial<Record<string, Role>>>({});
  const [pending, setPending] = useState('');
  const [error, setError] = useState(false);
  const [saved, setSaved] = useState(false);

  const dialog = useRef<HTMLDialogElement>(null);
  const [action, setAction] = useState<{ user: ManagedUser; mode: 'deactivate' | 'permanent' }>();
  const [actionError, setActionError] = useState('');
  const [actionNotice, setActionNotice] = useState('');

  function confirmAction(user: ManagedUser, mode: 'deactivate' | 'permanent') {
    setAction({ user, mode });
    setActionError('');
    setActionNotice('');
  }

  useEffect(() => {
    if (action && !dialog.current?.open) dialog.current?.showModal();
  }, [action]);

  async function removeUser() {
    if (!action || pending) return;
    setPending(action.user.id);
    setActionError('');
    try {
      await api.removeUser(action.user.id, action.mode);
      const deactivated = action.mode === 'deactivate';
      setUsers(current => deactivated
        ? current?.map(user => user.id === action.user.id
          ? { ...user, active: false, online: false, requestedRole: null }
          : user)
        : current?.filter(user => user.id !== action.user.id));
      setActionNotice(deactivated
        ? (thai ? 'ปิดบัญชีแล้ว' : 'Account deactivated.')
        : (thai ? 'ลบบัญชีแล้ว' : 'Account deleted.'));
      dialog.current?.close();
    } catch (cause) {
      setActionError(cause instanceof ApiError && cause.status === 409
        ? (thai ? 'บัญชีนี้ยังมีโปรเจกต์อยู่ ให้เก็บหรือโอนโปรเจกต์ก่อนลบบัญชี หรือเลือกปิดบัญชีไว้' :
          'This account owns projects. Preserve or transfer them before deleting the account, or deactivate it.')
        : (thai ? 'ดำเนินการไม่สำเร็จ' : 'Could not update the account.'));
    } finally {
      setPending('');
    }
  }

  useEffect(() => {
    let active = true;
    let loading = false;
    async function refresh() {
      if (loading) return;
      loading = true;
      try {
        const result = await api.users();
        if (active) {
          setUsers(result.users);
          setError(false);
        }
      } catch {
        if (active) setError(true);
      } finally {
        loading = false;
      }
    }
    void refresh();
    const timer = window.setInterval(() => void refresh(), 10000);
    return () => { active = false; window.clearInterval(timer); };
  }, [currentUser.id, currentUser.role, refreshKey]);

  async function changeRole(id: string, role: Role) {
    setPending(id);
    setError(false);
    setSaved(false);
    try {
      const { user } = await api.setUserRole(id, role);
      setUsers(current => current?.map(entry => entry.id === user.id ? user : entry));
      setDraftRoles(current => ({ ...current, [id]: undefined }));
      setSaved(true);
    } catch {
      setError(true);
    } finally {
      setPending('');
    }
  }

  const staffRoles = ['user', 'engineering', 'qc'];
  const positionOptions = roleOptions.map(role => ({ value: role, label: accountRoles[role][language] }));
  const visibleUsers = users?.filter(user =>
    user.username.toLowerCase().includes(search.trim().toLowerCase()) &&
    (!roleFilter || (user.requestedRole ?? user.role) === roleFilter),
  );

  return <section className="accounts-panel" aria-labelledby="accounts-title">
    <header className="accounts-header">
      <div>
        <h2 id="accounts-title">{thai ? 'จัดการผู้ใช้' : 'User management'}</h2>
        <p>{thai ? 'กำหนดสิทธิ์ ตรวจสอบสถานะ และจัดการบัญชีผู้ใช้' : 'Manage accounts, access and connection status.'}</p>
      </div>
      <div className="accounts-presence">
        <span className="accounts-dot online" />
        <span>{thai ? 'ออนไลน์เมื่อเว็บติดต่อเซิร์ฟเวอร์ใน 45 วินาทีล่าสุด' : 'Online when the app contacted the server in the last 45 seconds'}</span>
        <button type="button" aria-label={thai ? 'รีเฟรชรายการ' : 'Refresh accounts'}
          onClick={() => setRefreshKey(value => value + 1)}>↻</button>
      </div>
    </header>
    {users && <div className="accounts-stats">
      <span>{thai ? 'ผู้ใช้งานทั้งหมด' : 'Total users'} <strong>{users.length}</strong></span>
      <span>{thai ? 'ออนไลน์ขณะนี้' : 'Online'} <strong>{users.filter(user => user.online).length}</strong></span>
      {isAdmin && <span>{thai ? 'ผู้ดูแลระบบ' : 'System admins'} <strong>{users.filter(user => user.role === 'admin').length}</strong></span>}
    </div>}
    <div className="accounts-filters">
      <input type="search" aria-label={thai ? 'ค้นหาชื่อผู้ใช้' : 'Search usernames'}
        placeholder={thai ? 'ค้นหาชื่อผู้ใช้...' : 'Search usernames...'} value={search} onChange={event => setSearch(event.target.value)} />
      <ThemedOptionMenu<Role | ''> label={thai ? 'กรองตามตำแหน่ง' : 'Filter by role'}
        value={roleFilter} onChange={setRoleFilter}
        options={[{ value: '', label: thai ? 'ทุกตำแหน่งสิทธิ์' : 'All roles' },
          ...positionOptions.filter(({ value }) => isAdmin || (value !== 'admin' && value !== 'plant_admin'))]} />
    </div>
    {error && <p role="alert">{thai ? 'โหลดข้อมูลหรือบันทึกสิทธิ์ไม่สำเร็จ' : 'Could not load users or save permissions.'}</p>}
    {saved && <p role="status">{thai ? 'บันทึกสิทธิ์แล้ว' : 'Permissions saved.'}</p>}
    {!users && !error && <p role="status">{thai ? 'กำลังโหลดบัญชี…' : 'Loading accounts…'}</p>}
    {users?.length === 0 && !error && <p>{thai ? 'ยังไม่มีบัญชีที่คุณจัดการได้' : 'There are no accounts you can manage yet.'}</p>}
    {!!users?.length && visibleUsers?.length === 0 && <p>{thai ? 'ไม่พบบัญชีที่ตรงกับตัวกรอง' : 'No accounts match these filters.'}</p>}
    {visibleUsers?.map(user => {
      const protectedAccount = user.role === 'admin' || user.username.toLowerCase() === 'faabricadmin';
      const canEdit = !protectedAccount && user.id !== currentUser.id &&
        (isAdmin || (currentUser.role === 'plant_admin' && staffRoles.includes(user.role) &&
          (!user.requestedRole || staffRoles.includes(user.requestedRole))));
      return <article className="accounts-card" key={user.id}>
      <div className="accounts-identity">
      <span className={user.role === 'admin' ? 'accounts-avatar admin' : 'accounts-avatar'} aria-hidden="true">
        {user.username.slice(0, 2).toUpperCase()}
      </span>
      <div>
      <h3>{user.username}{user.id === currentUser.id && <span className="accounts-self">{thai ? 'คุณ' : 'You'}</span>}</h3>
      <p className="accounts-role">{user.active ? accountRoles[user.role][language] : user.requestedRole
        ? (thai ? 'รออนุมัติ · ' : 'Pending · ') + accountRoles[user.requestedRole][language]
        : (thai ? 'บัญชีปิดใช้งาน' : 'Inactive account')}</p>
      <p className="accounts-seen">
        <span className={user.online ? 'accounts-dot online' : 'accounts-dot'} />
        {user.online ? (thai ? 'ออนไลน์' : 'Online') : (thai ? 'ออฟไลน์' : 'Offline')}
        {' · '}{thai ? 'ล่าสุด ' : 'Last seen '}
        {user.lastSeenAt ? new Date(user.lastSeenAt).toLocaleString(thai ? 'th-TH' : 'en-GB') : '—'}
      </p>
      </div>
      {protectedAccount && <span className="accounts-protected">{thai ? 'บัญชีผู้ดูแลหลัก (ได้รับการปกป้อง)' : 'Protected system administrator'}</span>}
      </div>
      <div className="accounts-actions">
      {canEdit && user.active && <form onSubmit={event => {
        event.preventDefault();
        const role = draftRoles[user.id];
        if (role && role !== user.role) void changeRole(user.id, role);
      }}>
        <div className="accounts-role-control">
          <span>{thai ? 'สิทธิ์' : 'Role'}</span>
          <ThemedOptionMenu label={(thai ? 'สิทธิ์ของ ' : 'Role for ') + user.username}
            value={draftRoles[user.id] ?? user.role} options={positionOptions.filter(({ value }) => value !== 'admin' && (isAdmin || staffRoles.includes(value)))} disabled={!!pending}
            onChange={role => setDraftRoles(current => ({ ...current, [user.id]: role }))} />
        </div>
        <button className="accounts-primary" type="submit" disabled={!!pending || !draftRoles[user.id] || draftRoles[user.id] === user.role}>
          {thai ? 'บันทึกตำแหน่ง' : 'Save role'}
        </button>
      </form>}
      {canEdit && !user.active && user.requestedRole && user.requestedRole !== 'admin' && <button type="button" disabled={!!pending} onClick={() => {
        if (user.requestedRole) void changeRole(user.id, user.requestedRole);
      }}>{thai ? 'อนุมัติตำแหน่งที่ขอ' : 'Approve requested position'}</button>}
      {canEdit && <>
        {(user.active || user.requestedRole) && <button type="button" disabled={!!pending}
          className="accounts-deactivate" onClick={() => confirmAction(user, 'deactivate')}>{thai ? 'ปิดบัญชี' : 'Deactivate'}</button>}
        <button type="button" disabled={!!pending}
          className="accounts-delete" onClick={() => confirmAction(user, 'permanent')}>{thai ? 'ลบบัญชี' : 'Delete account'}</button>
      </>}
      </div>
    </article>;
    })}
    {actionNotice && <p role="status">{actionNotice}</p>}
    <dialog className="accounts-dialog" ref={dialog} onClose={() => setAction(undefined)} aria-labelledby="account-action-title" onCancel={event => {
      if (pending) event.preventDefault();
    }}>
      {action && <>
        <h3 id="account-action-title">{action.mode === 'permanent'
          ? (thai ? 'ลบบัญชีถาวร' : 'Delete account permanently')
          : (thai ? 'ปิดบัญชี' : 'Deactivate account')}</h3>
        <p>{thai ? 'ยืนยันการดำเนินการกับบัญชี' : 'Confirm this action for'} <strong>{action.user.username}</strong>?</p>
        {actionError && <p role="alert">{actionError}</p>}
        <div className="accounts-dialog-actions">
          <button type="button" autoFocus disabled={!!pending} onClick={() => dialog.current?.close()}>No</button>
          <button className="accounts-dialog-confirm" type="button" disabled={!!pending} onClick={() => void removeUser()}>Yes</button>
        </div>
      </>}
    </dialog>
  </section>;
}
