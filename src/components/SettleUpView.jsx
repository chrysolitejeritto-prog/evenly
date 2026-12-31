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
  LogIn,
  Lock,
  FileDown,
  Share2,
  Pencil,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { computeBalances, simplifyTransfers } from '../utils/settle.js';
import { formatPaise } from '../utils/format.js';
import { downloadTripSummaryPdf } from '../utils/exportPdf.js';
import {
  getSettlements,
  upsertSettlement,
  deleteSettlement,
  getMemberLinks,
  claimMember,
  getMyUpi,
  saveMyUpi,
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

export default function SettleUpView({ trip, user, onSignIn }) {
  const [upiByMember, setUpiByMember] = useState(() => trip?.upiMap ?? {});
  const [expandedUpiKey, setExpandedUpiKey] = useState(null);
  const [markingKey, setMarkingKey] = useState(null);
  const [utrInput, setUtrInput] = useState('');
  const [copiedSummary, setCopiedSummary] = useState(false);

  // Own global permanent UPI ID
  const [globalMyUpi, setGlobalMyUpi] = useState('');
  const [myUpiInput, setMyUpiInput] = useState('');
  const [editingMyUpi, setEditingMyUpi] = useState(false);
  const [savingMyUpi, setSavingMyUpi] = useState(false);
  const [upiNotice, setUpiNotice] = useState('');

  // Synced from Supabase
  const [settlements, setSettlements] = useState({});
  const [memberLinks, setMemberLinks] = useState({});
  const [loadingData, setLoadingData] = useState(true);
  const [claimingId, setClaimingId] = useState(null);
  const [busyKey, setBusyKey] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  // Load user's permanent UPI ID across all rooms
  useEffect(() => {
    if (!user) {
      setGlobalMyUpi('');
      return;
    }
    getMyUpi()
      .then((id) => setGlobalMyUpi(id || ''))
      .catch(() => {});
  }, [user]);

  // Keep saved UPI map in sync whenever trip refreshes
  useEffect(() => {
    if (trip?.upiMap) {
      setUpiByMember((prev) => ({ ...prev, ...trip.upiMap }));
    }
  }, [trip?.upiMap]);

  const loadAll = useCallback(async () => {
    setLoadingData(true);
    setErrorMsg('');
    try {
      const [sData, mData] = await Promise.all([
        getSettlements(trip.id),
        getMemberLinks(trip.id),
      ]);
      setSettlements(sData);
      setMemberLinks(mData);
    } catch (err) {
      setErrorMsg(err.message || 'Could not load settlement data.');
    } finally {
      setLoadingData(false);
    }
  }, [trip.id]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Locked identity derived strictly from Supabase member_links + Google auth.uid()
  const activeMemberId = useMemo(() => {
    if (!user) return '';
    const match = Object.entries(memberLinks).find(([, uid]) => uid === user.id);
    return match ? match[0] : '';
  }, [memberLinks, user]);

  const mySavedUpi = globalMyUpi || (activeMemberId ? (upiByMember[activeMemberId] ?? '') : '');

  const memberById = useMemo(
    () => Object.fromEntries(trip.members.map((m) => [m.id, m.name])),
    [trip.members]
  );

  const { balances, transfers } = useMemo(() => {
    const computed = computeBalances(trip.members, trip.expenses);
    const simplified = simplifyTransfers(computed);
    return { balances: computed, transfers: simplified };
  }, [trip.members, trip.expenses]);

  const totalSpendPaise = useMemo(
    () => trip.expenses.reduce((sum, e) => sum + e.amountPaise, 0),
    [trip.expenses]
  );

  const confirmedCount = transfers.filter(
    (t) => settlements[getTransferKey(t)]?.status === 'confirmed'
  ).length;
  const allClosed = transfers.length > 0 && confirmedCount === transfers.length;

  async function handleClaimMember(memberId) {
    setErrorMsg('');
    setClaimingId(memberId);
    try {
      const updated = await claimMember(trip.id, memberId);
      setMemberLinks(updated);
    } catch (err) {
      setErrorMsg(err.message || 'Could not claim that member.');
    } finally {
      setClaimingId(null);
    }
  }

  async function handleSaveMyUpi(e) {
    e.preventDefault();
    if (!activeMemberId) return;
    setErrorMsg('');
    setSavingMyUpi(true);
    try {
      const saved = await saveMyUpi(myUpiInput);
      setGlobalMyUpi(saved);
      setUpiByMember((prev) => ({ ...prev, [activeMemberId]: saved }));
      setEditingMyUpi(false);
      setUpiNotice('UPI ID saved permanently for all rooms!');
      setTimeout(() => setUpiNotice(''), 3000);
    } catch (err) {
      setErrorMsg(err.message || 'Could not save UPI ID.');
    } finally {
      setSavingMyUpi(false);
    }
  }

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

  function handleDownloadLivePdf() {
    downloadTripSummaryPdf({ ...trip, settlements });
  }

  function buildSummaryText() {
    const lines = [
      `${trip.name} — ${allClosed ? 'Final Settled Record' : 'Settlement Summary'}`,
      `Total Spend: ${formatPaise(totalSpendPaise, trip.currency)} (${trip.expenses.length} bill${
        trip.expenses.length === 1 ? '' : 's'
      })`,
      ...transfers.map((t) => {
        const status = settlements[getTransferKey(t)]?.status;
        const badge =
          status === 'confirmed'
            ? ' [PAID & CLOSED]'
            : status === 'pending'
            ? ' [PENDING]'
            : '';
        return `${memberById[t.from] ?? t.from} → ${memberById[t.to] ?? t.to}: ${formatPaise(
          t.amountPaise,
          trip.currency
        )}${badge}`;
      }),
    ];
    return lines.join('\n');
  }

  async function handleCopySummary() {
    try {
      await navigator.clipboard.writeText(buildSummaryText());
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2000);
    } catch {
      // Ignore clipboard failure silently
    }
  }

  function handleShareWhatsApp() {
    const text = encodeURIComponent(buildSummaryText());
    window.open(`https://wa.me/?text=${text}`, '_blank', 'noopener,noreferrer');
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

      {upiNotice && (
        <p
          style={{
            margin: 0,
            padding: '0.65rem 0.9rem',
            borderRadius: '10px',
            background: 'rgba(16, 185, 129, 0.12)',
            color: '#047857',
            fontSize: '0.85rem',
            fontWeight: 600,
          }}
        >
          {upiNotice}
        </p>
      )}

      {/* Locked Google-Verified Identity Banner */}
      {!user ? (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.75rem',
            padding: '0.85rem 1rem',
            borderRadius: '12px',
            background: 'rgba(15, 118, 110, 0.06)',
            border: '1px solid rgba(15, 118, 110, 0.18)',
          }}
        >
          <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>
            Sign in with Google to claim your name and pay or confirm transfers.
          </span>
          <button
            type="button"
            onClick={onSignIn}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              padding: '0.4rem 0.85rem',
              borderRadius: '999px',
              fontSize: '0.82rem',
              fontWeight: 700,
              background: 'var(--accent)',
              color: '#fff',
              border: 'none',
            }}
          >
            <LogIn size={13} />
            Sign in with Google
          </button>
        </div>
      ) : activeMemberId ? (
        <div style={{ display: 'grid', gap: '0.6rem' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.5rem',
              padding: '0.7rem 1rem',
              borderRadius: '12px',
              background: 'rgba(15, 118, 110, 0.08)',
              border: '1px solid rgba(15, 118, 110, 0.22)',
              fontSize: '0.86rem',
              fontWeight: 700,
              color: 'var(--accent)',
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', minWidth: 0 }}>
              <UserCheck size={16} style={{ flexShrink: 0 }} />
              <span style={{ overflowWrap: 'anywhere' }}>
                Verified as {memberById[activeMemberId]}
              </span>
            </span>
            <span
              title="Locked to your Google account"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.25rem',
                fontSize: '0.76rem',
                opacity: 0.8,
                flexShrink: 0,
              }}
            >
              <Lock size={12} /> Locked
            </span>
          </div>

          {/* Permanent Global UPI ID Card */}
          {trip.currency === 'INR' && (
            <div
              style={{
                padding: '0.75rem 1rem',
                borderRadius: '12px',
                border: '1px solid var(--border)',
                background: '#ffffff',
                display: 'grid',
                gap: '0.5rem',
              }}
            >
              {!mySavedUpi || editingMyUpi ? (
                <form
                  onSubmit={handleSaveMyUpi}
                  style={{ display: 'grid', gap: '0.5rem' }}
                >
                  <label style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text)' }}>
                    {mySavedUpi
                      ? 'Update your permanent UPI ID (updates across all rooms)'
                      : 'Save your permanent UPI ID once (used across all rooms)'}
                  </label>
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <input
                      type="text"
                      placeholder="e.g. yourname@okaxis"
                      value={myUpiInput}
                      onChange={(e) => setMyUpiInput(e.target.value)}
                      required
                      style={{ flex: '1 1 180px', padding: '0.45rem 0.65rem', fontSize: '0.85rem' }}
                    />
                    <button
                      type="submit"
                      disabled={savingMyUpi}
                      style={{
                        padding: '0.45rem 0.9rem',
                        fontSize: '0.82rem',
                        fontWeight: 700,
                        background: 'var(--accent)',
                        color: '#fff',
                        border: 'none',
                        borderRadius: '8px',
                      }}
                    >
                      {savingMyUpi ? 'Saving...' : 'Save UPI ID'}
                    </button>
                    {editingMyUpi && (
                      <button
                        type="button"
                        onClick={() => setEditingMyUpi(false)}
                        style={{ padding: '0.45rem 0.75rem', fontSize: '0.82rem' }}
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </form>
              ) : (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.5rem',
                    fontSize: '0.84rem',
                  }}
                >
                  <span style={{ color: 'var(--muted)', minWidth: 0, overflowWrap: 'anywhere' }}>
                    Your UPI ID:{' '}
                    <strong style={{ color: 'var(--text)' }}>{mySavedUpi}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setMyUpiInput(mySavedUpi);
                      setEditingMyUpi(true);
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.25rem',
                      padding: '0.28rem 0.6rem',
                      fontSize: '0.76rem',
                      fontWeight: 600,
                      flexShrink: 0,
                    }}
                  >
                    <Pencil size={12} />
                    Edit
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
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
          <div style={{ fontSize: '0.84rem', fontWeight: 700 }}>
            Claim your name once (locks permanently to your Google account):
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
            {trip.members.map((m) => {
              const isClaimed = Boolean(memberLinks[m.id]);
              return (
                <button
                  key={m.id}
                  type="button"
                  disabled={isClaimed || claimingId !== null}
                  onClick={() => handleClaimMember(m.id)}
                  style={{
                    padding: '0.35rem 0.75rem',
                    borderRadius: '999px',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    background: isClaimed ? 'transparent' : '#ffffff',
                    color: isClaimed ? 'var(--muted)' : 'var(--text)',
                    border: '1px solid var(--border)',
                    opacity: isClaimed ? 0.55 : 1,
                  }}
                >
                  {claimingId === m.id ? 'Linking...' : isClaimed ? `${m.name} (Taken)` : m.name}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Rich Trip Closure Card */}
      {allClosed && (
        <div
          style={{
            display: 'grid',
            gap: '0.85rem',
            padding: '1rem 1.1rem',
            borderRadius: '14px',
            background: 'rgba(16, 185, 129, 0.1)',
            border: '1px solid rgba(16, 185, 129, 0.35)',
            color: '#065f46',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.65rem' }}>
            <ShieldCheck size={24} color="#10b981" style={{ flexShrink: 0, marginTop: '0.1rem' }} />
            <div>
              <strong style={{ display: 'block', fontSize: '1rem' }}>
                All Settled &amp; Closed!
              </strong>
              <span style={{ fontSize: '0.83rem', opacity: 0.9 }}>
                All {transfers.length} transfer{transfers.length === 1 ? ' has' : 's have'} been
                confirmed received.
              </span>
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              gap: '0.5rem',
              padding: '0.65rem 0.75rem',
              borderRadius: '10px',
              background: 'rgba(255, 255, 255, 0.65)',
              textAlign: 'center',
            }}
          >
            <div>
              <div style={{ fontSize: '0.7rem', opacity: 0.75, fontWeight: 600 }}>TOTAL SPEND</div>
              <div style={{ fontSize: '0.88rem', fontWeight: 800, whiteSpace: 'nowrap' }}>
                {formatPaise(totalSpendPaise, trip.currency)}
              </div>
            </div>
            <div>
              <div style={{ fontSize: '0.7rem', opacity: 0.75, fontWeight: 600 }}>BILLS</div>
              <div style={{ fontSize: '0.88rem', fontWeight: 800 }}>{trip.expenses.length}</div>
            </div>
            <div>
              <div style={{ fontSize: '0.7rem', opacity: 0.75, fontWeight: 600 }}>TRANSFERS</div>
              <div style={{ fontSize: '0.88rem', fontWeight: 800 }}>
                {confirmedCount}/{transfers.length}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            <button
              type="button"
              onClick={handleDownloadLivePdf}
              style={{
                flex: '1 1 160px',
                display: 'inline-flex',
                justifyContent: 'center',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.55rem 0.85rem',
                borderRadius: '9px',
                fontSize: '0.83rem',
                fontWeight: 700,
                background: '#0f766e',
                color: '#fff',
                border: 'none',
              }}
            >
              <FileDown size={15} />
              Download Final PDF
            </button>
            <button
              type="button"
              onClick={handleShareWhatsApp}
              style={{
                flex: '1 1 140px',
                display: 'inline-flex',
                justifyContent: 'center',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.55rem 0.85rem',
                borderRadius: '9px',
                fontSize: '0.83rem',
                fontWeight: 700,
                background: '#ffffff',
                color: '#065f46',
                border: '1px solid rgba(16, 185, 129, 0.45)',
              }}
            >
              <Share2 size={14} />
              Share Closure
            </button>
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
                  gap: '0.75rem',
                }}
              >
                <span style={{ fontWeight: isMe ? 700 : 500, minWidth: 0, overflowWrap: 'anywhere' }}>
                  {m.name}{' '}
                  {isMe && (
                    <span style={{ fontSize: '0.75rem', color: 'var(--accent)', whiteSpace: 'nowrap' }}>
                      (You)
                    </span>
                  )}
                </span>
                <strong
                  style={{
                    color: isPositive ? '#10b981' : isNegative ? '#ef4444' : 'var(--muted)',
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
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

      {/* Transfers */}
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
            {loadingData && (
              <span
                style={{
                  marginLeft: '0.5rem',
                  fontSize: '0.78rem',
                  color: 'var(--muted)',
                  fontWeight: 400,
                }}
              >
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
            const isSavedUpi = Boolean(trip?.upiMap?.[t.to]);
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
                  gap: '0.65rem',
                  opacity: status === 'confirmed' ? 0.8 : 1,
                }}
              >
                <div style={{ display: 'grid', gap: '0.45rem' }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '0.4rem',
                      fontWeight: 600,
                      textDecoration: status === 'confirmed' ? 'line-through' : 'none',
                    }}
                  >
                    <span style={{ overflowWrap: 'anywhere' }}>{fromName}</span>
                    <ArrowRight
                      size={15}
                      color={status === 'confirmed' ? '#9ca3af' : '#10b981'}
                      style={{ flexShrink: 0 }}
                    />
                    <span style={{ overflowWrap: 'anywhere' }}>{toName}</span>
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.5rem',
                      flexWrap: 'wrap',
                    }}
                  >
                    <strong
                      style={{
                        color: status === 'confirmed' ? 'var(--muted)' : '#10b981',
                        fontSize: '1rem',
                        whiteSpace: 'nowrap',
                        textDecoration: status === 'confirmed' ? 'line-through' : 'none',
                      }}
                    >
                      {formatPaise(t.amountPaise, trip.currency)}
                    </strong>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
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
                        <span style={{ fontSize: '0.76rem', color: 'var(--muted)', fontWeight: 500 }}>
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
                            whiteSpace: 'nowrap',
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
                            whiteSpace: 'nowrap',
                          }}
                        >
                          <CheckCircle2 size={12} />
                          Paid &amp; Closed
                        </span>
                      )}
                    </div>
                  </div>
                </div>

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

                {isUpiOpen && (
                  <div
                    style={{
                      display: 'grid',
                      gap: '0.75rem',
                      paddingTop: '0.75rem',
                      borderTop: '1px dashed var(--border)',
                    }}
                  >
                    {isSavedUpi ? (
                      <div style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>
                        Paying <strong style={{ color: 'var(--text)' }}>{toName}</strong> at saved UPI:{' '}
                        <strong style={{ color: 'var(--accent)' }}>{upiId}</strong>
                      </div>
                    ) : (
                      <label style={{ display: 'grid', gap: '0.3rem', fontSize: '0.82rem', color: 'var(--muted)' }}>
                        {toName} hasn&apos;t saved a UPI ID yet — enter it once to generate the payment link:
                        <input
                          type="text"
                          placeholder="e.g. name@okaxis"
                          value={upiId}
                          onChange={(e) =>
                            setUpiByMember((prev) => ({ ...prev, [t.to]: e.target.value }))
                          }
                        />
                      </label>
                    )}

                    {isValidUpi && (
                      <div
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: '0.75rem',
                          padding: '0.85rem',
                          borderRadius: '12px',
                          background: 'rgba(15, 118, 110, 0.04)',
                          border: '1px solid rgba(15, 118, 110, 0.14)',
                        }}
                      >
                        <QRCodeSVG value={upiHref} size={148} includeMargin />
                        <a
                          href={upiHref}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            padding: '0.55rem 1.1rem',
                            borderRadius: '10px',
                            background: 'var(--accent)',
                            color: '#fff',
                            textDecoration: 'none',
                            fontSize: '0.86rem',
                            fontWeight: 700,
                          }}
                        >
                          <IndianRupee size={15} />
                          Pay {formatPaise(t.amountPaise, trip.currency)} in UPI App
                        </a>
                      </div>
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
