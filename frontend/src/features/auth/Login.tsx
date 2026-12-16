import { useRef, useState, type FormEvent } from "react";
import { accountRoles, roleOptions, type Role } from "../../shared/accountRoles";
import { api, ApiError } from "../../shared/api";
import type { AppUser } from "../../shared/types";
import { ThemeToggle, type Theme } from "../../shared/ThemeToggle";
import { LanguageToggle } from "../../shared/LanguageToggle";
import { t, type Language } from "../../shared/i18n";
import "./login-glass.css";
import { GoogleSignIn } from "./GoogleSignIn";

const rememberedUsernameKey = "faabric-remembered-username";
const waveOffsets = Array.from({ length: 9 }, (_, index) => index);

function readRememberedUsername() {
  try {
    return localStorage.getItem(rememberedUsernameKey) ?? "";
  } catch {
    return "";
  }
}

function rememberUsername(username: string) {
  try {
    if (username) localStorage.setItem(rememberedUsernameKey, username);
    else localStorage.removeItem(rememberedUsernameKey);
  } catch {
    // The sign-in flow still works when browser storage is unavailable.
  }
}

function LoginBackground() {
  return (
    <div className="glass-login-background" aria-hidden="true">
      <svg className="glass-login-waves" viewBox="0 0 1440 900" preserveAspectRatio="none" fill="none">
        <defs>
          <linearGradient id="login-wave-purple" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop stopColor="#a63ed0" stopOpacity=".85" />
            <stop offset=".55" stopColor="#6366f1" stopOpacity=".48" />
            <stop offset="1" stopColor="#00e5ff" stopOpacity=".12" />
          </linearGradient>
          <linearGradient id="login-wave-blue">
            <stop stopColor="#6366f1" stopOpacity=".14" />
            <stop offset=".5" stopColor="#00c8ff" stopOpacity=".55" />
            <stop offset="1" stopColor="#00e5ff" stopOpacity=".85" />
          </linearGradient>
        </defs>
        {waveOffsets.map((index) => {
          const x = 5 * index;
          const y = 14 * index;
          return (
            <g key={index}>
              <path stroke="url(#login-wave-purple)"
                d={`M-80 ${680 + y} C ${120 + x} ${790 + y}, ${260 + x} ${500 + y}, ${460 + x} ${560 + y} S ${740 + x} ${420 + y}, ${920 + x} ${450 + y}`} />
              <path stroke="url(#login-wave-blue)" transform={`translate(${x} ${y})`}
                d="M620 480 C820 510 960 390 1120 310 S1360 280 1520 350" />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function LoginBrand({ theme }: { theme: Theme }) {
  const logo = theme === "light" ? "Faabric_light_logo.png" : "Faabric_dark_logo.png";
  return (
    <div className="glass-login-brand">
      <svg viewBox="64 8 132 88" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="login-mark-cyan" x1="88" y1="12" x2="126" y2="92" gradientUnits="userSpaceOnUse">
            <stop stopColor="#00e5ff" />
            <stop offset=".52" stopColor="#059ad8" />
            <stop offset="1" stopColor="#58d0ed" />
          </linearGradient>
          <linearGradient id="login-mark-violet" x1="168" y1="62" x2="135" y2="10" gradientUnits="userSpaceOnUse">
            <stop stopColor="#9327f3" />
            <stop offset=".5" stopColor="#5631f5" />
            <stop offset="1" stopColor="#ab54fa" />
          </linearGradient>
        </defs>
        <circle cx="72" cy="53" r="5.5" fill="#0a88cf" />
        <circle cx="188" cy="53" r="5.5" fill="#8138f3" />
        <path d="M124 12 94 31Q88 35 94 39L124 56V44L104 33 124 21ZM124 46 94 65Q88 69 94 73L124 92V80L104 68 124 57Z" fill="url(#login-mark-cyan)" />
        <path d="M92 34Q92 39 97 41L124 56V44L97 29Q92 31 92 34Z" fill="#1461bb" />
        <path d="M136 12 166 31Q172 35 166 39L136 56V44L156 33 136 21ZM136 46 166 65Q172 69 166 73L136 92V80L156 68 136 57Z" fill="url(#login-mark-violet)" />
        <path d="M168 34Q168 39 163 41L136 56V44L163 29Q168 31 168 34Z" fill="#6f32ef" />
      </svg>
      <img src={`/assets/${logo}`} alt="FAABRIC" width="500" height="43" />
    </div>
  );
}

function EyeIcon({ visible }: { visible: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M2.2 12s3.5-6.2 9.8-6.2 9.8 6.2 9.8 6.2-3.5 6.2-9.8 6.2S2.2 12 2.2 12Z" />
      <circle cx="12" cy="12" r="2.8" />
      {visible && <path d="m4 4 16 16" />}
    </svg>
  );
}

export function Login({
  onLogin,
  theme,
  onToggleTheme,
  language,
  onToggleLanguage,
}: {
  onLogin: (user: AppUser) => void;
  theme: Theme;
  onToggleTheme: () => void;
  language: Language;
  onToggleLanguage: () => void;
}) {
  const [username, setUsername] = useState(readRememberedUsername);
  const [remember, setRemember] = useState(() => Boolean(username));
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [registering, setRegistering] = useState(false);
  const [requestedRole, setRequestedRole] = useState<Role | "">("");
  const [confirmation, setConfirmation] = useState("");
  const [notice, setNotice] = useState("");
  const [duplicateUsername, setDuplicateUsername] = useState(false);
  const [error, setError] = useState("");
  const helpDialog = useRef<HTMLDialogElement>(null);
  const usernameField = useRef<HTMLInputElement>(null);
  const thai = language === "th";

  function switchMode(next: boolean) {
    if (next === registering) return;
    setRegistering(next);
    setDuplicateUsername(false);
    setPassword("");
    setConfirmation("");
    setRequestedRole("");
    setShowPassword(false);
    setError("");
    setNotice("");
  }

  async function submitGoogle(credential: string) {
    if (isSubmitting) return;
    setError("");
    setNotice("");
    if (registering && (!/^[A-Za-z0-9_.-]{3,32}$/.test(username.trim()) || !requestedRole)) {
      setError(thai ? "กรอกชื่อผู้ใช้และเลือกตำแหน่งก่อนสมัครด้วย Google" : "Enter a username and choose a position before signing up with Google.");
      return;
    }
    setIsSubmitting(true);
    try {
      const response = await fetch('/api/auth/google', {
        method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credential, register: registering, username, requestedRole }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || (thai ? "เข้าสู่ระบบด้วย Google ไม่สำเร็จ" : "Google Sign-In failed."));
      if (result.user) onLogin(result.user);
      else if (result.pending) {
        switchMode(false);
        setNotice(thai ? "สมัครแล้ว กรุณารอผู้ดูแลอนุมัติบัญชี" : "Registration complete. Wait for administrator approval.");
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Google Sign-In failed.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;
    const accountName = username.trim();
    if (!accountName) {
      setError(thai ? "กรุณากรอกชื่อผู้ใช้" : "Please enter your username.");
      usernameField.current?.focus();
      return;
    }

    if (registering && !requestedRole) {
      setError(thai ? "กรุณาเลือกตำแหน่ง" : "Please choose your position.");
      return;
    }
    if (registering && password !== confirmation) {
      setError(thai ? "รหัสผ่านทั้งสองช่องไม่ตรงกัน" : "Passwords do not match.");
      return;
    }

    setError("");
    setNotice("");
    setIsSubmitting(true);
    try {
      if (registering && requestedRole) {
        await api.register(accountName, password, requestedRole);
        setRegistering(false);
        setPassword("");
        setConfirmation("");
        setNotice(thai ? "ส่งคำขอแล้ว เข้าสู่ระบบได้หลังผู้ดูแลอนุมัติ" : "Request submitted. You can sign in after approval.");
        return;
      }
      const { user } = await api.login(accountName, password);
      if (remember) rememberUsername(user.username);
      onLogin(user);
    } catch (cause) {
      if (registering && cause instanceof ApiError && cause.status === 409) {
        setDuplicateUsername(true);
      } else if (registering && cause instanceof ApiError && cause.status === 400) {
        setError(thai ? "ตรวจรูปแบบชื่อผู้ใช้และความยาวรหัสผ่าน" : "Check the username format and password length.");
      } else if (cause instanceof ApiError && cause.status === 403) {
        setError(thai ? "บัญชียังไม่พร้อมใช้งาน กรุณาตรวจสอบกับผู้ดูแล" : "Account unavailable. Please check with your administrator.");
      } else setError(cause instanceof ApiError && cause.status === 401
        ? (thai ? "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง" : "Incorrect username or password.")
        : t(language, "loginError"));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="glass-login">
      <LoginBackground />
      <div className="glass-login-preferences">
        <LanguageToggle language={language} onToggle={onToggleLanguage} />
        <ThemeToggle theme={theme} language={language} onToggle={onToggleTheme} />
      </div>

      <section className="glass-login-card" aria-labelledby="glass-login-title" data-registering={registering}>
        <LoginBrand theme={theme} />

        <div className="glass-login-mode" role="group" aria-label={thai ? "เข้าใช้งานบัญชี" : "Account access"}>
          <button type="button" aria-pressed={!registering} disabled={isSubmitting}
            onClick={() => switchMode(false)}>{thai ? "เข้าสู่ระบบ" : "Sign in"}</button>
          <button type="button" aria-pressed={registering} disabled={isSubmitting}
            onClick={() => switchMode(true)}>{thai ? "สมัครสมาชิก" : "Register"}</button>
        </div>

        <div className="glass-login-heading">
          <h1 id="glass-login-title">{registering ? (thai ? "สมัครสมาชิก" : "Register") : (thai ? "ยินดีต้อนรับกลับ" : "Welcome Back")}</h1>
          {!registering && <p>{thai ? "กรุณาเข้าสู่ระบบด้วยบัญชีของคุณ" : "Please log in to your account"}</p>}
        </div>

        <form className="glass-login-form" onSubmit={submit} onChange={() => setError("")}>
          {notice && <p role="status">{notice}</p>}
          {error && <p className="glass-login-error" role="alert">{error}</p>}

          <div className="glass-login-field">
            <svg className="glass-login-field-icon" viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="7" r="3.75" />
              <path d="M4.5 20a7.5 7.5 0 0 1 15 0 18 18 0 0 1-15 0Z" />
            </svg>
            <input
              ref={usernameField}
              name="username"
              autoComplete="username"
              pattern={registering ? "[A-Za-z0-9_.\\-]{3,32}" : undefined}
              autoCapitalize="none"
              spellCheck={false}
              aria-label={t(language, "username")}
              placeholder={t(language, "username")}
              value={username}
              aria-invalid={duplicateUsername || undefined}
              aria-describedby={duplicateUsername ? "login-username-error" : undefined}
              onChange={(event) => {
                setUsername(event.target.value);
                setDuplicateUsername(false);
              }}
              disabled={isSubmitting}
              required
            />
          </div>

          {duplicateUsername && <p className="glass-login-inline-error" id="login-username-error" role="alert">
            {thai ? "ชื่อผู้ใช้นี้ถูกใช้แล้ว กรุณาเลือกชื่ออื่น" : "This username is already taken. Choose another."}
          </p>}
          {registering && <p id="login-password-hint" className="glass-login-password-hint">
            {thai ? "รหัสผ่านอย่างน้อย 8 ตัวอักษร" : "Password: at least 8 characters."}
          </p>}
          <div className="glass-login-field">
            <svg className="glass-login-field-icon" viewBox="0 0 24 24" aria-hidden="true">
              <rect x="4.5" y="10.5" width="15" height="11.25" rx="2.25" />
              <path d="M7.5 10.5V6.75a4.5 4.5 0 1 1 9 0v3.75" />
            </svg>
            <input
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete={registering ? "new-password" : "current-password"}
              minLength={registering ? 8 : undefined}
              aria-describedby={registering ? "login-password-hint" : undefined}
              aria-label={t(language, "password")}
              placeholder={t(language, "password")}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={isSubmitting}
              required
            />
            <button className="glass-login-eye" type="button"
              aria-label={t(language, showPassword ? "hidePassword" : "showPassword")}
              onClick={() => setShowPassword((value) => !value)}>
              <EyeIcon visible={showPassword} />
            </button>
          </div>

          {registering ? <div className="glass-login-field">
            <svg className="glass-login-field-icon" viewBox="0 0 24 24" aria-hidden="true">
              <rect x="4.5" y="10.5" width="15" height="11.25" rx="2.25" />
              <path d="M7.5 10.5V6.75a4.5 4.5 0 1 1 9 0v3.75m-7 5 2 2 3-3" />
            </svg>
            <input type="password" autoComplete="new-password" name="confirmation" required
              aria-label={thai ? "ยืนยันรหัสผ่าน" : "Confirm password"}
              placeholder={thai ? "ยืนยันรหัสผ่าน" : "Confirm password"}
              value={confirmation} onChange={event => setConfirmation(event.target.value)} disabled={isSubmitting} />
          </div> : <div className="glass-login-options">
            <label>
              <input type="checkbox" checked={remember} disabled={isSubmitting} onChange={(event) => {
                setRemember(event.target.checked);
                if (!event.target.checked) rememberUsername("");
              }} />
              {thai ? "จำชื่อผู้ใช้" : "Remember username"}
            </label>
            <button className="glass-login-link" type="button" aria-haspopup="dialog"
              onClick={() => helpDialog.current?.showModal()}>
              {thai ? "ลืมรหัสผ่าน?" : "Forgot Password?"}
            </button>
          </div>}

          {registering && <fieldset className="glass-login-position" disabled={isSubmitting}>
            <legend>{thai ? "เลือกตำแหน่งที่สมัคร" : "Choose your position"}</legend>
            <div className="glass-login-position-options">
              {roleOptions.filter(role => role !== "admin").map(role => <label key={role} data-selected={requestedRole === role}>
              <input type="radio" name="position" required checked={requestedRole === role}
                onChange={() => setRequestedRole(role)} />
              <span>{accountRoles[role][language]}</span>
              </label>)}
            </div>
          </fieldset>}
          <button className="glass-login-submit" type="submit" disabled={isSubmitting}>
            {isSubmitting && <span className="glass-login-spinner" aria-hidden="true" />}
            {isSubmitting ? t(language, "submitting") : (registering ? (thai ? "สร้างบัญชี" : "Create account") : (thai ? t(language, "signIn") : "Login"))}
          </button>
        </form>
        <GoogleSignIn theme={theme} register={registering} onCredential={credential => void submitGoogle(credential)}
          onError={() => setError(thai ? "โหลด Google Sign-In ไม่สำเร็จ" : "Google Sign-In could not be loaded.")} />
      </section>

      <dialog className="glass-login-card glass-login-help" ref={helpDialog} aria-labelledby="glass-login-help-title">
        <h2 id="glass-login-help-title">{thai ? "ลืมรหัสผ่าน?" : "Forgot your password?"}</h2>
        <p>{thai
          ? "ติดต่อผู้ดูแลระบบ FAABRIC พร้อมแจ้งชื่อผู้ใช้ เพื่อขอรีเซ็ตรหัสผ่าน"
          : "Contact your FAABRIC administrator with your username to request a password reset."}</p>
        <form method="dialog">
          <button className="glass-login-submit" type="submit">{thai ? "ปิด" : "Close"}</button>
        </form>
      </dialog>
    </main>
  );
}
