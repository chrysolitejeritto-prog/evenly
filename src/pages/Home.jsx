import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Sparkles, Users } from 'lucide-react';
import { createTrip } from '../utils/storage.js';

const PRESETS = [
  { label: 'Goa Weekend', name: 'Goa Weekend', members: 'Alice, Bob, Charlie, Diya' },
  { label: 'Pondy Road Trip', name: 'Pondy Road Trip', members: 'Arun, Karthik, Vikram' },
  { label: 'Dinner Split', name: 'Friday Dinner', members: 'Priya, Rahul, Sneha' },
];

export default function Home() {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [membersInput, setMembersInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    const memberNames = membersInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    setSubmitting(true);
    try {
      const trip = await createTrip({ name, memberNames });
      navigate(`/t/${trip.id}`);
    } catch (err) {
      setError(err.message || 'Could not create trip.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <main>
        {/* Top Navbar */}
        <nav style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3.25rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontWeight: 800, fontSize: '1.15rem', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
            <img src="/favicon.svg" alt="Evenly logo" width={30} height={30} style={{ borderRadius: '8px' }} />
            <span>Evenly</span>
          </div>
          <span className="brand-badge">
            <Sparkles size={13} />
            Smart Settlement Engine
          </span>
        </nav>

        {/* Centered Hero */}
        <header style={{ textAlign: 'center', maxWidth: '580px', margin: '0 auto 2.5rem' }}>
          <h1 className="gradient-title" style={{ fontSize: 'clamp(2.1rem, 5vw, 2.9rem)', lineHeight: 1.12, margin: '0 0 0.85rem' }}>
            Split trip bills in seconds. Settle in fewer moves.
          </h1>
          <p style={{ color: 'var(--muted)', fontSize: '1.02rem', margin: 0 }}>
            No sign-up, no clutter. Add your group&apos;s expenses and share the link to square everyone up cleanly.
          </p>
        </header>

        {/* Centered Create Trip Card */}
        <form
          onSubmit={handleSubmit}
          style={{ display: 'grid', gap: '1.15rem', maxWidth: '480px', margin: '0 auto' }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ margin: 0, fontSize: '1.12rem' }}>Start a new trip</h2>
            <span style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>Takes 5 sec</span>
          </div>

          <label style={{ display: 'grid', gap: '0.4rem', fontSize: '0.9rem', fontWeight: 600 }}>
            Trip name
            <input
              type="text"
              placeholder="e.g., Goa Weekend"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </label>

          <label style={{ display: 'grid', gap: '0.4rem', fontSize: '0.9rem', fontWeight: 600 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <Users size={15} color="#34d399" />
              Friends (comma-separated)
            </span>
            <input
              type="text"
              placeholder="e.g., Alice, Bob, Charlie"
              value={membersInput}
              onChange={(e) => setMembersInput(e.target.value)}
              required
            />
          </label>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--muted)', marginRight: '0.2rem' }}>Try:</span>
            {PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                className="chip-btn"
                onClick={() => {
                  setName(preset.name);
                  setMembersInput(preset.members);
                  setError('');
                }}
              >
                {preset.label}
              </button>
            ))}
          </div>

          {error && (
            <p role="alert" style={{ color: 'var(--danger)', margin: 0, fontSize: '0.88rem' }}>
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            style={{ display: 'inline-flex', justifyContent: 'center', alignItems: 'center', gap: '0.45rem' }}
          >
            {submitting ? 'Creating trip...' : 'Create Trip'}
            <ArrowRight size={17} />
          </button>
        </form>
      </main>

      {/* Standard Footer */}
      <footer className="site-footer">
        <div>© {new Date().getFullYear()} Evenly™. All rights reserved.</div>
        <div className="footer-links">
          <span>Simple group expense splitting</span>
          <span>•</span>
          <span>Built with React &amp; Supabase</span>
        </div>
      </footer>
    </div>
  );
}
