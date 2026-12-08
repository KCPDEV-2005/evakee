import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { adminApi } from './api.js';
import {
  toast,
  LangTabs,
  TagInput,
  ImageField,
  AutosaveIndicator,
} from './components.jsx';
import GallerySection from './GallerySection.jsx';

// ── helpers ────────────────────────────────────────────────────────────────────
function slugify(str) {
  return String(str)
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function normalizeGallery(raw = []) {
  return raw.map((item, i) => ({
    id: item._id || `existing_${i}_${Date.now()}`,
    url: item.url || item.src || '',
    urlLarge: item.urlLarge || item.url || '',
    width: item.width || 0,
    height: item.height || 0,
    aspect: item.aspect || 1,
    alt: item.alt || '',
    layout: item.layout || 'full',
  }));
}

function emptyProject() {
  return {
    title: { en: '', it: '' },
    slug: '',
    year: new Date().getFullYear(),
    category: [],
    roles: [],
    showRoles: true,
    info: { en: '', it: '' },
    showInfo: true,
    coverImage: null,
    heroImage: null,
    concept: [
      {
        title: { en: 'CONCEPT', it: 'CONCETTO' },
        paragraphs: [{ en: '', it: '' }],
        order: 0,
        visible: true,
      },
    ],
    gallery: [],
    status: 'draft',
    featured: false,
  };
}

// ── Concept editor ─────────────────────────────────────────────────────────────
function ConceptEditor({ blocks, onChange, lang }) {
  function updateBlock(bi, patch) {
    onChange(blocks.map((b, i) => (i === bi ? { ...b, ...patch } : b)));
  }
  function updatePara(bi, pi, langPatch) {
    const b = blocks[bi];
    onChange(
      blocks.map((bk, i) =>
        i === bi
          ? {
              ...bk,
              paragraphs: bk.paragraphs.map((p, j) =>
                j === pi ? { ...p, ...langPatch } : p
              ),
            }
          : bk
      )
    );
  }
  function addPara(bi) {
    const b = { ...blocks[bi], paragraphs: [...blocks[bi].paragraphs, { en: '', it: '' }] };
    onChange(blocks.map((bk, i) => (i === bi ? b : bk)));
  }
  function delPara(bi, pi) {
    const b = { ...blocks[bi], paragraphs: blocks[bi].paragraphs.filter((_, j) => j !== pi) };
    onChange(blocks.map((bk, i) => (i === bi ? b : bk)));
  }
  function addBlock() {
    const nextOrder = blocks.length;
    onChange([
      ...blocks,
      {
        title: { en: '', it: '' },
        paragraphs: [{ en: '', it: '' }],
        order: nextOrder,
        visible: true,
      },
    ]);
  }
  function delBlock(bi) {
    onChange(blocks.filter((_, i) => i !== bi));
  }

  return (
    <div>
      <div style={{ marginBottom: 16, fontSize: 13, color: 'var(--muted)', lineHeight: 1.5 }}>
        💡 <strong>Placement Tip:</strong> Set <em>Order Position</em> to determine where this text appears relative to gallery images (0 = Top before gallery, 1 = After 1st image group, 2 = After 2nd image group, etc.).
      </div>
      {blocks.map((block, bi) => (
        <div key={bi} className="concept-block">
          <div className="concept-block-header">
            <div className="field" style={{ flex: 1, marginBottom: 0 }}>
              <label>Section title ({lang.toUpperCase()})</label>
              <input
                value={block.title?.[lang] ?? ''}
                onChange={(e) =>
                  updateBlock(bi, { title: { ...block.title, [lang]: e.target.value } })
                }
                placeholder="e.g. CONCEPT, DETAILS, ART DIRECTION"
              />
            </div>
            <div className="concept-order-wrap">
              <label>Order Position</label>
              <input
                type="number"
                min="0"
                value={block.order ?? bi}
                onChange={(e) =>
                  updateBlock(bi, { order: parseInt(e.target.value, 10) || 0 })
                }
                title="Position between gallery image groups"
              />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 24, flexShrink: 0 }}>
              <input
                type="checkbox"
                id={`concept-vis-${bi}`}
                checked={block.visible !== false}
                onChange={(e) => updateBlock(bi, { visible: e.target.checked })}
                style={{ width: 'auto', accentColor: 'var(--red)', cursor: 'pointer' }}
              />
              <label htmlFor={`concept-vis-${bi}`} style={{ marginBottom: 0, fontSize: 12, cursor: 'pointer', whiteSpace: 'nowrap', userSelect: 'none' }}>
                Show on project page
              </label>
            </div>
            {blocks.length > 1 && (
              <button
                className="btn btn-danger btn-sm"
                style={{ marginTop: 20, flexShrink: 0 }}
                onClick={() => delBlock(bi)}
              >
                Remove
              </button>
            )}
          </div>
          {block.paragraphs.map((para, pi) => (
            <div key={pi} className="concept-para">
              <textarea
                value={para[lang] ?? ''}
                onChange={(e) => updatePara(bi, pi, { [lang]: e.target.value })}
                placeholder={`Paragraph ${pi + 1} (${lang.toUpperCase()})`}
                rows={3}
              />
              {block.paragraphs.length > 1 && (
                <button className="concept-para-del" onClick={() => delPara(bi, pi)}>×</button>
              )}
            </div>
          ))}
          <button className="btn btn-ghost btn-sm" onClick={() => addPara(bi)}>+ Paragraph</button>
        </div>
      ))}
      <button className="btn btn-ghost btn-sm" onClick={addBlock}>+ Add text section</button>
    </div>
  );
}

