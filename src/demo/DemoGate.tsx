import type { ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';

// The demo build swaps this in for the login screen. There's no account and nothing to sign in to.
const visitor = { user: { id: 'demo' } } as Session;

export function AuthGate({ children }: { children: (session: Session, onSignOut: () => Promise<void>) => ReactNode }) {
  return (
    <div className="demo">
      <p className="demo-bar">
        <span><strong>Demo data.</strong> Made-up jobs, example scores.</span>
        <a href="https://www.loom.com/share/699a40975bb6444381f2708fd44fcf4f" target="_blank" rel="noopener noreferrer">Watch it score a real post</a>
      </p>
      {children(visitor, async () => window.location.reload())}
    </div>
  );
}
