import React, { useEffect, useState } from 'react';
import { appLocks, SessionSchema, type UserSession } from '@korastock/shared';
import { Eye, EyeOff, Package } from 'lucide-react';
import { callRpc, registerUnauthorizedHandler } from './api/supabaseClient';
import { syncOfflineQueue } from './api/offlineSync';
import { AppShell } from './components/AppShell';
import { getT } from './i18n';
import { useAppStore } from './stores/useAppStore';

export const App: React.FC = () => {
  const { session, theme, lang, setSession, logout, toggleLang, toggleTheme, refreshOfflineCount } = useAppStore();
  const t = getT(lang);

  const [authMode, setAuthMode] = useState<'EMAIL' | 'PIN'>('EMAIL');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [orgCode, setOrgCode] = useState('');
  const [pin, setPin] = useState('');
  const [showSecret, setShowSecret] = useState(false);
  const [errMsg, setErrMsg] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.lang = lang;
  }, [theme, lang]);

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      logout();
    });
  }, [logout]);

  useEffect(() => {
    if (!session?.token || !session.user.id) return;
    const onOnline = () => {
      syncOfflineQueue(session.token, session.user.id).then(() => refreshOfflineCount());
    };
    window.addEventListener('online', onOnline);
    refreshOfflineCount();
    return () => window.removeEventListener('online', onOnline);
  }, [session?.token, session?.user.id, refreshOfflineCount]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrMsg('');
    await appLocks.run('auth_login', async () => {
      setLoading(true);
      try {
        const rawRes =
          authMode === 'EMAIL'
            ? await callRpc('rpc_login_email', { p_email: email.trim().toLowerCase(), p_password: password })
            : await callRpc('rpc_login', { p_org_code: orgCode.trim().toUpperCase(), p_pin: pin.trim() });

        const parsed = SessionSchema.safeParse(rawRes);
        if (!parsed.success || !parsed.data.success) {
          setErrMsg(String((rawRes as Record<string, unknown>)?.error || 'INVALID_CREDENTIALS'));
          return;
        }
        setSession(parsed.data as UserSession);
      } catch (err) {
        setErrMsg(String((err as Error)?.message || 'LOGIN_FAILED'));
      } finally {
        setLoading(false);
      }
    });
  };

  if (session?.token) {
    return <AppShell />;
  }

  return (
    <div className="flex h-full w-full items-center justify-center p-4">
      <form
        onSubmit={handleLogin}
        className="flex w-full max-w-sm flex-col gap-3 rounded-3xl border border-[var(--border-strong)] bg-[var(--surface)] p-6 shadow-2xl"
      >
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-[var(--teal)] bg-teal-500/15 text-[var(--teal)]">
          <Package className="h-7 w-7" />
        </div>
        <h1 className="text-center text-base font-black">{t('loginTitle')}</h1>

        <div className="grid grid-cols-2 gap-1.5">
          {(['EMAIL', 'PIN'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setAuthMode(m)}
              className={`h-9 rounded-xl border text-xs font-black ${
                authMode === m
                  ? 'border-[var(--teal)] bg-teal-500/20 text-teal-300'
                  : 'border-[var(--border-strong)] bg-[var(--surface-deep)] text-[var(--muted)]'
              }`}
            >
              {m === 'EMAIL' ? t('authEmail') : t('authPin')}
            </button>
          ))}
        </div>

        {authMode === 'EMAIL' ? (
          <>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t('emailPh')}
              className="h-11 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-deep)] px-3 text-sm font-bold outline-none focus:border-[var(--teal)]"
            />
            <div className="relative">
              <input
                type={showSecret ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t('passPh')}
                className="h-11 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-deep)] px-3 pr-10 text-sm font-bold outline-none focus:border-[var(--teal)]"
              />
              <button
                type="button"
                onClick={() => setShowSecret((v) => !v)}
                className="absolute right-2.5 top-3 text-[var(--muted)]"
              >
                {showSecret ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>
          </>
        ) : (
          <>
            <input
              value={orgCode}
              onChange={(e) => setOrgCode(e.target.value.toUpperCase())}
              placeholder={t('orgCodePh')}
              className="h-11 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-deep)] px-3 text-center font-mono text-sm font-black uppercase outline-none focus:border-[var(--teal)]"
            />
            <div className="relative">
              <input
                type={showSecret ? 'text' : 'password'}
                inputMode="numeric"
                maxLength={6}
                required
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder={t('pinPh')}
                className="h-11 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-deep)] px-3 text-center font-mono text-lg tracking-[0.4em] outline-none focus:border-[var(--teal)]"
              />
              <button
                type="button"
                onClick={() => setShowSecret((v) => !v)}
                className="absolute right-2.5 top-3 text-[var(--muted)]"
              >
                {showSecret ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>
          </>
        )}

        {errMsg && (
          <div className="rounded-xl border border-rose-500/50 bg-rose-950/60 px-3 py-2 text-center text-xs font-extrabold text-rose-200">
            {errMsg}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="h-11 rounded-xl bg-teal-500 text-sm font-black text-slate-950 disabled:opacity-50"
        >
          {loading ? '...' : t('signIn')}
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={toggleLang} className="h-9 rounded-xl bg-[var(--border)] text-xs font-black">
            {lang === 'am' ? 'English' : 'አማርኛ'}
          </button>
          <button type="button" onClick={toggleTheme} className="h-9 rounded-xl bg-[var(--border)] text-xs font-black">
            {theme === 'light' ? 'Dark' : 'Light'}
          </button>
        </div>
      </form>
    </div>
  );
};
