import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import './index.css';
import App from './App.jsx';
import MobileRiskPage from './pages/MobileRiskPage.jsx';

// ── Register Service Worker ──────────────────────────────────────────────────
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').then(
      reg  => console.log('[SW] Registered:', reg.scope),
      err  => console.warn('[SW] Registration failed:', err)
    );
  });
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        {/* Main dashboard */}
        <Route path="/" element={<App />} />
        {/* Mobile risk report page (QR destination) */}
        <Route path="/mobile" element={<MobileRiskPage />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>
);
