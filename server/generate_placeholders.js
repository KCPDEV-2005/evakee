import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const outDir = path.resolve(__dirname, '../client/public/placeholders');

if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

// 13 items aspect ratios & layouts matching PROJECT_PAGE.md:
// 1: single (aspect 1.64, wide)
// 2, 3: duo (aspect 0.80, half)
// 4: single (aspect 1.43, wide)
// 5, 6: duo (aspect 0.80 and 1.0, half)
// 7: single (aspect 1.63, wide)
// 8: single (aspect 1.71, wide)
// 9: single (aspect 1.71, wide)
// 10, 11: duo (aspect 0.80, half)
// 12: single (aspect 1.71, wide)
// 13: single (aspect 1.50, wide)

export const galleryTemplate = [
  { id: 1, aspect: 1.64, layout: 'wide', label: '1.64 Wide' },
  { id: 2, aspect: 0.80, layout: 'half', label: '0.80 Portrait' },
  { id: 3, aspect: 0.80, layout: 'half', label: '0.80 Portrait' },
  { id: 4, aspect: 1.43, layout: 'wide', label: '1.43 Wide' },
  { id: 5, aspect: 0.80, layout: 'half', label: '0.80 Portrait' },
  { id: 6, aspect: 1.00, layout: 'half', label: '1.00 Square' },
  { id: 7, aspect: 1.63, layout: 'wide', label: '1.63 Wide' },
  { id: 8, aspect: 1.71, layout: 'wide', label: '1.71 Wide' },
  { id: 9, aspect: 1.71, layout: 'wide', label: '1.71 Wide' },
  { id: 10, aspect: 0.80, layout: 'half', label: '0.80 Portrait' },
  { id: 11, aspect: 0.80, layout: 'half', label: '0.80 Portrait' },
  { id: 12, aspect: 1.71, layout: 'wide', label: '1.71 Wide' },
  { id: 13, aspect: 1.50, layout: 'wide', label: '1.50 Wide' },
];

function generateSvgPlaceholder(filename, aspect, label, index) {
  const baseW = 1200;
  const baseH = Math.round(baseW / aspect);
  
  // Alternating brand gradients: red (#FF3B3B / #8B0000) and black (#1A1A1A / #0A0A0A / #331111)
  const isRedVariant = index % 2 === 0;
  const c1 = isRedVariant ? '#FF3B3B' : '#141414';
  const c2 = isRedVariant ? '#7A0000' : '#2A0505';
  const accent = isRedVariant ? '#FFFFFF' : '#FF3B3B';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${baseW}" height="${baseH}" viewBox="0 0 ${baseW} ${baseH}">
  <defs>
    <linearGradient id="grad-${index}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${c1}" />
      <stop offset="100%" stop-color="${c2}" />
    </linearGradient>
    <pattern id="grid-${index}" width="40" height="40" patternUnits="userSpaceOnUse">
      <path d="M 40 0 L 0 0 0 40" fill="none" stroke="${accent}" stroke-width="0.75" stroke-opacity="0.15"/>
    </pattern>
  </defs>
  <rect width="100%" height="100%" fill="url(#grad-${index})"/>
  <rect width="100%" height="100%" fill="url(#grid-${index})"/>
  <circle cx="${baseW / 2}" cy="${baseH / 2}" r="${Math.min(baseW, baseH) * 0.22}" fill="none" stroke="${accent}" stroke-width="2" stroke-opacity="0.3"/>
  <text x="${baseW / 2}" y="${baseH / 2 - 12}" fill="${accent}" font-family="system-ui, sans-serif" font-weight="600" font-size="34" letter-spacing="4" text-anchor="middle">EVAKEE ARCHIVE</text>
  <text x="${baseW / 2}" y="${baseH / 2 + 36}" fill="${accent}" font-family="system-ui, sans-serif" font-weight="400" font-size="22" letter-spacing="2" opacity="0.85" text-anchor="middle">ASPECT ${label} · 0${index}</text>
</svg>`;

  fs.writeFileSync(path.join(outDir, filename), svg);
}

// Generate cover placeholder as well
generateSvgPlaceholder('cover-placeholder.svg', 0.737, '0.74 Cover', 0);

// Generate for all 13 items
galleryTemplate.forEach(item => {
  generateSvgPlaceholder(`gallery-${item.id}.svg`, item.aspect, item.label, item.id);
});

console.log('Generated SVG placeholders in client/public/placeholders/');

