import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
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
} from 'lucide-react';
import { getTrip, addExpense, updateExpense, deleteExpense } from '../utils/storage.js';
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
  const [trip, setTrip] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [activeTab, setActiveTab] = useState('expenses');
  const [copiedLink, setCopiedLink] = useState(false);
  const [actionError, setActionError] = useState('');

  // Submit / lock state
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [pdfNotice, setPdfNotice] = useState('');

  // Inline edit state
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editPaidBy, setEditPaidBy] = useState('');
  const [editParticipants, setEditParticipants] = useState([]);
  const [savingEdit, setSavingEdit] = useState(false);

  // Two-tap delete confirm state
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const fetchTrip = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    setActionError('');
    try {
      const data = await getTrip(tripId);
      setTrip(data);
    } catch {
      setLoadError("Couldn't load, try again.");
    } finally {
      setLoading(false);
    }
  }, [tripId]);

  useEffect(() => {
    fetchTrip();
  }, [fetchTrip]);

  function canModifyExpense(exp) {
    // Allow legacy expenses/trips with no creator recorded
    if (!exp.createdBy && !trip?.createdBy) return true;
    if (!user) return false;
    return user.id === exp.createdBy || user.id === trip?.createdBy;
  }

  async function handleAddExpense(expenseData) {
    if (!user) {
      setActionError('Please sign in with Google to add expenses.');
      return;
    }
    const updated = await addExpense(trip.id, expenseData);
    setTrip(updated);
    if (isSubmitted) setIsSubmitted(false);
  }

  function startEdit(exp) {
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
        paidBy: editPaidBy,
        participants: editParticipants,
      });
      setTrip(updated);
      setEditingId(null);
      if (isSubmitted) setIsSubmitted(false);
    } catch (err) {
      setActionError(err.message || 'Could not update expense.');
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDeleteExpense(expenseId) {
    setActionError('');
    try {
      const updated = await deleteExpense(trip.id, expenseId);
      setTrip(updated);
      setConfirmDeleteId(null);
      if (isSubmitted && updated.expenses.length === 0) {
        setIsSubmitted(false);
        setActiveTab('expenses');
      }
    } catch (err) {
      setActionError(err.message || 'Could not delete expense.');
    }
  }

  function handleSubmitAndGenerate() {
    if (!trip || trip.expenses.length === 0) {
      setActionError('Add at least one expense before submitting.');
      return;
    }

    setActionError('');
    setIsSubmitted(true);
    setActiveTab('settle');
    setPdfNotice('Submitted! Click "Download Summary PDF" whenever you want to save or share it.');
    setTimeout(() => setPdfNotice(''), 4000);
  }

  function handleRevertToEdit() {
    setIsSubmitted(false);
    setActiveTab('expenses');
    setPdfNotice('');
    setActionError('');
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

  // Name-match access gate: only the room creator or a member whose Google name matches can enter
  const googleName = (
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    ''
  ).trim();
  const isCreator = Boolean(user && trip.createdBy && user.id === trip.createdBy);
  const nameMatchesMember = trip.members.some(
    (m) => m.name.trim().toLowerCase() === googleName.toLowerCase()
  );

  if (trip.createdBy && !isCreator && !nameMatchesMember) {
    return (
      <main
        style={{
          maxWidth: '480px',
          margin: '4rem auto',
          padding: '2rem 1.5rem',
          textAlign: 'center',
          display: 'grid',
          gap: '0.85rem',
          justifyItems: 'center',
          borderRadius: '16px',
          border: '1px solid var(--border)',
          background: '#ffffff',
        }}
      >
        <Lock size={28} color="var(--danger)" />
        <h2 style={{ margin: 0 }}>Access Restricted</h2>
        <p style={{ margin: 0, color: 'var(--muted)', fontSize: '0.9rem', lineHeight: 1.5 }}>
          You are signed in as <strong>{googleName || user?.email}</strong>, which isn&apos;t listed
          in <strong>{trip.name}</strong>. Ask the room creator to add your exact Google name.
        </p>
        <Link
          to="/"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.35rem',
            fontWeight: 600,
          }}
        >
          <ArrowLeft size={15} />
          Back to Home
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
              {trip.members.length} members · Total:{' '}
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
        </div>
      </header>

      {/* Animated Pill Tab Bar (Settle Up locked until submitted) */}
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
              if (!isSubmitted) {
                setActionError('Submit your expenses below to unlock Settle Up.');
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
              opacity: isSubmitted ? 1 : 0.65,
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
              {!isSubmitted && <Lock size={13} />}
              Settle Up
            </span>
          </button>
        </div>

        {isSubmitted && (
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
            <CheckCircle2 size={14} /> Submitted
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
          {user ? (
            <AddExpenseForm
              key={trip.id}
              members={trip.members}
              onAdd={handleAddExpense}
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
                  Only the person who added a bill (or the room creator) can edit or delete it.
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
                      const isEditing = editingId === exp.id;
                      const isConfirming = confirmDeleteId === exp.id;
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
                                <strong style={{ fontSize: '0.98rem', marginRight: '0.2rem' }}>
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
                                ) : (
                                  <span
                                    title="Only the bill creator or room creator can edit or delete this"
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      color: 'var(--muted)',
                                      padding: '0.4rem',
                                      opacity: 0.6,
                                    }}
                                  >
                                    <Lock size={13} />
                                  </span>
                                )}
                              </div>
                            </div>
                          )}
                        </motion.li>
                      );
                    })}
                  </AnimatePresence>
                </ul>

                {/* Submit & Settle Up Action Bar */}
                <div
                  style={{
                    marginTop: '1.25rem',
                    paddingTop: '1.1rem',
                    borderTop: '1px solid var(--border)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '0.75rem',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <div style={{ fontSize: '0.84rem', color: 'var(--muted)' }}>
                    Done adding bills? Submit to unlock Settle Up &amp; download the summary PDF.
                  </div>
                  <motion.button
                    type="button"
                    whileHover={{ y: -1.5 }}
                    whileTap={{ scale: 0.97 }}
                    transition={SPRING}
                    onClick={handleSubmitAndGenerate}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      background: 'var(--accent)',
                      color: '#ffffff',
                      border: 'none',
                      padding: '0.72rem 1.15rem',
                      fontWeight: 700,
                      boxShadow: '0 8px 20px -6px rgba(15, 118, 110, 0.35)',
                    }}
                  >
                    <span>Submit &amp; Settle Up</span>
                    <ArrowRight size={16} />
                  </motion.button>
                </div>
              </>
            )}
          </section>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: '1rem' }}>
          {/* Action bar above Settle Up */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '0.65rem',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <button
              type="button"
              onClick={handleRevertToEdit}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                fontSize: '0.85rem',
                fontWeight: 600,
              }}
            >
              <ArrowLeft size={15} />
              Edit / Add More Expenses
            </button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={SPRING}
              onClick={handleDownloadPdfAgain}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                fontSize: '0.85rem',
                fontWeight: 700,
                background: 'var(--accent)',
                color: '#ffffff',
                border: 'none',
              }}
            >
              <FileDown size={15} />
              Download Summary PDF
            </motion.button>
          </div>

          <SettleUpView trip={trip} user={user} onSignIn={onSignIn} />
        </div>
      )}
    </main>
  );
}
