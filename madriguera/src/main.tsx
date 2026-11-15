import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { ACCENTS, BASE } from './core/palette';
import './styles.css';

const rootStyle = document.documentElement.style;
for (const [name, value] of Object.entries(BASE)) rootStyle.setProperty(`--${name}`, value);
rootStyle.setProperty('--accent', ACCENTS.musgo);

const root = document.getElementById('root');
if (!root) throw new Error('Falta el elemento #root');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Offline shell + "install as app", only when served over https as its own page.
const standalone = window.top === window && location.protocol === 'https:';
if (import.meta.env.PROD && standalone && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      /* offline support is optional */
    });
  });
}
