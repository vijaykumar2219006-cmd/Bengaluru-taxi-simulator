import './style.css';
import './game.js';

// Install the offline shell only for production builds; the dev server stays untouched.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.warn('[offline] service worker registration failed:', err);
    });
  });
}
