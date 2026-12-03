import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { IconLock, IconRankupMark } from './Icons';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

interface AuthGateProps {
  children: (session: Session, onSignOut: () => Promise<void>) => ReactNode;
}

export function AuthGate({ children }: AuthGateProps) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  async function handleSignIn(e: FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setSubmitting(true);
    setErrorMsg(null);

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      setErrorMsg(error.message);
    }
    setSubmitting(false);
  }

  async function handleSignOut() {
    if (!supabase) return;
    await supabase.auth.signOut();
  }

  if (!isSupabaseConfigured || !supabase) {
    return (
      <div className="auth-shell">
        <div className="auth-panel">
          <div className="auth-brand">
            <span className="brand-icon-wrap">
              <IconRankupMark size={15} />
            </span>
            <span className="auth-title">Rankup</span>
          </div>
          <p className="auth-copy">
            Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local, then restart Vite.
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="auth-shell">
        <div className="auth-panel">
          <p className="auth-copy" style={{ marginBottom: 0 }}>
            Checking your session...
          </p>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="auth-shell">
        <form className="auth-panel" onSubmit={handleSignIn}>
          <div className="auth-brand">
            <span className="brand-icon-wrap">
              <IconRankupMark size={15} />
            </span>
            <span className="auth-title">Rankup</span>
            <span className="auth-lock">
              <IconLock size={14} />
            </span>
          </div>

          <p className="auth-copy">Private Squad Campus. Sign in with your account to enter.</p>

          <label className="auth-field">
            <span className="auth-label">Email</span>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@domain.com"
              className="auth-input"
            />
          </label>

          <label className="auth-field">
            <span className="auth-label">Password</span>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="auth-input"
            />
          </label>

          {errorMsg && (
            <div className="auth-error" role="alert">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            className="btn btn--primary"
            style={{ width: '100%', padding: '11px 16px', marginTop: 4 }}
            disabled={submitting}
          >
            {submitting ? 'Signing in...' : 'Enter Campus'}
          </button>
        </form>
      </div>
    );
  }

  return <>{children(session, handleSignOut)}</>;
}
