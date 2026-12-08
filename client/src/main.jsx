import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { LenisProvider } from './context/LenisContext.jsx';
import './index.css';

if (import.meta.env.DEV) {
  const params = new URLSearchParams(window.location.search);
  const accentOverride = params.get('accent');
  if (accentOverride) {
    document.documentElement.style.setProperty('--accent', accentOverride);
  }
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <LenisProvider>
        <App />
      </LenisProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
