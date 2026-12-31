import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  Copy,
  Check,
  Trash2,
  RotateCcw,
  Pencil,
  X,
  Receipt,
  FileDown,
  Lock,
  CheckCircle2,
  ArrowRight,
  LogIn,
  ShieldCheck,
} from 'lucide-react';
import {
  getTrip,
  joinTrip,
  addExpense,
  updateExpense,
  deleteExpense,
  setMemberReady,
  lockTrip,
  deleteTrip,
} from '../utils/storage.js';
import { supabase } from '../utils/supabaseClient.js';
import { formatPaise } from '../utils/format.js';
import { downloadTripSummaryPdf } from '../utils/exportPdf.js';
import AddExpenseForm from '../components/AddExpenseForm.jsx';
import SettleUpView from '../components/SettleUpView.jsx';

const SPRING = { type: 'spring', stiffness: 400, damping: 30 };

function capFirst(str = '') {
  const s = str.trim();
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
}

export default function TripRoom({ user, onSignIn }) {
  const { tripId } = useParams();
  const navigate = useNavigate();
  const [trip, setTrip] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [activeTab, setActiveTab] = useState('expenses');
  const [copiedLink, setCopiedLink] = useState(false);
  const [actionError, setActionError] = useState('');

  // Lock & confirmation state
  const [isReadyBusy, setIsReadyBusy] = useState(false);
  const [isLocking, setIsLocking] = useState(false);
  const [confirmLock, setConfirmLock] = useState(false);
  const [readyIds, setReadyIds] = useState(() => new Set());
  const [pdfNotice, setPdfNotice] = useState('');

  // Delete room state (Host only)
  const [confirmDeleteTrip, setConfirmDeleteTrip] = useState(false);
  const [deletingTrip, setDeletingTrip] = useState(false);

  // Inline edit state
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editPaidBy, setEditPaidBy] = useState('');
  const [editParticipants, setEditParticipants] = useState([]);
  const [savingEdit, setSavingEdit] = useState(false);

  // Two-tap delete confirm state
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  // Sync member approvals from Supabase whenever trip updates
  useEffect(() => {
    if (trip?.readyMembers && typeof trip.readyMembers === 'object') {
      const next = new Set(
        Object.entries(trip.readyMembers)
          .filter(([, isReady]) => Boolean(isReady))
          .map(([memberId]) => memberId)
      );
      setReadyIds(next);
    }
  }, [trip?.readyMembers]);

  const fetchTrip = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    setActionError('');
    try {
      const data = await getTrip(tripId);
      if (data && user && !data.members.some((m) => m.id === user.id)) {
        const displayName =
          user.user_metadata?.full_name ||
          user.user_metadata?.name ||
          user.email?.split('@')[0] ||
          'Member';
        const joined = await joinTrip(data.id, {
          name: displayName,
          avatarUrl: user.user_metadata?.avatar_url || '',
        });
        setTrip(joined);
        if (joined?.status === 'locked' || joined?.locked_at || joined?.lockedAt) {
          setActiveTab('settle');
        }
      } else {
        setTrip(data);
        if (data?.status === 'locked' || data?.locked_at || data?.lockedAt) {
          setActiveTab('settle');
        }
      }
    } catch {
      setLoadError("Couldn't load, try again.");
    } finally {
      setLoading(false);
    }
  }, [tripId, user]);

  // Silent refresh (no loading spinner) so Realtime updates don't flash the UI
  const refreshTripSilent = useCallback(async () => {
    try {
      const data = await getTrip(tripId);
      if (data) {
        setTrip(data);
        if (data.status === 'locked' || data.locked_at || data.lockedAt) {
          setActiveTab('settle');
        }
      }
    } catch {
      // Ignore background refresh blips
    }
  }, [tripId]);

  useEffect(() => {
    fetchTrip();
  }, [fetchTrip]);

  // Listen for live DB changes in this trip room
  useEffect(() => {
    if (!tripId) return;

    const channel = supabase
      .channel(`trip-room-${tripId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'trips', filter: `id=eq.${tripId}` },
        () => refreshTripSilent()
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'member_links', filter: `trip_id=eq.${tripId}` },
        () => refreshTripSilent()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [tripId, refreshTripSilent]);

  const tripCreatorId = trip?.createdBy || trip?.created_by || '';
  const isHost = Boolean(user && (!tripCreatorId || user.id === tripCreatorId));
  const isLocked = Boolean(
    trip?.status === 'locked' || trip?.locked_at || trip?.lockedAt
  );
  const isUserReady = Boolean(user && readyIds.has(user.id));

  const readyCount = trip
    ? trip.members.filter((m) => readyIds.has(m.id)).length
    : 0;
  const totalMembers = trip?.members.length ?? 0;
  const allMembersReady = totalMembers > 0 && readyCount === totalMembers;

  function canModifyExpense(exp) {
    if (isLocked) return false;
    if (!exp.createdBy && !tripCreatorId) return true;
    if (!user) return false;
    return user.id === exp.createdBy || isHost;
  }

  async function handleAddExpense(expenseData) {
    if (isLocked) {
      setActionError('This trip is locked. Expenses can no longer be added.');
      return;
    }
    if (!user) {
      setActionError('Please sign in with Google to add expenses.');
      return;
    }
    const payload = isHost ? expenseData : { ...expenseData, paidBy: user.id };
    const updated = await addExpense(trip.id, payload);
    setTrip(updated);
  }

  function startEdit(exp) {
    if (isLocked) return;
    setConfirmDeleteId(null);
    setActionError('');
    setEditingId(exp.id);
    setEditTitle(exp.title);
    setEditAmount((exp.amountPaise / 100).toString());
    setEditPaidBy(exp.paidBy);
    setEditParticipants(exp.participants);
  }

  function cancelEdit() {
    setEditingId(null);
    setActionError('');
  }

  function toggleEditParticipant(memberId) {
    setEditParticipants((prev) =>
      prev.includes(memberId) ? prev.filter((id) => id !== memberId) : [...prev, memberId]
    );
  }

  async function handleSaveEdit(exp) {
    if (isLocked) return;
    setActionError('');
    const title = editTitle.trim();
    const numAmount = Number(editAmount);

    if (!title) {
      setActionError('Title cannot be empty.');
      return;
    }
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      setActionError('Enter a valid amount greater than 0.');
      return;
    }
    if (editParticipants.length === 0) {
      setActionError('Select at least one person to split with.');
      return;
    }

    const amountPaise = Math.round(numAmount * 100);
    setSavingEdit(true);
    try {
      const updated = await updateExpense(trip.id, exp.id, {
        title,
        amountPaise,
        paidBy: isHost ? editPaidBy : exp.paidBy,
        participants: editParticipants,
      });
      setTrip(updated);
      setEditingId(null);
    } catch (err) {
      setActionError(err.message || 'Could not update expense.');
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDeleteExpense(expenseId) {
    if (isLocked) return;
    setActionError('');
    try {
      const updated = await deleteExpense(trip.id, expenseId);
      setTrip(updated);
      setConfirmDeleteId(null);
    } catch (err) {
      setActionError(err.message || 'Could not delete expense.');
    }
  }

  async function handleToggleReady() {
    if (!user || !trip) return;
    setActionError('');
    setIsReadyBusy(true);
    const nextReady = !isUserReady;
    try {
      await setMemberReady(trip.id, user.id, nextReady);
      setReadyIds((prev) => {
        const next = new Set(prev);
        if (nextReady) next.add(user.id);
        else next.delete(user.id);
        return next;
      });
    } catch (err) {
      setActionError(err.message || 'Could not update ready status.');
    } finally {
      setIsReadyBusy(false);
    }
  }

  async function handleLockTrip() {
    if (!trip || trip.expenses.length === 0) {
      setActionError('Add at least one expense before locking.');
      return;
    }
    if (!isHost) {
      setActionError('Only the trip host can finalize and lock expenses.');
      return;
    }
    if (!allMembersReady) {
      setActionError(`Waiting for all members to agree (${readyCount}/${totalMembers} ready).`);
      return;
    }

    setActionError('');
    setIsLocking(true);
    try {
      const updated = await lockTrip(trip.id);
      setTrip(updated ?? { ...trip, status: 'locked', locked_at: new Date().toISOString() });
      setConfirmLock(false);
      setEditingId(null);
      setConfirmDeleteId(null);
      setActiveTab('settle');
      setPdfNotice('Trip locked! Expenses are now read-only and Settle Up is live.');
      setTimeout(() => setPdfNotice(''), 4500);
    } catch (err) {
      setActionError(err.message || 'Could not lock trip.');
    } finally {
      setIsLocking(false);
    }
  }

  async function handleDeleteTrip() {
    if (!isHost || !trip) return;
    setActionError('');
    setDeletingTrip(true);
    try {
      await deleteTrip(trip.id);
      navigate('/');
    } catch (err) {
      setActionError(err.message || 'Could not delete room.');
      setDeletingTrip(false);
      setConfirmDeleteTrip(false);
    }
  }

  function handleDownloadPdfAgain() {
    setActionError('');
    try {
      downloadTripSummaryPdf(trip);
      setPdfNotice('Summary PDF downloaded! Ready to share on WhatsApp.');
      setTimeout(() => setPdfNotice(''), 3500);
    } catch (err) {
      setActionError(err.message || 'Could not generate PDF.');
    }
  }

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setActionError('Could not copy link. Copy it from the address bar.');
    }
  }

  if (loading) {
    return (
      <main style={{ maxWidth: '680px', margin: '3rem auto', padding: '0 1rem' }}>
        <p style={{ color: 'var(--muted)' }}>Loading trip...</p>
      </main>
    );
  }

  if (loadError) {
    return (
      <main style={{ maxWidth: '680px', margin: '3rem auto', padding: '0 1rem' }}>
        <h2>{loadError}</h2>
        <p style={{ color: 'var(--muted)' }}>
          Check your internet connection or try again in a moment.
        </p>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <button
            type="button"
            onClick={fetchTrip}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
          >
            <RotateCcw size={15} />
            Try Again
          </button>
          <Link to="/" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <ArrowLeft size={16} />
            Home
          </Link>
        </div>
      </main>
    );
  }

  if (!trip) {
    return (
      <main style={{ maxWidth: '680px', margin: '3rem auto', padding: '0 1rem' }}>
        <h2>Trip not found</h2>
        <p style={{ color: 'var(--muted)' }}>
          This trip link doesn&apos;t exist or may have been mistyped.
        </p>
        <Link to="/" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
          <ArrowLeft size={16} />
          Create a new trip
        </Link>
      </main>
    );
  }

  const memberById = Object.fromEntries(trip.members.map((m) => [m.id, m.name]));
  const totalSpendPaise = trip.expenses.reduce((sum, e) => sum + e.amountPaise, 0);
  const perPersonPaise =
    trip.members.length > 0 ? Math.round(totalSpendPaise / trip.members.length) : 0;

  return (
    <main style={{ maxWidth: '680px', margin: '1.75rem auto', padding: '0 1rem', display: 'grid', gap: '1.25rem' }}>
      {/* Header */}
      <header style={{ display: 'grid', gap: '0.6rem' }}>
        <Link
          to="/"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.3rem',
            fontSize: '0.86rem',
            color: 'var(--muted)',
            textDecoration: 'none',
            width: 'fit-content',
          }}
        >
          <ArrowLeft size={15} />
          All Trips / Home
        </Link>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '1rem',
            flexWrap: 'wrap',
          }}
        >
          <div>
            <h1 style={{ margin: 0, fontSize: 'clamp(1.6rem, 4vw, 2rem)' }}>{trip.name}</h1>
            <p style={{ margin: '0.2rem 0 0', color: 'var(--muted)', fontSize: '0.92rem' }}>
              {trip.members.length} {trip.members.length === 1 ? 'member' : 'members'} · Total:{' '}
              <strong style={{ color: 'var(--text)' }}>
                {formatPaise(totalSpendPaise, trip.currency)}
              </strong>
              {trip.expenses.length > 0 && (
                <span>
                  {' '}
                  · ~{formatPaise(perPersonPaise, trip.currency)}/person
                </span>
              )}
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              transition={SPRING}
              onClick={handleCopyLink}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                fontSize: '0.84rem',
                fontWeight: 600,
                color: copiedLink ? 'var(--accent)' : 'var(--text)',
              }}
            >
              {copiedLink ? <Check size={15} /> : <Copy size={15} />}
              {copiedLink ? 'Link Copied!' : 'Share Link'}
            </motion.button>

            {isHost &&
              (confirmDeleteTrip ? (
                <button
                  type="button"
                  disabled={deletingTrip}
                  onClick={handleDeleteTrip}
                  onBlur={() => setConfirmDeleteTrip(false)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    padding: '0.45rem 0.8rem',
                    background: 'var(--danger)',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '10px',
                  }}
                >
                  <Trash2 size={14} />
                  {deletingTrip ? 'Deleting...' : 'Confirm Delete?'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteTrip(true)}
                  title="Delete room (Host only)"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    fontSize: '0.84rem',
                    fontWeight: 600,
                    color: 'var(--danger)',
                  }}
                >
                  <Trash2 size={15} />
                  Delete
                </button>
              ))}
          </div>
        </div>
      </header>

      {/* Animated Pill Tab Bar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div
          style={{
            display: 'inline-flex',
            padding: '4px',
            borderRadius: '13px',
            background: 'rgba(26, 25, 24, 0.06)',
            gap: '4px',
            width: 'fit-content',
          }}
        >
          <button
            type="button"
            onClick={() => setActiveTab('expenses')}
            style={{
              position: 'relative',
              padding: '0.48rem 1rem',
              fontSize: '0.86rem',
              fontWeight: activeTab === 'expenses' ? 700 : 600,
              color: activeTab === 'expenses' ? 'var(--text)' : 'var(--muted)',
              background: 'transparent',
              border: 'none',
              boxShadow: 'none',
              borderRadius: '10px',
            }}
          >
            {activeTab === 'expenses' && (
              <motion.span
                layoutId="trip-tab-pill"
                transition={SPRING}
                style={{
                  position: 'absolute',
                  inset: 0,
                  borderRadius: '10px',
                  background: '#ffffff',
                  boxShadow: '0 2px 6px rgba(26, 25, 24, 0.08)',
                }}
              />
            )}
            <span style={{ position: 'relative', zIndex: 1 }}>
              Expenses ({trip.expenses.length})
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!isLocked) {
                setActionError('Waiting for the host to lock expenses and open Settle Up.');
                return;
              }
              setActionError('');
              setActiveTab('settle');
            }}
            style={{
              position: 'relative',
              padding: '0.48rem 1rem',
              fontSize: '0.86rem',
              fontWeight: activeTab === 'settle' ? 700 : 600,
              color: activeTab === 'settle' ? 'var(--text)' : 'var(--muted)',
              background: 'transparent',
              border: 'none',
              boxShadow: 'none',
              borderRadius: '10px',
              opacity: isLocked ? 1 : 0.65,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
            }}
          >
            {activeTab === 'settle' && (
              <motion.span
                layoutId="trip-tab-pill"
                transition={SPRING}
                style={{
                  position: 'absolute',
                  inset: 0,
                  borderRadius: '10px',
                  background: '#ffffff',
                  boxShadow: '0 2px 6px rgba(26, 25, 24, 0.08)',
                }}
              />
            )}
            <span style={{ position: 'relative', zIndex: 1, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              {!isLocked && <Lock size={13} />}
              Settle Up
            </span>
          </button>
        </div>

        {isLocked && (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              fontSize: '0.8rem',
              fontWeight: 700,
              color: 'var(--accent)',
              background: 'var(--accent-soft)',
              padding: '0.32rem 0.7rem',
              borderRadius: '999px',
            }}
          >
            <Lock size={13} /> Locked &amp; Settling
          </span>
        )}
      </div>

      <AnimatePresence>
        {actionError && (
          <motion.p
            role="alert"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            style={{ color: 'var(--danger)', margin: 0, fontSize: '0.88rem', fontWeight: 500 }}
          >
            {actionError}
          </motion.p>
        )}

        {pdfNotice && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.7rem 0.95rem',
              borderRadius: '12px',
              background: 'rgba(15, 118, 110, 0.09)',
              border: '1px solid rgba(15, 118, 110, 0.2)',
              color: 'var(--accent)',
              fontSize: '0.86rem',
              fontWeight: 600,
            }}
          >
            <CheckCircle2 size={16} />
            {pdfNotice}
          </motion.div>
        )}
      </AnimatePresence>

      {activeTab === 'expenses' ? (
        <div style={{ display: 'grid', gap: '1.25rem' }}>
          {isLocked ? (
            <section
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.65rem',
                padding: '0.85rem 1rem',
                borderRadius: '12px',
                background: 'rgba(15, 118, 110, 0.07)',
                border: '1px solid rgba(15, 118, 110, 0.2)',
                color: 'var(--accent)',
                fontSize: '0.86rem',
                fontWeight: 600,
              }}
            >
              <Lock size={16} style={{ flexShrink: 0 }} />
              <span>
                This trip is locked for settlement. Expenses are in read-only preview mode so balances never shift.
              </span>
            </section>
          ) : user ? (
            <AddExpenseForm
              key={`${trip.id}-${trip.members.length}-${isHost ? 'host' : 'member'}`}
              members={trip.members}
              onAdd={handleAddExpense}
              isHost={isHost}
              currentUserId={user.id}
            />
          ) : (
            <section
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '1rem',
                flexWrap: 'wrap',
              }}
            >
              <div>
                <h3 style={{ margin: '0 0 0.2rem' }}>Sign in to add or manage bills</h3>
                <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--muted)' }}>
                  Only the person who added a bill (or the room host) can edit or delete it.
                </p>
              </div>
              <button
                type="button"
                onClick={onSignIn}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.5rem 0.95rem',
                  fontSize: '0.85rem',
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
            </section>
          )}

          <section>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '0.85rem',
              }}
            >
              <h3 style={{ margin: 0, fontSize: '1.08rem' }}>Expense Feed</h3>
              {trip.expenses.length > 0 && (
                <span style={{ fontSize: '0.8rem', color: 'var(--muted)', fontWeight: 600 }}>
                  {trip.expenses.length} {trip.expenses.length === 1 ? 'bill' : 'bills'}
                </span>
              )}
            </div>

            {trip.expenses.length === 0 ? (
              <div
                style={{
                  textAlign: 'center',
                  padding: '2rem 1rem',
                  color: 'var(--muted)',
                  display: 'grid',
                  gap: '0.4rem',
                  justifyItems: 'center',
                }}
              >
                <Receipt size={26} opacity={0.45} />
                <p style={{ margin: 0, fontWeight: 600, color: 'var(--text)' }}>No expenses yet</p>
                <p style={{ margin: 0, fontSize: '0.86rem' }}>
                  Add your first bill above to start tracking.
                </p>
              </div>
            ) : (
              <>
                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '0.6rem' }}>
                  <AnimatePresence initial={false}>
                    {[...trip.expenses].reverse().map((exp) => {
                      const isEditing = !isLocked && editingId === exp.id;
                      const isConfirming = !isLocked && confirmDeleteId === exp.id;
                      const canModify = canModifyExpense(exp);

                      return (
                        <motion.li
                          key={exp.id}
                          layout
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.96 }}
                          transition={SPRING}
                          style={{ padding: '0.85rem 1rem' }}
                        >
                          {isEditing ? (
                            <div style={{ display: 'grid', gap: '0.7rem' }}>
                              <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: '0.6rem' }}>
                                <input
                                  type="text"
                                  autoComplete="off"
                                  value={editTitle}
                                  onChange={(e) => setEditTitle(e.target.value)}
                                  placeholder="What for?"
                                />
                                <input
                                  type="number"
                                  step="0.01"
                                  autoComplete="off"
                                  value={editAmount}
                                  onChange={(e) => setEditAmount(e.target.value)}
                                  placeholder="Amount (₹)"
                                />
                              </div>

                              {isHost ? (
                                <select
                                  value={editPaidBy}
                                  onChange={(e) => setEditPaidBy(e.target.value)}
                                >
                                  {trip.members.map((m) => (
                                    <option key={m.id} value={m.id}>
                                      Paid by {m.name}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <div style={{ fontSize: '0.84rem', color: 'var(--muted)' }}>
                                  Paid by <strong style={{ color: 'var(--text)' }}>{memberById[exp.paidBy] ?? 'You'}</strong> (locked)
                                </div>
                              )}

                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem', fontSize: '0.85rem' }}>
                                {trip.members.map((m) => (
                                  <label
                                    key={m.id}
                                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', cursor: 'pointer' }}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={editParticipants.includes(m.id)}
                                      onChange={() => toggleEditParticipant(m.id)}
                                    />
                                    {m.name}
                                  </label>
                                ))}
                              </div>

                              <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                                <button
                                  type="button"
                                  onClick={cancelEdit}
                                  disabled={savingEdit}
                                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.82rem' }}
                                >
                                  <X size={14} /> Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleSaveEdit(exp)}
                                  disabled={savingEdit}
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.3rem',
                                    fontSize: '0.82rem',
                                    background: 'var(--accent)',
                                    color: '#fff',
                                    border: 'none',
                                  }}
                                >
                                  <Check size={14} />
                                  {savingEdit ? 'Saving...' : 'Save'}
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                gap: '1rem',
                              }}
                            >
                              <div style={{ minWidth: 0 }}>
                                <strong style={{ display: 'block', fontSize: '0.96rem' }}>
                                  {capFirst(exp.title)}
                                </strong>
                                <div style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>
                                  Paid by {memberById[exp.paidBy] ?? 'Unknown'} · Split among{' '}
                                  {exp.participants.map((id) => memberById[id] ?? 'Unknown').join(', ')}
                                </div>
                              </div>

                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexShrink: 0 }}>
                                <strong style={{ fontSize: '0.98rem', marginRight: '0.2rem', whiteSpace: 'nowrap' }}>
                                  {formatPaise(exp.amountPaise, trip.currency)}
                                </strong>

                                {canModify ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => startEdit(exp)}
                                      aria-label={`Edit ${exp.title}`}
                                      title="Edit expense"
                                      style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        padding: '0.4rem',
                                        borderRadius: '9px',
                                      }}
                                    >
                                      <Pencil size={14} />
                                    </button>

                                    {isConfirming ? (
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteExpense(exp.id)}
                                        onBlur={() => setConfirmDeleteId(null)}
                                        style={{
                                          padding: '0.32rem 0.6rem',
                                          fontSize: '0.76rem',
                                          fontWeight: 700,
                                          color: '#fff',
                                          background: 'var(--danger)',
                                          border: 'none',
                                          borderRadius: '9px',
                                        }}
                                      >
                                        Delete?
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteId(exp.id)}
                                        aria-label={`Delete ${exp.title}`}
                                        title="Delete expense"
                                        style={{
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          padding: '0.4rem',
                                          borderRadius: '9px',
                                          color: 'var(--danger)',
                                        }}
                                      >
                                        <Trash2 size={14} />
                                      </button>
                                    )}
                                  </>
                                ) : null}
                              </div>
                            </div>
                          )}
                        </motion.li>
                      );
                    })}
                  </AnimatePresence>
                </ul>

                {/* Footer: Approvals + Ready to Settle + Host Lock & Settle */}
                <div
                  style={{
                    marginTop: '1rem',
                    paddingTop: '1rem',
                    borderTop: '1px solid rgba(26, 25, 24, 0.08)',
                    display: 'grid',
                    gap: '0.85rem',
                  }}
                >
                  {isLocked ? (
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '0.6rem',
                      }}
                    >
                      <button
                        type="button"
                        onClick={handleDownloadPdfAgain}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.4rem',
                          fontSize: '0.85rem',
                          fontWeight: 600,
                        }}
                      >
                        <FileDown size={15} />
                        Download Summary PDF
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveTab('settle')}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.4rem',
                          fontSize: '0.86rem',
                          fontWeight: 700,
                          background: 'var(--accent)',
                          color: '#fff',
                          border: 'none',
                          padding: '0.5rem 1rem',
                          borderRadius: '10px',
                        }}
                      >
                        Go to Settle Up
                        <ArrowRight size={15} />
                      </button>
                    </div>
                  ) : (
                    <>
                      {/* Approvals pills */}
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.45rem',
                          flexWrap: 'wrap',
                          fontSize: '0.84rem',
                        }}
                      >
                        <span style={{ color: 'var(--muted)', fontWeight: 600 }}>
                          Approvals ({readyCount}/{totalMembers}):
                        </span>
                        {trip.members.map((m) => {
                          const ok = readyIds.has(m.id);
                          return (
                            <span
                              key={m.id}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.28rem',
                                padding: '0.24rem 0.65rem',
                                borderRadius: '999px',
                                fontSize: '0.78rem',
                                fontWeight: 600,
                                background: ok
                                  ? 'rgba(15, 118, 110, 0.12)'
                                  : 'rgba(26, 25, 24, 0.06)',
                                color: ok ? 'var(--accent)' : 'var(--muted)',
                              }}
                            >
                              {ok ? '✓' : '•'} {m.name}
                            </span>
                          );
                        })}
                      </div>

                      {/* Ready toggle & Host Lock button */}
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          flexWrap: 'wrap',
                          gap: '0.6rem',
                        }}
                      >
                        {user ? (
                          <button
                            type="button"
                            disabled={isReadyBusy}
                            onClick={handleToggleReady}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.4rem',
                              fontSize: '0.85rem',
                              fontWeight: 600,
                              padding: '0.48rem 0.95rem',
                              borderRadius: '10px',
                              background: isUserReady ? 'rgba(15, 118, 110, 0.12)' : '#fff',
                              color: isUserReady ? 'var(--accent)' : 'var(--text)',
                              border: isUserReady
                                ? '1px solid rgba(15, 118, 110, 0.35)'
                                : '1px solid rgba(26, 25, 24, 0.14)',
                            }}
                          >
                            <ShieldCheck size={15} />
                            {isUserReady
                              ? 'Ready to Settle ✓'
                              : 'I Agree / Ready to Settle'}
                          </button>
                        ) : (
                          <span style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>
                            Sign in to mark ready
                          </span>
                        )}

                        {isHost && !confirmLock && (
                          <button
                            type="button"
                            disabled={!allMembersReady}
                            onClick={() => setConfirmLock(true)}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.4rem',
                              fontSize: '0.86rem',
                              fontWeight: 700,
                              padding: '0.5rem 1rem',
                              borderRadius: '10px',
                              border: 'none',
                              background: allMembersReady
                                ? 'var(--accent)'
                                : 'rgba(26, 25, 24, 0.08)',
                              color: allMembersReady ? '#fff' : 'var(--muted)',
                              cursor: allMembersReady ? 'pointer' : 'not-allowed',
                            }}
                          >
                            <Lock size={14} />
                            {allMembersReady
                              ? 'Lock & Settle →'
                              : `Waiting (${readyCount}/${totalMembers})`}
                          </button>
                        )}
                      </div>

                      {/* Host confirmation bar */}
                      <AnimatePresence>
                        {isHost && confirmLock && (
                          <motion.div
                            initial={{ opacity: 0, y: -4 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -4 }}
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              flexWrap: 'wrap',
                              gap: '0.75rem',
                              padding: '0.75rem 1rem',
                              borderRadius: '12px',
                              background: 'rgba(217, 119, 6, 0.09)',
                              border: '1px solid rgba(217, 119, 6, 0.25)',
                            }}
                          >
                            <span style={{ fontSize: '0.86rem', fontWeight: 600, color: '#92400e' }}>
                              All {totalMembers} members agreed! Lock permanently?
                            </span>
                            <div style={{ display: 'flex', gap: '0.5rem' }}>
                              <button
                                type="button"
                                disabled={isLocking}
                                onClick={() => setConfirmLock(false)}
                                style={{ fontSize: '0.82rem', padding: '0.4rem 0.8rem' }}
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                disabled={isLocking}
                                onClick={handleLockTrip}
                                style={{
                                  fontSize: '0.84rem',
                                  fontWeight: 700,
                                  padding: '0.42rem 0.95rem',
                                  borderRadius: '9px',
                                  border: 'none',
                                  background: 'var(--accent)',
                                  color: '#fff',
                                }}
                              >
                                {isLocking ? 'Locking...' : 'Confirm & Lock'}
                              </button>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </>
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      ) : (
        <SettleUpView
          trip={trip}
          user={user}
          isHost={isHost}
          onTripUpdate={setTrip}
          onDownloadPdf={handleDownloadPdfAgain}
        />
      )}
    </main>
  );
}
