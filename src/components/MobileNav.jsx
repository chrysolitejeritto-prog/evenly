import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Home, Plus, User } from 'lucide-react';

export default function MobileNav() {
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const isHome = pathname === '/';
  const isProfile = pathname === '/profile';

  function handleNewTrip() {
    if (pathname !== '/') {
      navigate('/');
      setTimeout(() => {
        document.getElementById('create-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 120);
    } else {
      document.getElementById('create-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  return (
    <nav className="mobile-bottom-nav" aria-label="Primary navigation">
      <Link to="/" className={`mobile-nav-item ${isHome ? 'active' : ''}`}>
        <Home size={20} strokeWidth={isHome ? 2.4 : 2} />
        <span>Home</span>
      </Link>

      <button type="button" onClick={handleNewTrip} className="mobile-nav-fab" aria-label="New trip">
        <Plus size={22} strokeWidth={2.5} />
      </button>

      <Link to="/profile" className={`mobile-nav-item ${isProfile ? 'active' : ''}`}>
        <User size={20} strokeWidth={isProfile ? 2.4 : 2} />
        <span>Profile</span>
      </Link>
    </nav>
  );
}
