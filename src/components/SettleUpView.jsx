import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  IndianRupee,
  CheckCircle2,
  Smartphone,
  Copy,
  Check,
  Clock,
  ShieldCheck,
  RotateCcw,
  XCircle,
  UserCheck,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { computeBalances, simplifyTransfers } from '../utils/settle.js';
import { formatPaise } from '../utils/format.js';
import {
  getSettlements,
  upsertSettlement,
  deleteSettlement,
} from '../utils/storage.js';

function buildUpiUrl({ upiId, payeeName, amountPaise, note }) {
  const amount = (amountPaise / 100).toFixed(2);
  const params = new URLSearchParams({
    pa: upiId.trim(),
    pn: payeeName,
    am: amount,
    cu: 'INR',
    tn: note,
  });
  return `upi://pay?${params.toString()}`;
}

function getTransferKey(t) {
  return `${t.from}__${t.to}__${t.amountPaise}`;
}

export default function SettleUpView({ trip }) {
  const userStorageKey = `evenly_active_member_${trip.id}`;

  const [activeMemberId, setActiveMemberId] = useState(() => {
    try {
      const saved = localStorage.getItem(userStorageKey);
      return saved && trip.members.some((m) => m.id === saved) ? saved : '';
    } catch {
      return '';
    }
  });

  const [upiByMember, setUpiByMember] = useState({});
  const [expandedUpiKey, setExpandedUpiKey] = useState(null);
  const [markingKey, setMarkingKey] = useState(null);
  const [utrInput, setUtrInput] = useState('');
  const [copiedSummary, setCopiedSummary] = useState(false);

  // Synced from Supabase: { [transferKey]: { status: 'pending' | 'confirmed', utr: string, updatedAt: number } }
  const [settlements, setSettlements] = useState({});
  const [loadingSettlements, setLoadingSettlements] = useState(true);
  const [busyKey, setBusyKey] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    try {
      if (activeMemberId) {
        localStorage.setItem(userStorageKey, activeMemberId);
      } else {
        localStorage.removeItem(userStorageKey);
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [activeMemberId, userStorageKey]);

  const loadSettlements = useCallback(async () => {
    setLoadingSettlements(true);
    setErrorMsg('');
    try {
      const data = await getSettlements(trip.id);
      setSettlements(data);
    } catch (err) {
      setErrorMsg(err.message || 'Could not load payment statuses.');
    } finally {
      setLoadingSettlements(false);
    }
  }, [trip.id]);

  useEffect(() => {
    loadSettlements();
  }, [loadSettlements]);

  const memberById = useMemo(
    () => Object.fromEntries(trip.members.map((m) => [m.id, m.name])),
    [trip.members]
  );

  const { balances, transfers } = useMemo(() => {
    const computed = computeBalances(trip.members, trip.expenses);
    const simplified = simplifyTransfers(computed);
    return { balances: computed, transfers: simplified };
  }, [trip.members, trip.expenses]);

  const confirmedCount = transfers.filter(
    (t) => settlements[getTransferKey(t)]?.status === 'confirmed'
  ).length;
  const allClosed = transfers.length > 0 && confirmedCount === transfers.length;

  async function handleMarkPaid(tKey) {
    setErrorMsg('');
    setBusyKey(tKey);
    try {
      const updated = await upsertSettlement(trip.id, tKey, 'pending', utrInput.trim());
      setSettlements(updated);
      setMarkingKey(null);
      setUtrInput('');
      setExpandedUpiKey(null);
    } catch (err) {
      setErrorMsg(err.message || 'Could not submit payment status.');
    } finally {
      setBusyKey(null);
    }
  }

  async function handleConfirmReceived(tKey) {
    setErrorMsg('');
    setBusyKey(tKey);
    try {
      const updated = await upsertSettlement(trip.id, tKey, 'confirmed');
      setSettlements(updated);
    } catch (err) {
      setErrorMsg(err.message || 'Could not confirm receipt.');
    } finally {
      setBusyKey(null);
    }
  }

  async function handleResetStatus(tKey) {
    setErrorMsg('');
    setBusyKey(tKey);
    try {
      const updated = await deleteSettlement(trip.id, tKey);
      setSettlements(updated);
    } catch (err) {
      setErrorMsg(err.message || 'Could not reset payment status.');
    } finally {
      setBusyKey(null);
    }
  }

  async function handleCopySummary() {
    const lines = [
      `${trip.name} — Settlement Summary`,
      ...transfers.map((t) => {
        const status = settlements[getTransferKey(t)]?.status;
        const badge =
          status === 'confirmed'
            ? ' [PAID]'
            : status === 'pending'
            ? ' [PENDING]'
            : '';
        return `${memberById[t.from] ?? t.from} → ${memberById[t.to] ?? t.to}: ${formatPaise(
          t.amountPaise,
          trip.currency
        )}${badge}`;
      }),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2000);
    } catch {
      // Ignore clipboard failure silently
    }
  }

  if (trip.expenses.length === 0) {
    return (
      <section>
        <h3 style={{ margin: '0 0 0.4rem' }}>Settle Up</h3>
        <p style={{ color: 'var(--muted)', margin: 0 }}>
          Add some expenses first to see who owes whom.
        </p>
      </section>
    );
  }

  if (transfers.length === 0) {
    return (
      <section style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
        <CheckCircle2 size={20} color="#10b981" />
        <div>
          <h3 style={{ margin: 0 }}>All settled up!</h3>
          <p style={{ color: 'var(--muted)', margin: '0.15rem 0 0', fontSize: '0.9rem' }}>
            Everyone&apos;s balance is ₹0.00.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section style={{ display: 'grid', gap: '1.25rem' }}>
      {errorMsg && (
        <p
          role="alert"
          style={{
            margin: 0,
            padding: '0.65rem 0.9rem',
            borderRadius: '10px',
            background: 'rgba(239, 68, 68, 0.1)',
            color: 'var(--danger)',
            fontSize: '0.85rem',
            fontWeight: 500,
          }}
        >
          {errorMsg}
        </p>
      )}

      {/* Who are you? Identity Picker */}
      <div
        style={{
          display: 'grid',
          gap: '0.55rem',
          padding: '0.85rem 1rem',
          borderRadius: '12px',
          background: 'rgba(15, 118, 110, 0.06)',
          border: '1px solid rgba(15, 118, 110, 0.18)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.4rem',
            fontSize: '0.84rem',
            fontWeight: 700,
            color: 'var(--text)',
          }}
        >
          <UserCheck size={15} color="var(--accent)" />
          <span>
            {activeMemberId
              ? `Viewing as ${memberById[activeMemberId]}`
              : 'Who are you? Select your name to pay or confirm:'}
          </span>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
          {trip.members.map((m) => {
            const isSelected = activeMemberId === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setActiveMemberId(isSelected ? '' : m.id);
                  setMarkingKey(null);
                  setExpandedUpiKey(null);
                }}
                style={{
                  padding: '0.35rem 0.75rem',
                  borderRadius: '999px',
                  fontSize: '0.82rem',
                  fontWeight: isSelected ? 700 : 500,
                  background: isSelected ? 'var(--accent)' : '#ffffff',
                  color: isSelected ? '#ffffff' : 'var(--text)',
                  border: isSelected ? '1px solid var(--accent)' : '1px solid var(--border)',
                }}
              >
                {m.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* All Closed Banner */}
      {allClosed && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.65rem',
            padding: '0.85rem 1rem',
            borderRadius: '12px',
            background: 'rgba(16, 185, 129, 0.12)',
            border: '1px solid rgba(16, 185, 129, 0.35)',
            color: '#065f46',
          }}
        >
          <ShieldCheck size={22} color="#10b981" />
          <div>
            <strong style={{ display: 'block', fontSize: '0.95rem' }}>
              All Settled &amp; Closed!
            </strong>
            <span style={{ fontSize: '0.82rem', opacity: 0.85 }}>
              All {transfers.length} transfer{transfers.length === 1 ? '' : 's'} have been
              confirmed received.
            </span>
          </div>
        </div>
      )}

      {/* Net Balances */}
      <div>
        <h3 style={{ margin: '0 0 0.65rem' }}>Net Balances</h3>
        <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '0.45rem' }}>
          {trip.members.map((m) => {
            const bal = balances[m.id] ?? 0;
            const isPositive = bal > 0;
            const isNegative = bal < 0;
            const isMe = activeMemberId === m.id;
            return (
              <li
                key={m.id}
                style={{
                  padding: '0.65rem 0.9rem',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <span style={{ fontWeight: isMe ? 700 : 500 }}>
                  {m.name} {isMe && <span style={{ fontSize: '0.75rem', color: 'var(--accent)' }}>(You)</span>}
                </span>
                <strong
                  style={{
                    color: isPositive ? '#34d399' : isNegative ? '#f87171' : 'var(--muted)',
                  }}
                >
                  {isPositive ? '+' : ''}
                  {formatPaise(bal, trip.currency)}
                </strong>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Transfers + Role-Locked Two-Sided Confirmation + UPI */}
      <div style={{ display: 'grid', gap: '0.65rem' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.5rem',
            flexWrap: 'wrap',
          }}
        >
          <h3 style={{ margin: 0 }}>
            Transfers ({confirmedCount}/{transfers.length} closed)
            {loadingSettlements && (
              <span style={{ marginLeft: '0.5rem', fontSize: '0.78rem', color: 'var(--muted)', fontWeight: 400 }}>
                Syncing...
              </span>
            )}
          </h3>
          <button
            type="button"
            onClick={handleCopySummary}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              padding: '0.35rem 0.7rem',
              fontSize: '0.8rem',
              fontWeight: 600,
            }}
          >
            {copiedSummary ? <Check size={14} /> : <Copy size={14} />}
            {copiedSummary ? 'Copied!' : 'Copy Summary'}
          </button>
        </div>

        <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '0.65rem' }}>
          {transfers.map((t) => {
            const fromName = memberById[t.from] ?? t.from;
            const toName = memberById[t.to] ?? t.to;
            const tKey = getTransferKey(t);
            const record = settlements[tKey];
            const status = record?.status ?? 'unpaid';
            const isBusy = busyKey === tKey;

            const isPayer = activeMemberId === t.from;
            const isReceiver = activeMemberId === t.to;

            const isUpiOpen = expandedUpiKey === tKey && status === 'unpaid' && isPayer;
            const isMarkingOpen = markingKey === tKey && status === 'unpaid' && isPayer;
            const upiId = upiByMember[t.to] ?? '';
            const isValidUpi = upiId.includes('@') && upiId.trim().length >= 5;

            const upiHref = isValidUpi
              ? buildUpiUrl({
                  upiId,
                  payeeName: toName,
                  amountPaise: t.amountPaise,
                  note: `${trip.name} - Evenly`,
                })
              : null;

            return (
              <li
                key={tKey}
                style={{
                  padding: '0.85rem 1rem',
                  display: 'grid',
                  gap: '0.7rem',
                  opacity: status === 'confirmed' ? 0.75 : 1,
                }}
              >
                {/* Top row: Names + Amount + Status/Actions */}
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '0.75rem',
                    flexWrap: 'wrap',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      fontWeight: 600,
                      textDecoration: status === 'confirmed' ? 'line-through' : 'none',
                    }}
                  >
                    <span>{fromName}</span>
                    <ArrowRight size={15} color={status === 'confirmed' ? '#9ca3af' : '#34d399'} />
                    <span>{toName}</span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <strong
                      style={{
                        color: status === 'confirmed' ? 'var(--muted)' : '#34d399',
                        fontSize: '1rem',
                        textDecoration: status === 'confirmed' ? 'line-through' : 'none',
                      }}
                    >
                      {formatPaise(t.amountPaise, trip.currency)}
                    </strong>

                    {status === 'unpaid' && isPayer && (
                      <>
                        {trip.currency === 'INR' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              setMarkingKey(null);
                              setExpandedUpiKey(isUpiOpen ? null : tKey);
                            }}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.3rem',
                              padding: '0.35rem 0.65rem',
                              fontSize: '0.8rem',
                              fontWeight: 600,
                            }}
                          >
                            <Smartphone size={13} />
                            {isUpiOpen ? 'Hide' : 'Pay UPI'}
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            setExpandedUpiKey(null);
                            setUtrInput('');
                            setMarkingKey(isMarkingOpen ? null : tKey);
                          }}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.3rem',
                            padding: '0.35rem 0.65rem',
                            fontSize: '0.8rem',
                            fontWeight: 600,
                            background: 'var(--accent)',
                            color: '#fff',
                            border: 'none',
                          }}
                        >
                          <Check size={13} />
                          I&apos;ve Paid
                        </button>
                      </>
                    )}

                    {status === 'unpaid' && !isPayer && (
                      <span
                        style={{
                          fontSize: '0.76rem',
                          color: 'var(--muted)',
                          fontWeight: 500,
                        }}
                      >
                        {isReceiver ? `Waiting for ${fromName} to pay` : 'Unpaid'}
                      </span>
                    )}

                    {status === 'pending' && (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.3rem',
                          padding: '0.25rem 0.6rem',
                          borderRadius: '999px',
                          fontSize: '0.76rem',
                          fontWeight: 700,
                          background: 'rgba(245, 158, 11, 0.14)',
                          color: '#b45309',
                        }}
                      >
                        <Clock size={12} />
                        Pending Confirmation
                      </span>
                    )}

                    {status === 'confirmed' && (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.3rem',
                          padding: '0.25rem 0.6rem',
                          borderRadius: '999px',
                          fontSize: '0.76rem',
                          fontWeight: 700,
                          background: 'rgba(16, 185, 129, 0.14)',
                          color: '#047857',
                        }}
                      >
                        <CheckCircle2 size={12} />
                        Paid &amp; Closed
                      </span>
                    )}
                  </div>
                </div>

                {/* Mark as Paid panel (only Payer) */}
                {isMarkingOpen && (
                  <div
                    style={{
                      display: 'grid',
                      gap: '0.6rem',
                      paddingTop: '0.65rem',
                      borderTop: '1px dashed var(--border)',
                    }}
                  >
                    <label style={{ display: 'grid', gap: '0.3rem', fontSize: '0.82rem', color: 'var(--muted)' }}>
                      Optional: Enter 12-digit UPI Ref / UTR number so {toName} can verify
                      <input
                        type="text"
                        placeholder="e.g. 436512345678"
                        value={utrInput}
                        onChange={(e) => setUtrInput(e.target.value)}
                      />
                    </label>
                    <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setMarkingKey(null)}
                        style={{ fontSize: '0.8rem', padding: '0.35rem 0.7rem' }}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleMarkPaid(tKey)}
                        style={{
                          fontSize: '0.8rem',
                          padding: '0.35rem 0.8rem',
                          fontWeight: 700,
                          background: 'var(--accent)',
                          color: '#fff',
                          border: 'none',
                        }}
                      >
                        {isBusy ? 'Saving...' : 'Submit as Paid'}
                      </button>
                    </div>
                  </div>
                )}

                {/* Pending Confirmation panel (Confirm/Reject locked to Receiver) */}
                {status === 'pending' && (
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '0.6rem',
                      paddingTop: '0.65rem',
                      borderTop: '1px dashed var(--border)',
                      fontSize: '0.82rem',
                    }}
                  >
                    <div style={{ color: 'var(--muted)' }}>
                      {isReceiver
                        ? `Did you receive ${formatPaise(t.amountPaise, trip.currency)} from ${fromName}?`
                        : `Waiting for ${toName} to confirm.`}
                      {record?.utr && (
                        <span>
                          {' '}
                          · UTR: <strong style={{ color: 'var(--text)' }}>{record.utr}</strong>
                        </span>
                      )}
                    </div>

                    {isReceiver ? (
                      <div style={{ display: 'flex', gap: '0.45rem' }}>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleResetStatus(tKey)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.25rem',
                            padding: '0.3rem 0.6rem',
                            fontSize: '0.78rem',
                            color: 'var(--danger)',
                          }}
                        >
                          <XCircle size={13} />
                          Not Received
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleConfirmReceived(tKey)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.25rem',
                            padding: '0.3rem 0.65rem',
                            fontSize: '0.78rem',
                            fontWeight: 700,
                            background: '#10b981',
                            color: '#022c22',
                            border: 'none',
                          }}
                        >
                          <CheckCircle2 size={13} />
                          {isBusy ? 'Confirming...' : 'Confirm Received'}
                        </button>
                      </div>
                    ) : isPayer ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleResetStatus(tKey)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.25rem',
                          background: 'transparent',
                          border: 'none',
                          boxShadow: 'none',
                          padding: '0.15rem 0.35rem',
                          fontSize: '0.74rem',
                          color: 'var(--muted)',
                        }}
                      >
                        <RotateCcw size={12} />
                        Undo
                      </button>
                    ) : null}
                  </div>
                )}

                {/* Undo link for Closed transfers (Receiver only) */}
                {status === 'confirmed' && (
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      fontSize: '0.76rem',
                      color: 'var(--muted)',
                    }}
                  >
                    <span>{record?.utr ? `Verified · UTR: ${record.utr}` : 'Confirmed received'}</span>
                    {isReceiver && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleResetStatus(tKey)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.25rem',
                          background: 'transparent',
                          border: 'none',
                          boxShadow: 'none',
                          padding: '0.15rem 0.35rem',
                          fontSize: '0.74rem',
                          color: 'var(--muted)',
                        }}
                      >
                        <RotateCcw size={12} />
                        Reopen
                      </button>
                    )}
                  </div>
                )}

                {/* UPI Pay Panel (only Payer) */}
                {isUpiOpen && (
                  <div
                    style={{
                      display: 'grid',
                      gap: '0.75rem',
                      paddingTop: '0.65rem',
                      borderTop: '1px dashed var(--border)',
                    }}
                  >
                    <label style={{ display: 'grid', gap: '0.3rem', fontSize: '0.82rem', color: 'var(--muted)' }}>
                      Enter {toName}&apos;s UPI ID (e.g., name@okaxis)
                      <input
                        type="text"
                        name={`upi_id_${tKey}`}
                        autoComplete="off"
                        autoCorrect="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        data-lpignore="true"
                        placeholder="username@upi"
                        value={upiId}
                        onChange={(e) =>
                          setUpiByMember((prev) => ({ ...prev, [t.to]: e.target.value }))
                        }
                      />
                    </label>

                    {upiHref ? (
                      <div
                        style={{
                          display: 'grid',
                          gap: '0.75rem',
                          justifyItems: 'center',
                          paddingTop: '0.25rem',
                        }}
                      >
                        <div
                          style={{
                            background: '#ffffff',
                            padding: '0.75rem',
                            borderRadius: '12px',
                            display: 'inline-flex',
                            boxShadow: '0 4px 16px rgba(0, 0, 0, 0.25)',
                          }}
                        >
                          <QRCodeSVG value={upiHref} size={156} level="M" />
                        </div>

                        <span style={{ fontSize: '0.78rem', color: 'var(--muted)', textAlign: 'center' }}>
                          Scan with any UPI app on your phone (GPay, PhonePe, Paytm, FamApp)
                        </span>

                        <a
                          href={upiHref}
                          style={{
                            width: '100%',
                            display: 'inline-flex',
                            justifyContent: 'center',
                            alignItems: 'center',
                            gap: '0.35rem',
                            padding: '0.6rem 0.9rem',
                            borderRadius: '8px',
                            background: 'linear-gradient(135deg, #10b981 0%, #06b6d4 100%)',
                            color: '#022c22',
                            fontWeight: 700,
                            fontSize: '0.88rem',
                            textDecoration: 'none',
                          }}
                        >
                          <IndianRupee size={15} />
                          Open UPI App ({formatPaise(t.amountPaise, trip.currency)})
                        </a>
                      </div>
                    ) : (
                      <span style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                        Type a valid UPI ID (must include @) to generate the QR code and pay link.
                      </span>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
