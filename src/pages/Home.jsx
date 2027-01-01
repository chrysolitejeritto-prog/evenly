import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight,
  QrCode,
  ShieldCheck,
  Share2,
  Users,
  GitCompareArrows,
  Clock,
  Lock,
  ChevronRight,
  RotateCcw,
  Crown,
  Calendar,
} from 'lucide-react';
import { createTrip, getMyTrips } from '../utils/storage.js';
import { formatPaise } from '../utils/format.js';

const SPRING = { type: 'spring', stiffness: 380, damping: 28 };
const EASE = [0.22, 1, 0.36, 1];

function formatTripDate(isoString) {
  if (!isoString) return '';
  try {
    return new Date(isoString).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

export default function Home({ user }) {
  const navigate = useNavigate();

  const [tripName, setTripName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Trip history state
  const [trips, setTrips] = useState([]);
  const [tripsLoading, setTripsLoading] = useState(false);
  const [tripsError, setTripsError] = useState('');
  const [filterTab, setFilterTab] = useState('all'); // 'all' | 'open' | 'locked'

  const loadTrips = useCallback(async () => {
    if (!user?.id) {
      setTrips([]);
      return;
    }
    setTripsLoading(true);
    setTripsError('');
    try {
      const data = await getMyTrips();
      setTrips(Array.isArray(data) ? data : []);
    } catch (err) {
      setTripsError(err.message || 'Could not load your trips.');
    } finally {
      setTripsLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadTrips();
  }, [loadTrips]);

  const openCount = useMemo(
    () => trips.filter((t) => t.status !== 'locked').length,
    [trips]
  );
  const lockedCount = useMemo(
    () => trips.filter((t) => t.status === 'locked').length,
    [trips]
  );

  const filteredTrips = useMemo(() => {
    if (filterTab === 'open') return trips.filter((t) => t.status !== 'locked');
    if (filterTab === 'locked') return trips.filter((t) => t.status === 'locked');
    return trips;
  }, [trips, filterTab]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    const cleanName = tripName.trim();
    if (!cleanName) {
      setError('Give your trip or group a name to get started.');
      return;
    }

    const creatorName =
      user?.user_metadata?.full_name ||
      user?.user_metadata?.name ||
      user?.email?.split('@')[0] ||
      'Creator';

    setSubmitting(true);
    try {
      const trip = await createTrip({
        name: cleanName,
        creator: {
          id: user?.id,
          name: creatorName,
          avatarUrl: user?.user_metadata?.avatar_url || '',
        },
      });
      navigate(`/t/${trip.id}`);
    } catch (err) {
      setError(err.message || 'Could not create trip. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  function scrollToSection(id) {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <div style={styles.page}>
      {/* Sticky Minimal Navbar */}
      <motion.header
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: EASE }}
        style={styles.navWrap}
      >
        <div className="home-nav-inner" style={styles.navInner}>
          <div style={styles.brand}>
            <img src="/favicon.svg" alt="Evenly" width={28} height={28} style={styles.logo} />
            <span style={styles.brandText}>Evenly</span>
          </div>

          <nav className="home-desktop-nav-links">
            {user && (
              <button
                type="button"
                onClick={() => scrollToSection('your-trips')}
                style={styles.navLinkBtn}
              >
                Your trips
              </button>
            )}
            <button
              type="button"
              onClick={() => scrollToSection('how-it-works')}
              style={styles.navLinkBtn}
            >
              How it works
            </button>
            <motion.button
              type="button"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.96 }}
              transition={SPRING}
              onClick={() => scrollToSection('create-card')}
              style={styles.navCta}
            >
              New trip
            </motion.button>
          </nav>
        </div>
      </motion.header>

      {/* Main Content Stack (reorders automatically on mobile) */}
      <div className="home-content-stack">
        {/* Main Split Hero (Desktop: Left Pitch + Right Card | Mobile: Just Create Trip Card) */}
        <section className="home-hero-section" style={styles.heroSection}>
          <div style={styles.heroGrid}>
            {/* Left Column: Editorial Pitch (hidden on mobile) */}
            <motion.div
              className="home-hero-pitch"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, ease: EASE }}
            >
              <div style={styles.eyebrow}>
                <span style={styles.eyebrowDot} />
                Google verified · Instant UPI settlement
              </div>

              <h1 style={styles.heroTitle}>
                Group expenses,
                <br />
                <span style={styles.heroAccent}>settled cleanly.</span>
              </h1>

              <p style={styles.heroSubtitle}>
                Stop chasing screenshots and calculating who owes whom in spreadsheets.
                Create a room, share the link, and pay exact balances via UPI in seconds.
              </p>

              {/* Clean Trust Row */}
              <div style={styles.trustGrid}>
                <div style={styles.trustItem}>
                  <div style={styles.trustIconBox}>
                    <ShieldCheck size={15} color="#0f766e" />
                  </div>
                  <div>
                    <div style={styles.trustLabel}>Auto-join via link</div>
                    <div style={styles.trustSub}>Verified with Google</div>
                  </div>
                </div>
                <div style={styles.trustItem}>
                  <div style={styles.trustIconBox}>
                    <GitCompareArrows size={15} color="#0f766e" />
                  </div>
                  <div>
                    <div style={styles.trustLabel}>Fewer transfers</div>
                    <div style={styles.trustSub}>Smart debt simplification</div>
                  </div>
                </div>
                <div style={styles.trustItem}>
                  <div style={styles.trustIconBox}>
                    <QrCode size={15} color="#0f766e" />
                  </div>
                  <div>
                    <div style={styles.trustLabel}>Direct UPI links</div>
                    <div style={styles.trustSub}>GPay, PhonePe &amp; Paytm</div>
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Right Column: Streamlined Create Trip Card */}
            <motion.div
              id="create-card"
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.6, delay: 0.08, ease: EASE }}
              style={styles.cardOuter}
            >
              <form onSubmit={handleSubmit} style={styles.card}>
                <div style={styles.cardHeader}>
                  <div>
                    <h2 style={styles.cardTitle}>Create a trip room</h2>
                    <p style={styles.cardSub}>Friends join automatically when they open your link.</p>
                  </div>
                  <span style={styles.stepPill}>
                    <Clock size={12} /> 2s
                  </span>
                </div>

                {/* Trip Name */}
                <div style={styles.fieldGroup}>
                  <label htmlFor="trip-name" style={styles.label}>
                    Trip or group name
                  </label>
                  <input
                    id="trip-name"
                    type="text"
                    placeholder="Weekend in Goa, Roommates, Team Dinner..."
                    value={tripName}
                    onChange={(e) => {
                      setTripName(e.target.value);
                      if (error) setError('');
                    }}
                    style={styles.input}
                    autoComplete="off"
                  />
                </div>

                <AnimatePresence>
                  {error && (
                    <motion.div
                      role="alert"
                      initial={{ opacity: 0, y: -6, height: 0 }}
                      animate={{ opacity: 1, y: 0, height: 'auto' }}
                      exit={{ opacity: 0, y: -6, height: 0 }}
                      style={styles.errorBox}
                    >
                      {error}
                    </motion.div>
                  )}
                </AnimatePresence>

                <motion.button
                  type="submit"
                  disabled={submitting}
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.975 }}
                  transition={SPRING}
                  style={styles.submitBtn}
                >
                  <span>{submitting ? 'Setting up your room...' : 'Create Trip Room'}</span>
                  <ArrowRight size={17} />
                </motion.button>

                <div style={styles.cardFooterNote}>
                  <ShieldCheck size={13} color="#6b6760" />
                  <span>Synced securely via Supabase · Free forever</span>
                </div>
              </form>
            </motion.div>
          </div>
        </section>

        {/* Your Trips History Dashboard (First on Mobile, Below Hero on Desktop) */}
        {user && (
          <section id="your-trips" className="home-history-section" style={styles.historySection}>
            <div style={styles.historyHeader}>
              <div>
                <h2 style={styles.historyTitle}>Your trips</h2>
                <p style={styles.historySub}>
                  Jump back into active rooms or review settled expenses anytime.
                </p>
              </div>

              {trips.length > 0 && (
                <div style={styles.filterBar}>
                  {[
                    { id: 'all', label: `All (${trips.length})` },
                    { id: 'open', label: `Active (${openCount})` },
                    { id: 'locked', label: `Settled (${lockedCount})` },
                  ].map((tab) => {
                    const active = filterTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setFilterTab(tab.id)}
                        style={{
                          ...styles.filterBtn,
                          color: active ? '#1a1918' : '#78716c',
                          fontWeight: active ? 700 : 600,
                        }}
                      >
                        {active && (
                          <motion.span
                            layoutId="home-trip-filter-pill"
                            transition={SPRING}
                            style={styles.filterPillBg}
                          />
                        )}
                        <span style={{ position: 'relative', zIndex: 1 }}>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {tripsLoading ? (
              <div style={styles.tripGrid}>
                {[1, 2, 3].map((n) => (
                  <div key={n} style={styles.skeletonCard}>
                    <div style={{ ...styles.skeletonLine, width: '55%', height: '16px' }} />
                    <div style={{ ...styles.skeletonLine, width: '40%', height: '12px' }} />
                    <div style={{ ...styles.skeletonLine, width: '75%', height: '12px', marginTop: '0.4rem' }} />
                  </div>
                ))}
              </div>
            ) : tripsError ? (
              <div style={styles.historyMessageCard}>
                <p style={{ margin: 0, color: '#dc2626', fontSize: '0.88rem', fontWeight: 500 }}>
                  {tripsError}
                </p>
                <button type="button" onClick={loadTrips} style={styles.retryBtn}>
                  <RotateCcw size={14} /> Try again
                </button>
              </div>
            ) : filteredTrips.length === 0 ? (
              <div style={styles.historyMessageCard}>
                <p style={{ margin: 0, fontWeight: 600, color: '#1a1918' }}>
                  {trips.length === 0
                    ? 'No trips yet'
                    : `No ${filterTab === 'open' ? 'active' : 'settled'} trips`}
                </p>
                <p style={{ margin: '0.2rem 0 0', fontSize: '0.86rem', color: '#78716c' }}>
                  {trips.length === 0
                    ? 'Create your first trip room below to see it saved here.'
                    : 'Switch tabs above to view your other trips.'}
                </p>
              </div>
            ) : (
              <div style={styles.tripGrid}>
                <AnimatePresence mode="popLayout">
                  {filteredTrips.map((trip, i) => {
                    const isLocked = trip.status === 'locked';
                    const memberLabel = trip.memberCount === 1 ? 'member' : 'members';

                    return (
                      <motion.div
                        key={trip.id}
                        layout
                        initial={{ opacity: 0, y: 14 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.96 }}
                        whileHover={{ y: -3 }}
                        transition={{ delay: Math.min(i * 0.04, 0.2), ...SPRING }}
                      >
                        <Link to={`/t/${trip.id}`} style={styles.tripCard}>
                          <div style={styles.tripCardTop}>
                            <div style={{ minWidth: 0 }}>
                              <h3 style={styles.tripName}>{trip.name}</h3>
                              <div style={styles.tripMetaRow}>
                                <span style={styles.tripDate}>
                                  <Calendar size={12} />
                                  {formatTripDate(trip.createdAt)}
                                </span>
                                {trip.isHost && (
                                  <span style={styles.hostBadge}>
                                    <Crown size={11} /> Host
                                  </span>
                                )}
                              </div>
                            </div>

                            <span
                              style={{
                                ...styles.statusBadge,
                                background: isLocked
                                  ? 'rgba(26, 25, 24, 0.07)'
                                  : 'rgba(15, 118, 110, 0.1)',
                                color: isLocked ? '#57534e' : '#0f766e',
                              }}
                            >
                              {isLocked ? (
                                <>
                                  <Lock size={11} /> Locked
                                </>
                              ) : (
                                <>
                                  <span style={styles.openDot} /> Open
                                </>
                              )}
                            </span>
                          </div>

                          <div style={styles.tripCardBottom}>
                            <div style={styles.tripStats}>
                              <span style={styles.tripAmount}>
                                {formatPaise(trip.totalPaise || 0, trip.currency || 'INR')}
                              </span>
                              <span style={styles.tripDot}>·</span>
                              <span style={styles.tripMembers}>
                                {trip.memberCount ?? 1} {memberLabel}
                              </span>
                            </div>
                            <ChevronRight size={17} color="#a8a29e" />
                          </div>
                        </Link>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>
            )}
          </section>
        )}
      </div>

      {/* 3-Step Bento Grid (hidden on mobile) */}
      <section id="how-it-works" className="home-steps-section" style={styles.stepsSection}>
        <div style={styles.bentoGrid}>
          {[
            {
              step: '01',
              icon: Users,
              title: 'Create in 2 seconds',
              desc: 'Just name your trip or group. You are added automatically with your Google account.',
            },
            {
              step: '02',
              icon: Share2,
              title: 'Share one link',
              desc: 'Drop the room URL on WhatsApp—anyone who opens it signs in and joins automatically.',
            },
            {
              step: '03',
              icon: QrCode,
              title: 'Pay via UPI',
              desc: 'Tap Settle Up to generate pre-filled QR codes and direct UPI deep links.',
            },
          ].map((item, i) => {
            const Icon = item.icon;
            return (
              <motion.div
                key={item.step}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                whileHover={{ y: -4 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ delay: i * 0.07, ...SPRING }}
                style={styles.bentoCard}
              >
                <div style={styles.bentoTop}>
                  <div style={styles.bentoIcon}>
                    <Icon size={18} color="#0f766e" />
                  </div>
                  <span style={styles.bentoStep}>{item.step}</span>
                </div>
                <h3 style={styles.bentoTitle}>{item.title}</h3>
                <p style={styles.bentoDesc}>{item.desc}</p>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Clean Footer (hidden on mobile) */}
      <footer className="home-footer" style={styles.footer}>
        <div style={styles.footerInner}>
          <div style={styles.brand}>
            <img src="/favicon.svg" alt="Evenly" width={22} height={22} style={{ borderRadius: 6 }} />
            <span style={{ fontWeight: 700, fontSize: '0.92rem', color: '#1a1918' }}>Evenly</span>
          </div>
          <div style={styles.footerMeta}>
            © {new Date().getFullYear()} Evenly · Built for fast, clutter-free group splits
          </div>
        </div>
      </footer>
    </div>
  );
}

const styles = {
  page: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    color: '#1a1918',
  },
  navWrap: {
    position: 'sticky',
    top: 0,
    zIndex: 30,
    backdropFilter: 'blur(16px)',
    WebkitBackdropFilter: 'blur(16px)',
    background: 'rgba(250, 249, 246, 0.78)',
    borderBottom: '1px solid rgba(26, 25, 24, 0.07)',
  },
  navInner: {
    maxWidth: '1080px',
    margin: '0 auto',
    padding: '0.85rem 1.5rem',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brand: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.55rem',
  },
  logo: {
    borderRadius: '8px',
    boxShadow: '0 2px 8px rgba(15, 118, 110, 0.2)',
  },
  brandText: {
    fontWeight: 800,
    fontSize: '1.12rem',
    letterSpacing: '-0.03em',
    color: '#1a1918',
  },
  navLinkBtn: {
    background: 'transparent',
    border: 'none',
    boxShadow: 'none',
    color: '#57534e',
    fontSize: '0.86rem',
    fontWeight: 600,
    padding: '0.45rem 0.7rem',
    cursor: 'pointer',
  },
  navCta: {
    background: '#1a1918',
    color: '#ffffff',
    border: 'none',
    borderRadius: '10px',
    padding: '0.48rem 0.9rem',
    fontSize: '0.84rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  heroSection: {
    maxWidth: '1080px',
    width: '100%',
    margin: '0 auto',
    padding: '3.5rem 1.5rem 3.25rem',
    background: 'transparent',
    border: 'none',
    boxShadow: 'none',
    backdropFilter: 'none',
  },
  heroGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
    gap: '3rem',
    alignItems: 'center',
  },
  eyebrow: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.5rem',
    alignSelf: 'flex-start',
    padding: '0.35rem 0.85rem',
    borderRadius: '999px',
    fontSize: '0.78rem',
    fontWeight: 700,
    color: '#0f766e',
    background: 'rgba(15, 118, 110, 0.08)',
    border: '1px solid rgba(15, 118, 110, 0.18)',
  },
  eyebrowDot: {
    width: '7px',
    height: '7px',
    borderRadius: '50%',
    background: '#10b981',
    boxShadow: '0 0 0 3px rgba(16, 185, 129, 0.22)',
  },
  heroTitle: {
    fontSize: 'clamp(2.55rem, 5vw, 3.8rem)',
    lineHeight: 1.04,
    letterSpacing: '-0.04em',
    margin: 0,
    fontWeight: 800,
    color: '#1a1918',
  },
  heroAccent: {
    color: '#0f766e',
  },
  heroSubtitle: {
    fontSize: '1.06rem',
    lineHeight: 1.62,
    color: '#57534e',
    margin: 0,
    maxWidth: '460px',
  },
  trustGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
    gap: '1rem',
    marginTop: '0.75rem',
    paddingTop: '1.5rem',
    borderTop: '1px solid rgba(26, 25, 24, 0.09)',
  },
  trustItem: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '0.6rem',
  },
  trustIconBox: {
    width: '30px',
    height: '30px',
    borderRadius: '9px',
    background: 'rgba(15, 118, 110, 0.09)',
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0,
  },
  trustLabel: {
    fontSize: '0.84rem',
    fontWeight: 700,
    color: '#1a1918',
  },
  trustSub: {
    fontSize: '0.76rem',
    color: '#78716c',
    marginTop: '1px',
  },
  cardOuter: {
    width: '100%',
  },
  card: {
    background: '#ffffff',
    border: '1px solid rgba(26, 25, 24, 0.1)',
    borderRadius: '22px',
    padding: '1.6rem',
    display: 'grid',
    gap: '1.15rem',
    boxShadow: '0 24px 60px -20px rgba(26, 25, 24, 0.14), 0 2px 6px rgba(26, 25, 24, 0.04)',
  },
  cardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: '1rem',
  },
  cardTitle: {
    margin: 0,
    fontSize: '1.22rem',
    fontWeight: 800,
    letterSpacing: '-0.025em',
  },
  cardSub: {
    margin: '0.2rem 0 0',
    fontSize: '0.84rem',
    color: '#78716c',
  },
  stepPill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.3rem',
    padding: '0.25rem 0.6rem',
    borderRadius: '999px',
    fontSize: '0.74rem',
    fontWeight: 700,
    color: '#0f766e',
    background: 'rgba(15, 118, 110, 0.09)',
  },
  fieldGroup: {
    display: 'grid',
    gap: '0.45rem',
  },
  label: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.38rem',
    fontSize: '0.85rem',
    fontWeight: 700,
    color: '#292524',
  },
  input: {
    width: '100%',
    padding: '0.8rem 0.95rem',
    borderRadius: '12px',
    border: '1px solid rgba(26, 25, 24, 0.16)',
    background: '#faf9f6',
    color: '#1a1918',
    outline: 'none',
  },
  errorBox: {
    padding: '0.65rem 0.85rem',
    borderRadius: '10px',
    background: '#fef2f2',
    border: '1px solid #fecaca',
    color: '#dc2626',
    fontSize: '0.84rem',
    fontWeight: 500,
  },
  submitBtn: {
    width: '100%',
    padding: '0.9rem 1.2rem',
    borderRadius: '13px',
    border: 'none',
    background: '#0f766e',
    color: '#ffffff',
    fontSize: '0.96rem',
    fontWeight: 700,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.5rem',
    boxShadow: '0 10px 24px -6px rgba(15, 118, 110, 0.4)',
    cursor: 'pointer',
  },
  cardFooterNote: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.4rem',
    fontSize: '0.76rem',
    color: '#78716c',
  },

  /* Your Trips History Dashboard */
  historySection: {
    maxWidth: '1080px',
    width: '100%',
    margin: '0 auto',
    padding: '0.5rem 1.5rem 3rem',
  },
  historyHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    flexWrap: 'wrap',
    gap: '1rem',
    marginBottom: '1.15rem',
  },
  historyTitle: {
    margin: 0,
    fontSize: '1.45rem',
    fontWeight: 800,
    letterSpacing: '-0.025em',
    color: '#1a1918',
  },
  historySub: {
    margin: '0.2rem 0 0',
    fontSize: '0.88rem',
    color: '#78716c',
  },
  filterBar: {
    display: 'inline-flex',
    padding: '4px',
    borderRadius: '12px',
    background: 'rgba(26, 25, 24, 0.06)',
    gap: '4px',
  },
  filterBtn: {
    position: 'relative',
    padding: '0.42rem 0.85rem',
    fontSize: '0.82rem',
    background: 'transparent',
    border: 'none',
    boxShadow: 'none',
    borderRadius: '9px',
    cursor: 'pointer',
  },
  filterPillBg: {
    position: 'absolute',
    inset: 0,
    borderRadius: '9px',
    background: '#ffffff',
    boxShadow: '0 2px 6px rgba(26, 25, 24, 0.08)',
  },
  tripGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
    gap: '0.9rem',
  },
  tripCard: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    gap: '1rem',
    padding: '1.2rem',
    borderRadius: '18px',
    background: '#ffffff',
    border: '1px solid rgba(26, 25, 24, 0.09)',
    boxShadow: '0 8px 24px -16px rgba(26, 25, 24, 0.14)',
    textDecoration: 'none',
    color: 'inherit',
  },
  tripCardTop: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: '0.75rem',
  },
  tripName: {
    margin: 0,
    fontSize: '1.08rem',
    fontWeight: 700,
    color: '#1a1918',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  tripMetaRow: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '0.45rem',
    marginTop: '0.3rem',
  },
  tripDate: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.28rem',
    fontSize: '0.78rem',
    color: '#78716c',
  },
  hostBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.22rem',
    padding: '0.14rem 0.45rem',
    borderRadius: '999px',
    fontSize: '0.7rem',
    fontWeight: 700,
    color: '#92400e',
    background: 'rgba(217, 119, 6, 0.12)',
  },
  statusBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.3rem',
    padding: '0.24rem 0.6rem',
    borderRadius: '999px',
    fontSize: '0.74rem',
    fontWeight: 700,
    flexShrink: 0,
  },
  openDot: {
    width: '6px',
    height: '6px',
    borderRadius: '50%',
    background: '#10b981',
  },
  tripCardBottom: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: '0.85rem',
    borderTop: '1px solid rgba(26, 25, 24, 0.06)',
  },
  tripStats: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.45rem',
    fontSize: '0.86rem',
  },
  tripAmount: {
    fontWeight: 800,
    color: '#1a1918',
    fontVariantNumeric: 'tabular-nums',
  },
  tripDot: {
    color: '#d6d3d1',
  },
  tripMembers: {
    color: '#57534e',
    fontWeight: 500,
  },
  historyMessageCard: {
    padding: '1.5rem',
    borderRadius: '18px',
    background: '#ffffff',
    border: '1px solid rgba(26, 25, 24, 0.08)',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.6rem',
    textAlign: 'center',
  },
  retryBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.35rem',
    fontSize: '0.82rem',
    fontWeight: 600,
    padding: '0.45rem 0.85rem',
    borderRadius: '10px',
    border: '1px solid rgba(26, 25, 24, 0.14)',
    background: '#faf9f6',
    color: '#1a1918',
    cursor: 'pointer',
  },
  skeletonCard: {
    padding: '1.25rem',
    borderRadius: '18px',
    background: '#ffffff',
    border: '1px solid rgba(26, 25, 24, 0.07)',
    display: 'grid',
    gap: '0.55rem',
  },
  skeletonLine: {
    borderRadius: '6px',
    background: 'rgba(26, 25, 24, 0.06)',
  },

  /* 3-Step Bento Grid */
  stepsSection: {
    maxWidth: '1080px',
    width: '100%',
    margin: '0 auto',
    padding: '1rem 1.5rem 4.5rem',
    background: 'transparent',
    border: 'none',
    boxShadow: 'none',
    backdropFilter: 'none',
  },
  bentoGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
    gap: '1.15rem',
  },
  bentoCard: {
    background: '#ffffff',
    border: '1px solid rgba(26, 25, 24, 0.09)',
    borderRadius: '20px',
    padding: '1.5rem',
    boxShadow: '0 8px 24px -16px rgba(26, 25, 24, 0.12)',
  },
  bentoTop: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '1rem',
  },
  bentoIcon: {
    width: '38px',
    height: '38px',
    borderRadius: '11px',
    background: 'rgba(15, 118, 110, 0.09)',
    display: 'grid',
    placeItems: 'center',
  },
  bentoStep: {
    fontSize: '0.78rem',
    fontWeight: 800,
    color: '#a8a29e',
    fontVariantNumeric: 'tabular-nums',
  },
  bentoTitle: {
    margin: '0 0 0.4rem',
    fontSize: '1.05rem',
    fontWeight: 700,
    color: '#1a1918',
  },
  bentoDesc: {
    margin: 0,
    fontSize: '0.88rem',
    lineHeight: 1.55,
    color: '#57534e',
  },
  footer: {
    marginTop: 'auto',
    borderTop: '1px solid rgba(26, 25, 24, 0.08)',
    background: 'rgba(255, 255, 255, 0.5)',
    padding: '1.35rem 1.5rem',
  },
  footerInner: {
    maxWidth: '1080px',
    margin: '0 auto',
    display: 'flex',
    flexWrap: 'wrap',
    gap: '0.75rem',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footerMeta: {
    fontSize: '0.8rem',
    color: '#78716c',
  },
};
