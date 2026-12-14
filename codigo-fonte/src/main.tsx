import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';
import { acompanharAtualizacoes } from './lib/atualizacao';
import { acompanharSistema, aplicarAparencia, lerAparencia } from './lib/aparencia';

aplicarAparencia(lerAparencia());
acompanharSistema();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => { /* sem modo offline */ });
  });
  acompanharAtualizacoes();
}
