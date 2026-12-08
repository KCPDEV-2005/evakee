import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Project from './models/Project.js';
import { galleryTemplate } from './generate_placeholders.js';

dotenv.config();

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/k95_portfolio';

const sampleRoles = [
  ['Branding', 'Direction', 'Wayfinding', 'Typography'],
  ['Digital Experience', 'Creative Direction', 'Sound Design', 'WebGL'],
  ['Type Design', 'Generative Design', 'Editorial', 'Art Direction'],
  ['Product Visualization', '3D Motion', 'Industrial Design', 'Campaign'],
  ['Spatial Installation', 'Architecture', 'Interaction Design', 'Lighting'],
  ['UI / UX Architecture', 'Telemetry Design', 'Design System', 'Prototyping'],
];

const sampleInfos = [
  {
    en: 'A sensory exploration balancing architectural form and kinetic typography. The studio crafted a cohesive system extending from digital spaces to tactile physical signage.',
    it: 'Un’esplorazione sensoriale che bilancia forma architettonica e tipografia cinetica. Lo studio ha creato un sistema coeso dagli spazi digitali alla segnaletica tattile.',
  },
  {
    en: 'An acoustic research laboratory identity designed around pure frequency feedback and procedural typography. Focused on minimalist interfaces with maximum kinetic tactility.',
    it: 'Identità per un laboratorio di ricerca acustica progettata su feedback di frequenza pura e tipografia procedurale. Interfacce minimaliste e tattilità cinetica.',
  },
  {
    en: 'A fluid typographical study translating physical turbulence into dynamic font behaviors. Built for generative identity frameworks and digital brand expressions.',
    it: 'Studio tipografico fluido che traduce le turbolenze fisiche in comportamenti dinamici dei caratteri tipografici.',
  },
  {
    en: 'Precision horology captured through calculated light, brutalist geometries, and mono-spaced compositional precision.',
    it: 'Orologeria di precisione catturata attraverso luce calcolata, geometrie brutaliste e composizione rigorosa.',
  },
  {
    en: 'An adaptive kinetic architecture initiative responsive to solar patterns and spatial shadow projections across public spaces.',
    it: 'Iniziativa architettonica cinetica adattiva che risponde alle variazioni solari e proiezioni d’ombra negli spazi pubblici.',
  },
  {
    en: 'A unified spatial telemetry interface engineered for autonomous transport systems, balancing high-density diagnostics with intuitive human guidance.',
    it: 'Interfaccia di telemetria spaziale unificata per sistemi di trasporto autonomo, bilanciando diagnostica e guida umana intuitiva.',
  },
];

const sampleConcepts = [
  {
    title: {
      en: 'CONCEPT',
      it: 'CONCETTO',
    },
    paragraphs: [
      {
        en: 'Taking two simple geometric shapes—the circle and the angled slash—we built an expansive visual dialogue examining friction between precision and gesture.',
        it: 'Partendo da due forme geometriche elementari — il cerchio e il tratto angolato — abbiamo costruito un dialogo visivo che esamina la tensione tra precisione e gesto.',
      },
      {
        en: 'During five weeks of intensive research, our team iterated on material physics and light dispersion, creating custom tactile surfaces that react to viewing angles.',
        it: 'Durante cinque settimane di ricerca intensiva, il team ha iterato su fisica dei materiali e dispersione luminosa, creando superfici tattili reattive all’angolo di visione.',
      },
      {
        en: 'We chose to counter balance deep obsidian blacks with high-saturation cadmium red accents, establishing an unmistakable graphic footprint.',
        it: 'Abbiamo bilanciato neri ossidiana profondi con accenti rosso cadmio ad alta saturazione, definendo un’impronta grafica inconfondibile.',
      },
    ],
  },
  {
    title: {
      en: 'EXPERIMENTATION',
      it: 'SPERIMENTAZIONE',
    },
    paragraphs: [
      {
        en: 'To articulate sound as tangible form, we developed procedural shaders simulating wave propagation through granular particulate mediums.',
        it: 'Per articolare il suono come forma tangibile, abbiamo sviluppato shader procedurali che simulano la propagazione ondosa.',
      },
      {
        en: 'The identity needed to speak in pure signals: monochromatic contrast, monolithic type scales, and instantaneous sonic feedback.',
        it: 'L’identità doveva comunicare in segnali puri: contrasto monocromatico, scale tipografiche monolitiche e feedback sonoro istantaneo.',
      },
    ],
  },
];

