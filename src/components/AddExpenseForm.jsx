import { useState } from 'react';
import { Plus, Lock } from 'lucide-react';
import { parseToPaise } from '../utils/format.js';

export default function AddExpenseForm({
  members,
  onAdd,
  isHost = false,
  currentUserId = '',
}) {
  const defaultPaidBy = isHost
    ? (currentUserId || members[0]?.id || '')
    : (currentUserId || members[0]?.id || '');

  const [title, setTitle] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [paidBy, setPaidBy] = useState(defaultPaidBy);
  const [participants, setParticipants] = useState(() =>
    members.map((m) => m.id)
  );
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const currentMember = members.find((m) => m.id === currentUserId);
  const lockedPaidByName = currentMember?.name || 'You';

  function toggleParticipant(memberId) {
    setParticipants((prev) =>
      prev.includes(memberId)
        ? prev.filter((id) => id !== memberId)
        : [...prev, memberId]
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('Enter an expense title.');
      return;
    }

    let amountPaise;
    try {
      amountPaise = parseToPaise(amountInput);
    } catch (err) {
      setError(err.message);
      return;
    }

    if (participants.length === 0) {
      setError('Select at least one participant.');
      return;
    }

    const finalPaidBy = isHost ? paidBy : (currentUserId || paidBy);

    try {
      setSaving(true);
      await onAdd({
        title: cleanTitle,
        amountPaise,
        paidBy: finalPaidBy,
        participants,
      });
      setTitle('');
      setAmountInput('');
    } catch (err) {
      setError(err.message || 'Could not add expense.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      autoComplete="off"
      style={{
        display: 'grid',
        gap: '0.85rem',
        padding: '1rem',
        border: '1px solid #e5e7eb',
        borderRadius: '8px',
      }}
    >
      <h3 style={{ margin: 0 }}>Add Expense</h3>

      <div style={{ display: 'grid', gap: '0.75rem', gridTemplateColumns: '1fr 1fr' }}>
        <div>
          <label
            htmlFor="exp-title"
            style={{ display: 'block', fontSize: '0.9rem', fontWeight: 600, marginBottom: '0.25rem' }}
          >
            What for?
          </label>
          <input
            id="exp-title"
            name="bill_title_no_autofill"
            type="text"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            data-lpignore="true"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            style={{ width: '100%', padding: '0.55rem', fontSize: '0.95rem' }}
          />
        </div>

        <div>
          <label
            htmlFor="exp-amount"
            style={{ display: 'block', fontSize: '0.9rem', fontWeight: 600, marginBottom: '0.25rem' }}
          >
            Amount (₹)
          </label>
          <input
            id="exp-amount"
            name="bill_amount_no_autofill"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            data-lpignore="true"
            value={amountInput}
            onChange={(e) => setAmountInput(e.target.value)}
            required
            style={{ width: '100%', padding: '0.55rem', fontSize: '0.95rem' }}
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="exp-paid-by"
          style={{ display: 'block', fontSize: '0.9rem', fontWeight: 600, marginBottom: '0.25rem' }}
        >
          Paid by
        </label>
        {isHost ? (
          <select
            id="exp-paid-by"
            value={paidBy}
            onChange={(e) => setPaidBy(e.target.value)}
            style={{ width: '100%', padding: '0.55rem', fontSize: '0.95rem' }}
          >
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        ) : (
          <div
            id="exp-paid-by"
            style={{
              width: '100%',
              padding: '0.55rem 0.65rem',
              fontSize: '0.95rem',
              borderRadius: '8px',
              border: '1px solid #e5e7eb',
              background: 'rgba(15, 118, 110, 0.05)',
              color: '#374151',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.5rem',
            }}
          >
            <span>
              <strong>{lockedPaidByName}</strong> (You)
            </span>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.25rem',
                fontSize: '0.75rem',
                color: '#6b7280',
                fontWeight: 600,
              }}
            >
              <Lock size={12} /> Host-only
            </span>
          </div>
        )}
      </div>

      <fieldset style={{ border: 'none', padding: 0, margin: 0 }}>
        <legend style={{ fontSize: '0.9rem', fontWeight: 600, marginBottom: '0.35rem' }}>
          Split equally among
        </legend>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
          {members.map((m) => (
            <label
              key={m.id}
              style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', cursor: 'pointer' }}
            >
              <input
                type="checkbox"
                checked={participants.includes(m.id)}
                onChange={() => toggleParticipant(m.id)}
              />
              {m.name}
            </label>
          ))}
        </div>
      </fieldset>

      {error && (
        <p role="alert" style={{ color: '#b91c1c', margin: 0, fontSize: '0.9rem' }}>
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={saving}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '0.4rem',
          padding: '0.65rem',
          fontSize: '0.95rem',
          fontWeight: 600,
          cursor: saving ? 'not-allowed' : 'pointer',
        }}
      >
        <Plus size={16} />
        {saving ? 'Adding...' : 'Add Expense'}
      </button>
    </form>
  );
}
