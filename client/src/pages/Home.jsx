import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import TogglePill from '../components/TogglePill';
import HomeFooter from '../components/HomeFooter';
import Gallery3D from '../components/Gallery3D';
import { watchPublicProjects } from '../config/api';
import { useSeo } from '../hooks/useSeo';

let cachedHomeProjects = null;

export default function Home() {
  const { lang = 'en' } = useParams();
  const [galleryMode, setGalleryMode] = useState('rings');
  const [counts, setCounts] = useState(null);
  const [projects, setProjects] = useState(cachedHomeProjects || []);

  useSeo({
    title: 'Home | Evakee',
    description: 'Evakee is a design studio focused on brand perception, digital experiences, and visual identity.',
    path: `/${lang}`,
  });

  useEffect(() => watchPublicProjects(lang, (data) => {
    cachedHomeProjects = data.projects;
    setProjects(data.projects);
    setCounts(data.counts);
  }), [lang]);

  useEffect(() => {
    document.documentElement.classList.add('gallery-locked');
    document.body.classList.add('gallery-locked');
    return () => {
      document.documentElement.classList.remove('gallery-locked');
      document.body.classList.remove('gallery-locked');
    };
  }, []);

  return (
    <div style={{ position: 'relative', width: '100%', minHeight: '100svh', overflow: 'hidden' }}>
      {/* 3D WebGL Cylinder Gallery */}
      <Gallery3D
        projects={projects}
        mode={galleryMode}
        currentLang={lang}
      />

      {/* Rings / Spiral Toggle Pill */}
      <TogglePill
        mode={galleryMode}
        onToggle={(newMode) => setGalleryMode(newMode)}
        isRevealed={true}
      />

      {/* 3-Column Home Footer */}
      <HomeFooter currentLang={lang} totalWorks={counts?.total} selectedCount={counts?.selected} />
    </div>
  );
}
