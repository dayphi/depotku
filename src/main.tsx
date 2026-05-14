import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import App from './App';
import './styles/index.css';

// Init DB sebelum render supaya state awal sudah ready
import { initDatabase } from './db/database';

async function bootstrap() {
  try {
    await initDatabase();
  } catch (err) {
    // Saat dev di browser, plugin native belum aktif. Biarkan, App akan fallback.
    console.warn('[DepotKu] init DB warning:', err);
  }

  const root = document.getElementById('root');
  if (!root) throw new Error('Root element tidak ditemukan');

  createRoot(root).render(
    <StrictMode>
      <HashRouter>
        <App />
      </HashRouter>
    </StrictMode>,
  );
}

bootstrap();
