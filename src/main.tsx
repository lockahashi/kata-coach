import React from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import { applyTheme, getPrefs } from './lib/prefs';
import { requestPersistence } from './lib/db';
import './styles.css';

applyTheme(getPrefs().theme);
window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => applyTheme(getPrefs().theme));
registerSW({ immediate: true });
requestPersistence();

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
