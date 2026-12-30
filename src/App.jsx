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
        {!authLoading &&
          (user ? (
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
          ) : (
            <button
              type="button"
              onClick={handleSignIn}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.4rem 0.85rem',
                fontSize: '0.82rem',
                fontWeight: 700,
                background: 'var(--accent)',
                color: '#fff',
                border: 'none',
                borderRadius: '999px',
                cursor: 'pointer',
              }}
            >
              <LogIn size={14} />
              Sign in with Google
            </button>
          ))}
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
