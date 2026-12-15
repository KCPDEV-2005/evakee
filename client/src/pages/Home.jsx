import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import TogglePill from '../components/TogglePill';
import HomeFooter from '../components/HomeFooter';
import Gallery3D from '../components/Gallery3D';
import API_BASE from '../config/api';
import { useSeo } from '../hooks/useSeo';

let cachedHomeProjects = null;

export default function Home() {
  const { lang = 'en' } = useParams();
  const [galleryMode, setGalleryMode] = useState('rings');
  const [projects, setProjects] = useState(cachedHomeProjects || []);

  useSeo({
    title: 'Home | Evakee',
    description: 'Evakee is a design studio focused on brand perception, digital experiences, and visual identity.',
    path: `/${lang}`,
  });

  useEffect(() => {
    fetch(`${API_BASE}/projects?lang=${lang}`)
      .then((res) => res.json())
      .then((data) => {
        cachedHomeProjects = data;
        setProjects(data);
      })
      .catch((err) => {
        console.error('Failed to load projects for gallery:', err);
      });
  }, [lang]);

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
      <HomeFooter currentLang={lang} totalWorks={20} selectedCount={12} />
    </div>
  );
}
