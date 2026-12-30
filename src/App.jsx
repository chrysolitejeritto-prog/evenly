import { useEffect, useState } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { LogIn, LogOut } from 'lucide-react';
import { supabase } from './utils/supabaseClient.js';
import Home from './pages/Home.jsx';
import TripRoom from './pages/TripRoom.jsx';

export default function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setUser(data?.session?.user ?? null);
      setAuthLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setAuthLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  async function handleSignIn() {
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.href,
      },
    });
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
  }

  if (authLoading) {
    return (
      <main style={{ maxWidth: '480px', margin: '6rem auto', padding: '0 1rem', textAlign: 'center' }}>
        <p style={{ color: 'var(--muted)' }}>Loading...</p>
      </main>
    );
  }

  if (!user) {
    return (
      <main
        style={{
          maxWidth: '420px',
          margin: '18vh auto 0',
          padding: '2rem 1.5rem',
          textAlign: 'center',
          display: 'grid',
          gap: '1rem',
          justifyItems: 'center',
          borderRadius: '16px',
          border: '1px solid var(--border)',
          background: '#ffffff',
          boxShadow: '0 8px 30px rgba(0, 0, 0, 0.06)',
        }}
      >
        <h1 style={{ margin: 0, fontSize: '1.75rem' }}>Evenly</h1>
        <p style={{ margin: 0, color: 'var(--muted)', fontSize: '0.92rem', lineHeight: 1.5 }}>
          Sign in with your Google account to create trips, split expenses, and confirm payments securely.
        </p>
        <button
          type="button"
          onClick={handleSignIn}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '0.7rem 1.4rem',
            fontSize: '0.92rem',
            fontWeight: 700,
            background: 'var(--accent)',
            color: '#fff',
            border: 'none',
            borderRadius: '999px',
            cursor: 'pointer',
            marginTop: '0.25rem',
          }}
        >
          <LogIn size={16} />
          Continue with Google
        </button>
      </main>
    );
  }

  const displayName =
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email ||
    'User';
  const avatarUrl = user?.user_metadata?.avatar_url;

  return (
    <>
      <header
        style={{
          maxWidth: '820px',
          margin: '0 auto',
          padding: '0.85rem 1.25rem 0',
          display: 'flex',
          justifyContent: 'flex-end',
          alignItems: 'center',
          gap: '0.6rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
          {avatarUrl && (
            <img
              src={avatarUrl}
              alt={displayName}
              referrerPolicy="no-referrer"
              style={{
                width: '28px',
                height: '28px',
                borderRadius: '999px',
                objectFit: 'cover',
                border: '1px solid var(--border)',
              }}
            />
          )}
          <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>
            {displayName}
          </span>
          <button
            type="button"
            onClick={handleSignOut}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.3rem',
              padding: '0.3rem 0.65rem',
              fontSize: '0.78rem',
              fontWeight: 600,
            }}
          >
            <LogOut size={13} />
            Sign out
          </button>
        </div>
      </header>

      <Routes>
        <Route
          path="/"
          element={<Home user={user} authLoading={authLoading} onSignIn={handleSignIn} />}
        />
        <Route
          path="/t/:tripId"
          element={<TripRoom user={user} authLoading={authLoading} onSignIn={handleSignIn} />}
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
