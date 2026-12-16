import { useEffect, useRef } from 'react';

type GoogleIdentity = {
  initialize(options: { client_id: string; callback: (response: { credential: string }) => void }): void;
  renderButton(element: HTMLElement, options: { theme: string; size: string; text: string; shape: string; width: number }): void;
};
let loading: Promise<GoogleIdentity> | undefined;

function loadIdentity() {
  return loading ??= new Promise<GoogleIdentity>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.onload = () => {
      const identity = (window as Window & { google?: { accounts: { id: GoogleIdentity } } }).google?.accounts.id;
      if (identity) resolve(identity);
      else reject(new Error('Google Sign-In could not be loaded.'));
    };
    script.onerror = () => reject(new Error('Google Sign-In could not be loaded.'));
    document.head.append(script);
  });
}

export function GoogleSignIn({ register, theme, onCredential, onError }: {
  register: boolean;
  theme: 'light' | 'dark';
  onCredential: (credential: string) => void;
  onError: () => void;
}) {
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim();
  const host = useRef<HTMLDivElement>(null);
  const handlers = useRef({ onCredential, onError });
  handlers.current = { onCredential, onError };
  useEffect(() => {
    if (!clientId || !host.current) return;
    const element = host.current;
    let active = true;
    let observer: ResizeObserver | undefined;
    void loadIdentity().then(identity => {
      if (!active) return;
      identity.initialize({ client_id: clientId, callback: ({ credential }) => {
        if (active) handlers.current.onCredential(credential);
      } });
      let renderedWidth = 0;
      const render = () => {
        const width = Math.min(400, Math.floor(element.clientWidth));
        if (!width || width === renderedWidth) return;
        renderedWidth = width;
        element.replaceChildren();
        identity.renderButton(element, {
          theme: theme === 'dark' ? 'filled_black' : 'outline',
          size: 'large',
          shape: 'pill',
          width,
          text: register ? 'signup_with' : 'signin_with',
        });
      };
      render();
      observer = new ResizeObserver(render);
      observer.observe(element);
    }).catch(() => { if (active) handlers.current.onError(); });
    return () => { active = false; observer?.disconnect(); element.replaceChildren(); };
  }, [clientId, register, theme]);
  return clientId ? <div ref={host} className="glass-login-google" /> : null;
}
