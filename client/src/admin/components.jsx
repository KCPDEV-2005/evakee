import React, { useState, useRef } from 'react';
import { adminApi } from './api.js';
import { SERVER_ORIGIN, imageUrl } from '../config/api.js';

// ── Toast ──────────────────────────────────────────────────────────────────────
let _addToast = null;
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  _addToast = (msg, type = 'success') => {
    const id = Date.now();
    setToasts((t) => [...t, { id, msg, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500);
  };
  return (
    <>
      {children}
      <div className="toast-wrap">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.type}`}>{t.msg}</div>
        ))}
      </div>
    </>
  );
}
export const toast = {
  success: (msg) => _addToast?.(msg, 'success'),
  error: (msg) => _addToast?.(msg, 'error'),
};

export function useToast() {
  return {
    showToast: (msg, type = 'success') => _addToast?.(msg, type),
    toast,
  };
}

// ── Confirm ────────────────────────────────────────────────────────────────────
export function Confirm({ title, message, onConfirm, onCancel }) {
  return (
    <div className="confirm-backdrop" onClick={onCancel}>
      <div className="confirm-box" onClick={(e) => e.stopPropagation()}>
        <h3>{title}</h3>
        <p>{message}</p>
        <div className="confirm-actions">
          <button className="btn btn-ghost btn-sm" onClick={onCancel}>Cancel</button>
          <button className="btn btn-danger btn-sm" onClick={onConfirm}>Delete</button>
        </div>
      </div>
    </div>
  );
}

// ── LangTabs ───────────────────────────────────────────────────────────────────
export function LangTabs({ lang, setLang }) {
  return (
    <div className="lang-tabs">
      {['en', 'it'].map((l) => (
        <button
          key={l}
          className={`lang-tab${lang === l ? ' active' : ''}`}
          onClick={() => setLang(l)}
        >
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  );
}

// ── TagInput ───────────────────────────────────────────────────────────────────
export function TagInput({ value = [], onChange, placeholder = 'Add tag, press Enter' }) {
  const [input, setInput] = useState('');
  const add = (raw) => {
    const v = raw.trim();
    if (v && !value.includes(v)) onChange([...value, v]);
    setInput('');
  };
  return (
    <div className="tag-wrap" onClick={(e) => e.currentTarget.querySelector('input')?.focus()}>
      {value.map((t) => (
        <span key={t} className="tag">
          {t}
          <button className="tag-del" onClick={() => onChange(value.filter((x) => x !== t))}>×</button>
        </span>
      ))}
      <input
        className="tag-input"
        value={input}
        placeholder={placeholder}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(input); }
          if (e.key === 'Backspace' && !input && value.length) onChange(value.slice(0, -1));
        }}
        onBlur={() => input && add(input)}
      />
    </div>
  );
}

// ── ImageField ─────────────────────────────────────────────────────────────────
export function ImageField({ label, value, onChange }) {
  const ref = useRef();
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  async function handleFile(file) {
    if (!file) return;
    setUploading(true);
    setProgress(0);
    try {
      const result = await adminApi.upload(file, setProgress);
      onChange({
        url: result.url,
        urlLarge: result.urlLarge,
        width: result.width,
        height: result.height,
        aspect: result.aspect,
        alt: value?.alt || '',
        layout: value?.layout || 'full',
      });
      toast.success('Image uploaded');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="field">
      <label>{label}</label>
      {value?.url ? (
        <div className="img-preview-wrap">
          <img className="img-preview" src={imageUrl(value.url)} alt={value.alt} />
          <button className="img-preview-del" onClick={() => onChange(null)}>×</button>
        </div>
      ) : (
        <div
          className={`dropzone${uploading ? ' over' : ''}`}
          onClick={() => ref.current?.click()}
          onDragOver={(e) => { e.preventDefault(); e.currentTarget.classList.add('over'); }}
          onDragLeave={(e) => e.currentTarget.classList.remove('over')}
          onDrop={(e) => { e.preventDefault(); e.currentTarget.classList.remove('over'); handleFile(e.dataTransfer.files[0]); }}
        >
          {uploading ? `Uploading… ${progress}%` : 'Drop image or click to upload'}
        </div>
      )}
      {uploading && (
        <div className="upload-progress">
          <div className="upload-progress-bar" style={{ width: `${progress}%` }} />
        </div>
      )}
      <input
        ref={ref}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={(e) => handleFile(e.target.files[0])}
      />
    </div>
  );
}

// ── AutosaveIndicator ──────────────────────────────────────────────────────────
export function AutosaveIndicator({ status }) {
  const labels = { idle: '', saving: 'Saving…', saved: 'Draft saved', error: 'Save failed' };
  const dotClass = status === 'saving' ? 'saving' : status === 'saved' ? 'saved' : '';
  if (!status || status === 'idle') return null;
  return (
    <span className="autosave">
      <span className={`autosave-dot ${dotClass}`} />
      {labels[status]}
    </span>
  );
}
