import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Copy, Check, Trash2, RotateCcw } from 'lucide-react';
import { getTrip, addExpense, deleteExpense } from '../utils/storage.js';
import { formatPaise } from '../utils/format.js';
import AddExpenseForm from '../components/AddExpenseForm.jsx';
import SettleUpView from '../components/SettleUpView.jsx';

export default function TripRoom() {
  const { tripId } = useParams();
  const [trip, setTrip] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [activeTab, setActiveTab] = useState('expenses');
  const [copiedLink, setCopiedLink] = useState(false);
  const [actionError, setActionError] = useState('');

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

  async function handleAddExpense(expenseData) {
    const updated = await addExpense(trip.id, expenseData);
    setTrip(updated);
  }

  async function handleDeleteExpense(expenseId) {
    setActionError('');
    try {
      const updated = await deleteExpense(trip.id, expenseId);
      setTrip(updated);
    } catch (err) {
      setActionError(err.message || 'Could not delete expense.');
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
      <main style={{ maxWidth: '640px', margin: '3rem auto', padding: '0 1rem' }}>
        <p style={{ color: '#555' }}>Loading trip...</p>
      </main>
    );
  }

  if (loadError) {
    return (
      <main style={{ maxWidth: '640px', margin: '3rem auto', padding: '0 1rem' }}>
        <h2>{loadError}</h2>
        <p style={{ color: '#555' }}>
          Check your internet connection or try again in a moment.
        </p>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <button
            type="button"
            onClick={fetchTrip}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              padding: '0.5rem 0.9rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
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
      <main style={{ maxWidth: '640px', margin: '3rem auto', padding: '0 1rem' }}>
        <h2>Trip not found</h2>
        <p style={{ color: '#555' }}>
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

  return (
    <main style={{ maxWidth: '640px', margin: '2rem auto', padding: '0 1rem', display: 'grid', gap: '1.25rem' }}>
      <header style={{ display: 'grid', gap: '0.5rem' }}>
        <Link
          to="/"
          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.9rem', color: '#555', textDecoration: 'none' }}
        >
          <ArrowLeft size={15} />
          All Trips / Home
        </Link>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
          <div>
            <h1 style={{ margin: 0 }}>{trip.name}</h1>
            <p style={{ margin: '0.2rem 0 0', color: '#555', fontSize: '0.95rem' }}>
              {trip.members.length} members · Total: <strong>{formatPaise(totalSpendPaise, trip.currency)}</strong>
            </p>
          </div>

          <button
            type="button"
            onClick={handleCopyLink}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              padding: '0.45rem 0.8rem',
              fontSize: '0.85rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {copiedLink ? <Check size={15} /> : <Copy size={15} />}
            {copiedLink ? 'Link Copied!' : 'Share Link'}
          </button>
        </div>
      </header>

      <div style={{ display: 'flex', gap: '0.5rem', borderBottom: '1px solid #e5e7eb', paddingBottom: '0.5rem' }}>
        <button
          type="button"
          onClick={() => setActiveTab('expenses')}
          style={{
            padding: '0.45rem 0.9rem',
            fontWeight: activeTab === 'expenses' ? 700 : 400,
            cursor: 'pointer',
          }}
        >
          Expenses ({trip.expenses.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('settle')}
          style={{
            padding: '0.45rem 0.9rem',
            fontWeight: activeTab === 'settle' ? 700 : 400,
            cursor: 'pointer',
          }}
        >
          Settle Up
        </button>
      </div>

      {actionError && (
        <p role="alert" style={{ color: '#b91c1c', margin: 0, fontSize: '0.9rem' }}>
          {actionError}
        </p>
      )}

      {activeTab === 'expenses' ? (
        <div style={{ display: 'grid', gap: '1.25rem' }}>
          <AddExpenseForm
            key={trip.id}
            members={trip.members}
            onAdd={handleAddExpense}
          />

          <section>
            <h3 style={{ margin: '0 0 0.5rem' }}>Expense Feed</h3>
            {trip.expenses.length === 0 ? (
              <p style={{ color: '#555', margin: 0 }}>No expenses yet. Add your first bill above!</p>
            ) : (
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '0.5rem' }}>
                {[...trip.expenses].reverse().map((exp) => (
                  <li
                    key={exp.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '1rem',
                      padding: '0.65rem 0.85rem',
                      border: '1px solid #e5e7eb',
                      borderRadius: '6px',
                    }}
                  >
                    <div>
                      <strong>{exp.title}</strong>
                      <div style={{ fontSize: '0.85rem', color: '#555' }}>
                        Paid by {memberById[exp.paidBy] ?? 'Unknown'} · Split among{' '}
                        {exp.participants.map((id) => memberById[id] ?? 'Unknown').join(', ')}
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <strong>{formatPaise(exp.amountPaise, trip.currency)}</strong>
                      <button
                        type="button"
                        onClick={() => handleDeleteExpense(exp.id)}
                        aria-label={`Delete ${exp.title}`}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          padding: '0.35rem',
                          cursor: 'pointer',
                        }}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      ) : (
        <SettleUpView trip={trip} />
      )}
    </main>
  );
}
