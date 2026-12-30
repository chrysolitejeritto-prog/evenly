import { Routes, Route, Navigate } from 'react-router-dom';
import Home from './pages/Home.jsx';
import TripRoom from './pages/TripRoom.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/t/:tripId" element={<TripRoom />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