// ── Main form ──────────────────────────────────────────────────────────────────
const SECTIONS = ['Basics', 'Images', 'Text', 'Gallery', 'Publish'];

export default function ProjectFormPage() {
  const { id } = useParams();
  const isNew = id === 'new';
  const navigate = useNavigate();

  const [form, setForm] = useState(emptyProject);
  const [lang, setLang] = useState('en');
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [autosave, setAutosave] = useState('idle');
  const [activeSection, setActiveSection] = useState('Basics');
  const [slugEdited, setSlugEdited] = useState(false);

  const autosaveTimerRef = useRef(null);
  const savedIdRef = useRef(isNew ? null : id);
  const formRef = useRef(form);
  formRef.current = form;

  // Load existing project
  useEffect(() => {
    if (isNew) return;
    adminApi
      .getProject(id)
      .then((data) => {
        const p = data.project || data;
        setForm({
          title: p.title || { en: '', it: '' },
          slug: p.slug || '',
          year: p.year || new Date().getFullYear(),
          category: p.category || [],
          roles: p.roles || [],
          showRoles: p.showRoles !== false,
          info: p.info || { en: '', it: '' },
          showInfo: p.showInfo !== false,
          coverImage: p.coverImage || null,
          heroImage: p.heroImage || null,
          concept: p.concept?.length
            ? p.concept.map((c) => ({ ...c, visible: c.visible !== false }))
            : emptyProject().concept,
          gallery: normalizeGallery(p.gallery),
          status: p.status || 'draft',
          featured: p.featured || false,
        });
        setSlugEdited(true);
      })
      .catch((err) => {
        toast.error(err.message);
        // If project ID is stale (e.g. database was reseeded), navigate back to projects list
        if (err.message.includes('404') || err.message.includes('not found') || err.message.includes('Not found')) {
          setTimeout(() => navigate('/admin', { replace: true }), 1200);
        }
      })
      .finally(() => setLoading(false));
  }, [id, isNew]);

  // Auto-slug from EN title
  useEffect(() => {
    if (!slugEdited && isNew && form.title?.en) {
      setForm((f) => ({ ...f, slug: slugify(form.title.en) }));
    }
  }, [form.title?.en, slugEdited, isNew]);

  // Auto-save every 30 s
  useEffect(() => {
    autosaveTimerRef.current = setInterval(() => {
      doSave(true);
    }, 30000);
    return () => clearInterval(autosaveTimerRef.current);
  }, []); // eslint-disable-line

  function patch(key, value) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function patchNested(key, lang, value) {
    setForm((f) => ({ ...f, [key]: { ...f[key], [lang]: value } }));
  }

  async function doSave(isAuto = false) {
    const data = formRef.current;
    if (isAuto && !savedIdRef.current && !data.title?.en) return;
    setAutosave('saving');

    // Serialise gallery: remove temp ids, map to imageSchema shape
    const galleryPayload = data.gallery
      .filter((item) => !item.uploading)
      .map(({ id: _id, ...rest }) => rest);

    const payload = {
      ...data,
      gallery: galleryPayload,
    };

    try {
      let result;
      if (savedIdRef.current) {
        result = await adminApi.updateProject(savedIdRef.current, payload);
      } else {
        result = await adminApi.createProject(payload);
        savedIdRef.current = result._id || result.project?._id;
        if (!isAuto) navigate(`/admin/projects/${savedIdRef.current}`, { replace: true });
      }
      setAutosave('saved');
      if (!isAuto) toast.success('Project saved');
      setTimeout(() => setAutosave('idle'), 3000);
      return result;
    } catch (err) {
      setAutosave('error');
      toast.error(err.message);
      setTimeout(() => setAutosave('idle'), 4000);
    }
  }

  async function handleSave() {
    setSaving(true);
    await doSave(false);
    setSaving(false);
  }

  if (loading) return <div className="spinner" style={{ marginTop: 80 }} />;

  const BASE_URL = import.meta.env.VITE_API_URL?.replace('/api', '') || 'http://localhost:5173';

  return (
    <>
      <div className="adm-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <button className="btn btn-ghost btn-sm" onClick={() => navigate('/admin')}>← Back</button>
          <span className="adm-topbar-title">
            {isNew ? 'New project' : (form.title?.en || 'Edit project')}
          </span>
          <AutosaveIndicator status={autosave} />
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          {savedIdRef.current && form.slug && (
            <a
              href={`/en/projects/${form.slug}`}
              target="_blank"
              rel="noreferrer"
              className="btn btn-ghost btn-sm"
            >
              View on site ↗
            </a>
          )}
          <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>

      {/* Section tabs */}
      <div style={{ display: 'flex', gap: 2, padding: '0 32px', borderBottom: '1px solid var(--border)', background: 'var(--surface)' }}>
        {SECTIONS.map((s) => (
          <button
            key={s}
            className={`lang-tab${activeSection === s ? ' active' : ''}`}
            style={{ padding: '12px 16px' }}
            onClick={() => setActiveSection(s)}
          >
            {s}
          </button>
        ))}
      </div>

      <div className="adm-content" style={{ maxWidth: 800 }}>

        {/* ── BASICS ──────────────────────────────────────────────────────── */}
        {activeSection === 'Basics' && (
          <div>
            <div className="adm-section">
              <div className="adm-section-title">Title</div>
              <LangTabs lang={lang} setLang={setLang} />
              <div className="field">
                <label>Title ({lang.toUpperCase()})</label>
                <input
                  value={form.title?.[lang] || ''}
                  onChange={(e) => patchNested('title', lang, e.target.value)}
                  placeholder={`Project title in ${lang.toUpperCase()}`}
                />
              </div>
            </div>

            <div className="adm-section">
              <div className="adm-section-title">Meta</div>
              <div className="field-row">
                <div className="field">
                  <label>Slug</label>
                  <input
                    value={form.slug}
                    onChange={(e) => { setSlugEdited(true); patch('slug', slugify(e.target.value)); }}
                    placeholder="url-safe-slug"
                  />
                </div>
                <div className="field">
                  <label>Year</label>
                  <input
                    type="number"
                    value={form.year}
                    onChange={(e) => patch('year', Number(e.target.value))}
                    min={1990}
                    max={2099}
                  />
                </div>
              </div>

              <div className="field">
                <label>Categories</label>
                <TagInput value={form.category} onChange={(v) => patch('category', v)} placeholder="Add category" />
              </div>

              <div className="field">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <label style={{ marginBottom: 0 }}>Roles</label>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginBottom: 0, fontSize: 12, cursor: 'pointer', userSelect: 'none', color: 'var(--text-muted, #aaa)' }}>
                    <input
                      type="checkbox"
                      checked={form.showRoles !== false}
                      onChange={(e) => patch('showRoles', e.target.checked)}
                      style={{ width: 'auto', accentColor: 'var(--red)', cursor: 'pointer' }}
                    />
                    Show on project page
                  </label>
                </div>
                <TagInput value={form.roles} onChange={(v) => patch('roles', v)} placeholder="Add role" />
              </div>
            </div>
          </div>
        )}

        {/* ── IMAGES ──────────────────────────────────────────────────────── */}
        {activeSection === 'Images' && (
          <div>
            <div className="adm-section">
              <div className="adm-section-title">Cover & Hero images</div>
              <ImageField
                label="Cover image (shown in project listings)"
                value={form.coverImage}
                onChange={(v) => patch('coverImage', v)}
              />
              <ImageField
                label="Hero image (shown at top of project page)"
                value={form.heroImage}
                onChange={(v) => patch('heroImage', v)}
              />
            </div>
          </div>
        )}

        {/* ── TEXT ────────────────────────────────────────────────────────── */}
        {activeSection === 'Text' && (
          <div>
            <LangTabs lang={lang} setLang={setLang} />

            <div className="adm-section">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <div className="adm-section-title" style={{ marginBottom: 0 }}>INFO paragraph</div>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginBottom: 0, fontSize: 12, cursor: 'pointer', userSelect: 'none', color: 'var(--text-muted, #aaa)' }}>
                  <input
                    type="checkbox"
                    checked={form.showInfo !== false}
                    onChange={(e) => patch('showInfo', e.target.checked)}
                    style={{ width: 'auto', accentColor: 'var(--red)', cursor: 'pointer' }}
                  />
                  Show on project page
                </label>
              </div>
              <div className="field">
                <label>INFO ({lang.toUpperCase()})</label>
                <textarea
                  value={form.info?.[lang] || ''}
                  onChange={(e) => patchNested('info', lang, e.target.value)}
                  rows={5}
                  placeholder={`INFO text in ${lang.toUpperCase()}`}
                />
              </div>
            </div>

            <div className="adm-section">
              <div className="adm-section-title">Concept blocks</div>
              <ConceptEditor
                blocks={form.concept}
                onChange={(v) => patch('concept', v)}
                lang={lang}
              />
            </div>
          </div>
        )}

        {/* ── GALLERY ─────────────────────────────────────────────────────── */}
        {activeSection === 'Gallery' && (
          <div className="adm-section">
            <div className="adm-section-title">
              Gallery images — drag to reorder, set layout per image
            </div>
            <GallerySection
              items={form.gallery}
              onChange={(v) => {
                if (typeof v === 'function') {
                  setForm((f) => ({ ...f, gallery: v(f.gallery) }));
                } else {
                  patch('gallery', v);
                }
              }}
            />
          </div>
        )}

        {/* ── PUBLISH ─────────────────────────────────────────────────────── */}
        {activeSection === 'Publish' && (
          <div>
            <div className="adm-section">
              <div className="adm-section-title">Publish settings</div>
              <div className="field">
                <label>Status</label>
                <select value={form.status} onChange={(e) => patch('status', e.target.value)}>
                  <option value="draft">Draft — hidden from public</option>
                  <option value="published">Published — visible on site</option>
                </select>
              </div>
              <div className="field" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <input
                  type="checkbox"
                  id="featured-cb"
                  checked={form.featured}
                  onChange={(e) => patch('featured', e.target.checked)}
                  style={{ width: 'auto', accentColor: 'var(--red)' }}
                />
                <label htmlFor="featured-cb" style={{ marginBottom: 0, cursor: 'pointer' }}>
                  Featured project (shown prominently on home)
                </label>
              </div>
            </div>
            {savedIdRef.current && form.slug && (
              <div className="adm-section">
                <div className="adm-section-title">Preview</div>
                <a
                  href={`/en/projects/${form.slug}`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-ghost"
                >
                  Open project page ↗
                </a>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}