const rawProjects = [
  {
    title: { en: 'Aura Spatial Identity', it: 'Aura Identità Spaziale' },
    slug: 'aura-spatial-identity',
    category: ['Branding', 'Direction'],
    year: 2024,
    roles: sampleRoles[0],
    info: sampleInfos[0],
    order: 1,
  },
  {
    title: { en: 'Monolith Sound Lab', it: 'Monolith Laboratorio Sonoro' },
    slug: 'monolith-sound-lab',
    category: ['Digital Experience', 'Sound'],
    year: 2023,
    roles: sampleRoles[1],
    info: sampleInfos[1],
    order: 2,
  },
  {
    title: { en: 'Kroma Dynamic Type', it: 'Kroma Carattere Dinamico' },
    slug: 'kroma-dynamic-type',
    category: ['Typography', 'Generative'],
    year: 2024,
    roles: sampleRoles[2],
    info: sampleInfos[2],
    order: 3,
  },
  {
    title: { en: 'Vesper Minimal Watch', it: 'Vesper Orologio Minimale' },
    slug: 'vesper-minimal-watch',
    category: ['Product Design', '3D'],
    year: 2022,
    roles: sampleRoles[3],
    info: sampleInfos[3],
    order: 4,
  },
  {
    title: { en: 'Solstice Solar Pavilion', it: 'Solstice Padiglione Solare' },
    slug: 'solstice-solar-pavilion',
    category: ['Architecture', 'Installation'],
    year: 2023,
    roles: sampleRoles[4],
    info: sampleInfos[4],
    order: 5,
  },
  {
    title: { en: 'Nexus Autonomous Mobility', it: 'Nexus Mobilità Autonoma' },
    slug: 'nexus-autonomous-mobility',
    category: ['UI / UX', 'Motion'],
    year: 2024,
    roles: sampleRoles[5],
    info: sampleInfos[5],
    order: 6,
  },
];

const placeholderProjects = rawProjects.map((p, idx) => ({
  ...p,
  status: 'published',
  featured: idx === 0 || idx === 1,
  coverImage: {
    url: '/placeholders/cover-placeholder.webp',
    urlLarge: '/placeholders/cover-placeholder.webp',
    width: 1440,
    height: 900,
    aspect: 1.6,
    alt: `${p.title.en} Cover`,
    layout: 'full',
  },
  description: `${p.title.en} showcase.`,
  concept: sampleConcepts,
  gallery: galleryTemplate.map((g) => ({
    url: `/placeholders/gallery-${g.id}.webp`,
    urlLarge: `/placeholders/gallery-${g.id}.webp`,
    width: Math.round(1200 * g.aspect),
    height: 1200,
    aspect: g.aspect,
    alt: `${p.title.en} — ${g.label}`,
    layout: g.layout,
  })),
}));

async function seed() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('[Seed] Connected to MongoDB');

    await Project.deleteMany({});
    console.log('[Seed] Cleared existing projects');

    const created = await Project.insertMany(placeholderProjects);
    console.log(`[Seed] Successfully inserted ${created.length} placeholder projects!`);

    await mongoose.disconnect();
    console.log('[Seed] Database disconnected');
  } catch (err) {
    console.error('[Seed] Error seeding projects:', err);
    process.exit(1);
  }
}

seed();
