import { useEffect, useState } from 'react';
import { Routes, Route, Navigate, Link } from 'react-router-dom';
import { LogOut, ShieldCheck } from 'lucide-react';
import { supabase } from './utils/supabaseClient.js';
import Home from './pages/Home.jsx';
import TripRoom from './pages/TripRoom.jsx';
import Profile from './pages/Profile.jsx';
import MobileNav from './components/MobileNav.jsx';

function GoogleLogo({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" style={{ flexShrink: 0 }}>
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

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
      <div
        style={{
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
          padding: '1rem',
        }}
      >
        <p style={{ color: 'var(--muted)', margin: 0, fontSize: '0.95rem' }}>Loading Evenly...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div
        style={{
          minHeight: '100vh',
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '1.5rem',
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: '400px',
            height: 'auto',
            padding: '2.25rem 2rem',
            borderRadius: '22px',
            border: '1px solid rgba(26, 25, 24, 0.1)',
            background: '#ffffff',
            boxShadow: '0 24px 60px -20px rgba(26, 25, 24, 0.14), 0 2px 6px rgba(26, 25, 24, 0.04)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            gap: '1.15rem',
          }}
        >
          {/* Brand Logo */}
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.6rem' }}>
            <img
              src="/favicon.svg"
              alt="Evenly"
              width={36}
              height={36}
              style={{
                borderRadius: '10px',
                boxShadow: '0 4px 12px rgba(15, 118, 110, 0.22)',
              }}
            />
            <span
              style={{
                fontSize: '1.6rem',
                fontWeight: 800,
                letterSpacing: '-0.03em',
                color: '#1a1918',
              }}
            >
              Evenly
            </span>
          </div>

          <div style={{ display: 'grid', gap: '0.35rem' }}>
            <h1
              style={{
                margin: 0,
                fontSize: '1.25rem',
                fontWeight: 800,
                letterSpacing: '-0.02em',
                color: '#1a1918',
              }}
            >
              Group expenses, settled cleanly.
            </h1>
            <p
              style={{
                margin: 0,
                color: '#57534e',
                fontSize: '0.9rem',
                lineHeight: 1.5,
              }}
            >
              Sign in with Google to create trip rooms, log bills, and confirm UPI payments securely.
            </p>
          </div>

          {/* Official-style Multi-Color Google Button */}
          <button
            type="button"
            onClick={handleSignIn}
            style={{
              width: '100%',
              height: '48px',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.65rem',
              padding: '0 1.25rem',
              fontSize: '0.94rem',
              fontWeight: 600,
              color: '#1f1f1f',
              background: '#ffffff',
              border: '1px solid #dadce0',
              borderRadius: '12px',
              boxShadow: '0 1px 3px rgba(0, 0, 0, 0.06)',
              cursor: 'pointer',
              marginTop: '0.35rem',
            }}
          >
            <GoogleLogo size={20} />
            <span>Continue with Google</span>
          </button>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              fontSize: '0.78rem',
              color: '#78716c',
              marginTop: '0.25rem',
            }}
          >
            <ShieldCheck size={14} color="#0f766e" />
            <span>Google verified · Smart splits · Direct UPI</span>
          </div>
        </div>
      </div>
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
        className="desktop-top-header"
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
          <Link
            to="/profile"
            title="Open profile & UPI settings"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              padding: '0.22rem 0.6rem 0.22rem 0.25rem',
              borderRadius: '999px',
              textDecoration: 'none',
              color: 'inherit',
              border: '1px solid rgba(26, 25, 24, 0.1)',
              background: '#ffffff',
            }}
          >
            {avatarUrl && (
              <img
                src={avatarUrl}
                alt={displayName}
                referrerPolicy="no-referrer"
                style={{
                  width: '24px',
                  height: '24px',
                  borderRadius: '999px',
                  objectFit: 'cover',
                }}
              />
            )}
            <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>
              {displayName}
            </span>
          </Link>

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
        <Route
          path="/profile"
          element={<Profile user={user} onSignOut={handleSignOut} />}
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      <MobileNav />
    </>
  );
}
