import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Check,
  QrCode,
  ShieldCheck,
  LogOut,
  Wallet,
  Compass,
  Clock,
} from 'lucide-react';
import { getMyTrips, getMyUpi, saveMyUpi } from '../utils/storage.js';
import { formatPaise } from '../utils/format.js';

const SPRING = { type: 'spring', stiffness: 380, damping: 28 };

export default function Profile({ user, onSignOut }) {
  const [upiId, setUpiId] = useState('');
  const [loadingUpi, setLoadingUpi] = useState(true);
  const [savingUpi, setSavingUpi] = useState(false);
  const [upiStatus, setUpiStatus] = useState({ type: '', message: '' });

  const [stats, setStats] = useState({
    totalTrips: 0,
    activeTrips: 0,
    totalSpendPaise: 0,
  });
  const [loadingStats, setLoadingStats] = useState(true);

  const displayName =
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email?.split('@')[0] ||
    'User';
  const email = user?.email || '';
  const avatarUrl = user?.user_metadata?.avatar_url;

  useEffect(() => {
    let mounted = true;

    async function loadProfileData() {
      try {
        const [savedUpi, trips] = await Promise.all([
          getMyUpi().catch(() => ''),
          getMyTrips().catch(() => []),
        ]);
        if (!mounted) return;
        setUpiId(savedUpi || '');
        const list = Array.isArray(trips) ? trips : [];
        setStats({
          totalTrips: list.length,
          activeTrips: list.filter((t) => t.status !== 'locked').length,
          totalSpendPaise: list.reduce((sum, t) => sum + (t.totalPaise || 0), 0),
        });
      } finally {
        if (mounted) {
          setLoadingUpi(false);
          setLoadingStats(false);
        }
      }
    }

    loadProfileData();
    return () => {
      mounted = false;
    };
  }, []);

  async function handleSaveUpi(e) {
    e.preventDefault();
    setUpiStatus({ type: '', message: '' });

    const clean = upiId.trim();
    if (!clean.includes('@') || clean.length < 5) {
      setUpiStatus({ type: 'error', message: 'Enter a valid UPI ID (e.g. name@okaxis).' });
      return;
    }

    setSavingUpi(true);
    try {
      const saved = await saveMyUpi(clean);
      setUpiId(saved);
      setUpiStatus({ type: 'success', message: 'Saved! This UPI ID applies across all rooms.' });
    } catch (err) {
      setUpiStatus({ type: 'error', message: err.message || 'Could not save UPI ID.' });
    } finally {
      setSavingUpi(false);
    }
  }

  return (
    <main style={{ maxWidth: '640px', margin: '1.5rem auto 3rem', padding: '0 1rem', display: 'grid', gap: '1.25rem' }}>
      <Link
        to="/"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.35rem',
          fontSize: '0.86rem',
          color: 'var(--muted)',
          textDecoration: 'none',
          width: 'fit-content',
        }}
      >
        <ArrowLeft size={15} />
        Back to Home
      </Link>

      {/* Core Identity Card */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={SPRING}
        style={styles.card}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={displayName}
              referrerPolicy="no-referrer"
              style={styles.avatar}
            />
          ) : (
            <div style={styles.avatarFallback}>{displayName.charAt(0).toUpperCase()}</div>
          )}

          <div style={{ minWidth: 0, flex: 1 }}>
            <h1 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 800, color: '#1a1918' }}>
              {displayName}
            </h1>
            <p style={{ margin: '0.15rem 0 0', fontSize: '0.86rem', color: '#78716c' }}>
              {email}
            </p>
            <div style={styles.verifiedBadge}>
              <ShieldCheck size={13} color="#0f766e" />
              <span>Google Verified Account</span>
            </div>
          </div>
        </div>
      </motion.section>

      {/* Lifetime Stats */}
      <div style={styles.statsGrid}>
        <div style={styles.statCard}>
          <Compass size={16} color="#0f766e" />
          <div style={styles.statValue}>{loadingStats ? '—' : stats.totalTrips}</div>
          <div style={styles.statLabel}>Total trips</div>
        </div>
        <div style={styles.statCard}>
          <Clock size={16} color="#0f766e" />
          <div style={styles.statValue}>{loadingStats ? '—' : stats.activeTrips}</div>
          <div style={styles.statLabel}>Active rooms</div>
        </div>
        <div style={styles.statCard}>
          <Wallet size={16} color="#0f766e" />
          <div style={styles.statValue}>
            {loadingStats ? '—' : formatPaise(stats.totalSpendPaise, 'INR')}
          </div>
          <div style={styles.statLabel}>Total tracked</div>
        </div>
      </div>

      {/* Global UPI Payment Settings */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05, ...SPRING }}
        style={styles.card}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
          <div style={styles.iconBox}>
            <QrCode size={18} color="#0f766e" />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.08rem', fontWeight: 700, color: '#1a1918' }}>
              Global UPI ID
            </h2>
            <p style={{ margin: '0.1rem 0 0', fontSize: '0.82rem', color: '#78716c' }}>
              Automatically used in every trip room when friends settle up with you.
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveUpi} style={{ display: 'grid', gap: '0.75rem' }}>
          <input
            type="text"
            value={upiId}
            disabled={loadingUpi || savingUpi}
            onChange={(e) => {
              setUpiId(e.target.value);
              if (upiStatus.message) setUpiStatus({ type: '', message: '' });
            }}
            placeholder={loadingUpi ? 'Loading saved UPI...' : 'yourname@okaxis'}
            autoComplete="off"
            style={styles.input}
          />

          {upiStatus.message && (
            <p
              style={{
                margin: 0,
                fontSize: '0.83rem',
                fontWeight: 600,
                color: upiStatus.type === 'error' ? '#dc2626' : '#0f766e',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem',
              }}
            >
              {upiStatus.type === 'success' && <Check size={14} />}
              {upiStatus.message}
            </p>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.6rem' }}>
            <span style={styles.currencyPill}>Default currency: INR (₹)</span>
            <button
              type="submit"
              disabled={loadingUpi || savingUpi}
              style={styles.saveBtn}
            >
              {savingUpi ? 'Saving...' : 'Save UPI ID'}
            </button>
          </div>
        </form>
      </motion.section>

      {/* Account Controls */}
      <section style={{ ...styles.card, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
        <div>
          <h3 style={{ margin: 0, fontSize: '0.96rem', fontWeight: 700, color: '#1a1918' }}>
            Account session
          </h3>
          <p style={{ margin: '0.15rem 0 0', fontSize: '0.82rem', color: '#78716c' }}>
            Sign out of Evenly on this device.
          </p>
        </div>
        <button type="button" onClick={onSignOut} style={styles.signOutBtn}>
          <LogOut size={14} />
          Sign out
        </button>
      </section>
    </main>
  );
}

const styles = {
  card: {
    background: '#ffffff',
    border: '1px solid rgba(26, 25, 24, 0.1)',
    borderRadius: '18px',
    padding: '1.35rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
    boxShadow: '0 8px 24px -16px rgba(26, 25, 24, 0.12)',
  },
  avatar: {
    width: '60px',
    height: '60px',
    borderRadius: '999px',
    objectFit: 'cover',
    border: '2px solid rgba(15, 118, 110, 0.2)',
  },
  avatarFallback: {
    width: '60px',
    height: '60px',
    borderRadius: '999px',
    background: 'rgba(15, 118, 110, 0.12)',
    color: '#0f766e',
    fontSize: '1.4rem',
    fontWeight: 800,
    display: 'grid',
    placeItems: 'center',
  },
  verifiedBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.3rem',
    marginTop: '0.4rem',
    fontSize: '0.75rem',
    fontWeight: 700,
    color: '#0f766e',
    background: 'rgba(15, 118, 110, 0.08)',
    padding: '0.2rem 0.55rem',
    borderRadius: '999px',
  },
  statsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    gap: '0.75rem',
  },
  statCard: {
    background: '#ffffff',
    border: '1px solid rgba(26, 25, 24, 0.09)',
    borderRadius: '16px',
    padding: '1rem 0.85rem',
    display: 'grid',
    gap: '0.25rem',
    justifyItems: 'start',
  },
  statValue: {
    fontSize: '1.15rem',
    fontWeight: 800,
    color: '#1a1918',
    fontVariantNumeric: 'tabular-nums',
  },
  statLabel: {
    fontSize: '0.76rem',
    color: '#78716c',
    fontWeight: 600,
  },
  iconBox: {
    width: '36px',
    height: '36px',
    borderRadius: '10px',
    background: 'rgba(15, 118, 110, 0.09)',
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0,
  },
  input: {
    width: '100%',
    padding: '0.78rem 0.95rem',
    borderRadius: '12px',
    border: '1px solid rgba(26, 25, 24, 0.16)',
    background: '#faf9f6',
    fontSize: '0.94rem',
    color: '#1a1918',
    outline: 'none',
  },
  currencyPill: {
    fontSize: '0.78rem',
    fontWeight: 600,
    color: '#78716c',
    background: 'rgba(26, 25, 24, 0.05)',
    padding: '0.28rem 0.65rem',
    borderRadius: '999px',
  },
  saveBtn: {
    padding: '0.6rem 1.15rem',
    borderRadius: '11px',
    border: 'none',
    background: '#0f766e',
    color: '#ffffff',
    fontSize: '0.88rem',
    fontWeight: 700,
    cursor: 'pointer',
  },
  signOutBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.35rem',
    padding: '0.5rem 0.95rem',
    borderRadius: '10px',
    border: '1px solid rgba(220, 38, 38, 0.25)',
    background: '#fef2f2',
    color: '#dc2626',
    fontSize: '0.84rem',
    fontWeight: 700,
    cursor: 'pointer',
  },
};
