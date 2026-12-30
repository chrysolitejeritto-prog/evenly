import { useMemo, useState } from 'react';
import { ArrowRight, IndianRupee, CheckCircle2, Smartphone, Copy, Check } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { computeBalances, simplifyTransfers } from '../utils/settle.js';
import { formatPaise } from '../utils/format.js';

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

export default function SettleUpView({ trip }) {
  const [upiByMember, setUpiByMember] = useState({});
  const [expandedKey, setExpandedKey] = useState(null);
  const [copiedSummary, setCopiedSummary] = useState(false);

  const memberById = useMemo(
    () => Object.fromEntries(trip.members.map((m) => [m.id, m.name])),
    [trip.members]
  );

  const { balances, transfers } = useMemo(() => {
    const computed = computeBalances(trip.members, trip.expenses);
    const simplified = simplifyTransfers(computed);
    return { balances: computed, transfers: simplified };
  }, [trip.members, trip.expenses]);

  async function handleCopySummary() {
    const lines = [
      `${trip.name} — Settlement Summary`,
      ...transfers.map(
        (t) =>
          `${memberById[t.from] ?? t.from} → ${memberById[t.to] ?? t.to}: ${formatPaise(
            t.amountPaise,
            trip.currency
          )}`
      ),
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
      {/* Net Balances */}
      <div>
        <h3 style={{ margin: '0 0 0.65rem' }}>Net Balances</h3>
        <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '0.45rem' }}>
          {trip.members.map((m) => {
            const bal = balances[m.id] ?? 0;
            const isPositive = bal > 0;
            const isNegative = bal < 0;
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
                <span style={{ fontWeight: 500 }}>{m.name}</span>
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

      {/* Transfers + UPI */}
      <div style={{ display: 'grid', gap: '0.65rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
          <h3 style={{ margin: 0 }}>Transfers ({transfers.length})</h3>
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
          {transfers.map((t, idx) => {
            const fromName = memberById[t.from] ?? t.from;
            const toName = memberById[t.to] ?? t.to;
            const rowKey = `${t.from}-${t.to}-${idx}`;
            const isOpen = expandedKey === rowKey;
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
                key={rowKey}
                style={{
                  padding: '0.85rem 1rem',
                  display: 'grid',
                  gap: '0.7rem',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '0.75rem',
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 600 }}>
                    <span>{fromName}</span>
                    <ArrowRight size={15} color="#34d399" />
                    <span>{toName}</span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                    <strong style={{ color: '#34d399', fontSize: '1rem' }}>
                      {formatPaise(t.amountPaise, trip.currency)}
                    </strong>

                    {trip.currency === 'INR' && (
                      <button
                        type="button"
                        onClick={() => setExpandedKey(isOpen ? null : rowKey)}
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
                        {isOpen ? 'Hide' : 'Pay UPI'}
                      </button>
                    )}
                  </div>
                </div>

                {isOpen && (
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
                        name={`upi_id_${rowKey}`}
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
                        {/* Live QR code for laptop / desktop scanning */}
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

                        {/* Direct mobile deep link */}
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
