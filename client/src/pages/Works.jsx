import React, { useEffect, useState, useMemo } from 'react';
import { useParams } from 'react-router-dom';
import WorksScene3D from '../components/WorksScene3D';
import WorksListView from '../components/WorksListView';
import API_BASE from '../config/api';
import { useSeo } from '../hooks/useSeo';

export default function Works() {
  const { lang = 'en' } = useParams();
  const [projects, setProjects] = useState([]);
  const [allowedFilterCats, setAllowedFilterCats] = useState(null);
  const [filter, setFilter] = useState('ALL');
  const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'list'
  const [isFilterOpen, setIsFilterOpen] = useState(false);

  useSeo({
    title: 'Works | Evakee',
    description: 'Selected projects in branding, digital design, and spatial architecture by Evakee.',
    path: `/${lang}/works`,
  });

  useEffect(() => {
    fetch(`${API_BASE}/projects?lang=${lang}`)
      .then((res) => res.json())
      .then((data) => setProjects(data))
      .catch((err) => console.error(err));

    fetch(`${API_BASE}/projects/filter-categories`)
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data?.categories)) {
          setAllowedFilterCats(data.categories.map((c) => String(c).trim().toUpperCase()));
        }
      })
      .catch(() => {});
  }, [lang]);

  // Build category options dynamically from loaded projects (no hardcoded list or counts)
  const filterCategories = useMemo(() => {
    const map = new Map();
    map.set('ALL', {
      slug: 'ALL',
      label: lang === 'it' ? 'TUTTI' : 'ALL',
      count: projects.length,
    });

    projects.forEach((p) => {
      if (!Array.isArray(p.category)) return;
      const seenInProject = new Set();
      p.category.forEach((rawCat) => {
        const name = typeof rawCat === 'string' ? rawCat.trim() : '';
        if (!name) return;
        const slug = name.toUpperCase();
        if (seenInProject.has(slug)) return;
        seenInProject.add(slug);

        if (!map.has(slug)) {
          map.set(slug, { slug, label: name, count: 0 });
        }
        map.get(slug).count += 1;
      });
    });

    return Array.from(map.values()).filter((c) => {
      if (c.slug === 'ALL') return true;
      if (c.count <= 0) return false;
      if (Array.isArray(allowedFilterCats)) {
        return allowedFilterCats.includes(c.slug);
      }
      return true;
    });
  }, [projects, lang, allowedFilterCats]);

  useEffect(() => {
    if (!filterCategories.some((c) => c.slug === filter)) {
      setFilter('ALL');
    }
  }, [filterCategories, filter]);

  const filteredProjects = useMemo(() => {
    if (filter === 'ALL') return projects;
    return projects.filter(
      (p) => Array.isArray(p.category) && p.category.some((c) => typeof c === 'string' && c.trim().toUpperCase() === filter)
    );
  }, [projects, filter]);

  useEffect(() => {
    if (viewMode === 'grid') {
      document.documentElement.classList.add('gallery-locked');
      document.body.classList.add('gallery-locked');
    } else {
      document.documentElement.classList.remove('gallery-locked');
      document.body.classList.remove('gallery-locked');
    }
    return () => {
      document.documentElement.classList.remove('gallery-locked');
      document.body.classList.remove('gallery-locked');
    };
  }, [viewMode]);

  return (
    <div className="works-page" style={{ position: 'relative', width: '100%', minHeight: '100svh' }}>
      {/* 1. Header Center Controls: GRID / LIST glass pill */}
      <div className="works-controls-top">
        <div className={`works-view-switch ${viewMode === 'list' ? 'is-list-active' : ''}`}>
          <span className="works-view-switch__pill" aria-hidden="true" />
          <button
            type="button"
            className={`works-view-switch__btn ${viewMode === 'grid' ? 'is-active' : ''}`}
            onClick={() => setViewMode('grid')}
            data-hover=""
          >
            Grid
          </button>
          <button
            type="button"
            className={`works-view-switch__btn ${viewMode === 'list' ? 'is-active' : ''}`}
            onClick={() => setViewMode('list')}
            data-hover=""
          >
            List
          </button>
        </div>
      </div>

      {/* 2. Three.js Curved Cylinder Gallery */}
      <WorksScene3D projects={projects} filter={filter} viewMode={viewMode} />

      {/* 3. List Mode Overlay with smooth fade */}
      <div
        style={{
          opacity: viewMode === 'list' ? 1 : 0,
          pointerEvents: viewMode === 'list' ? 'auto' : 'none',
          transition: 'opacity 0.4s cubic-bezier(0.22, 1, 0.36, 1)',
          position: 'relative',
          zIndex: 2,
        }}
      >
        <WorksListView projects={filteredProjects} />
      </div>

      {/* 4. Bottom Center Category Filter Pill */}
      <div className="works-controls-bottom">
        <div className={`works-filter ${isFilterOpen ? 'is-open' : ''}`}>
          {isFilterOpen && (
            <button
              type="button"
              className="works-filter__close"
              aria-label="Close filters"
              onClick={() => setIsFilterOpen(false)}
              data-hover=""
            >
              &times;
            </button>
          )}

          {filterCategories.map((cat) => {
            const isSelected = filter === cat.slug;
            const label = cat.label;
            const count = cat.count;

            return (
              <button
                key={cat.slug}
                type="button"
                className={`works-filter__btn ${isSelected ? 'is-active' : ''}`}
                onClick={() => {
                  if (!isFilterOpen) {
                    setIsFilterOpen(true);
                  } else {
                    setFilter(cat.slug);
                    setIsFilterOpen(false);
                  }
                }}
                data-hover=""
              >
                <span className="works-filter__dot" aria-hidden="true" />
                <span>
                  {label} <sup>({count})</sup>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
