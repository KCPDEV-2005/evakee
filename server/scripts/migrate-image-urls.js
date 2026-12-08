/**
 * Database Migration Script: Normalize Project Image URLs
 *
 * Finds every project image whose url/urlLarge (or gallery items)
 * starts with http(s):// and a tunnel or localhost host, and rewrites it to relative /uploads/... path.
 * Real external URLs (e.g. Cloudinary) are NOT modified.
 *
 * Usage:
 *   node server/scripts/migrate-image-urls.js          (dry run - default)
 *   node server/scripts/migrate-image-urls.js --apply  (write changes to database)
 */

import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/k95_portfolio';
const isApply = process.argv.includes('--apply');

const TUNNEL_AND_LOCAL_HOSTS = [
  'devtunnels.ms',
  'ngrok',
  'trycloudflare.com',
  'loca.lt',
  'localhost',
  '127.0.0.1',
];

function normalizeUrl(val) {
  if (!val || typeof val !== 'string') return val;
  if (!val.startsWith('http://') && !val.startsWith('https://')) return val;

  try {
    const parsed = new URL(val);
    const isTunnelOrLocal = TUNNEL_AND_LOCAL_HOSTS.some((host) =>
      parsed.hostname.includes(host)
    );
    if (isTunnelOrLocal) {
      let relPath = parsed.pathname;
      if (!relPath.startsWith('/')) relPath = `/${relPath}`;
      return relPath;
    }
  } catch {
    // Keep as is if invalid URL
  }
  return val;
}

function normalizeImageObj(imgObj, changesList, fieldPrefix) {
  if (!imgObj || typeof imgObj !== 'object') return false;
  let modified = false;

  if (imgObj.url) {
    const norm = normalizeUrl(imgObj.url);
    if (norm !== imgObj.url) {
      changesList.push(`${fieldPrefix}.url: "${imgObj.url}" -> "${norm}"`);
      imgObj.url = norm;
      modified = true;
    }
  }

  if (imgObj.urlLarge) {
    const norm = normalizeUrl(imgObj.urlLarge);
    if (norm !== imgObj.urlLarge) {
      changesList.push(`${fieldPrefix}.urlLarge: "${imgObj.urlLarge}" -> "${norm}"`);
      imgObj.urlLarge = norm;
      modified = true;
    }
  }

  return modified;
}

async function run() {
  console.log(`\n======================================================`);
  console.log(`Image URL Migration Script`);
  console.log(`Mode: ${isApply ? 'APPLY (writing to database)' : 'DRY RUN (no database changes)'}`);
  console.log(`Database: ${MONGODB_URI}`);
  console.log(`======================================================\n`);

  await mongoose.connect(MONGODB_URI);
  const collection = mongoose.connection.db.collection('projects');
  const projects = await collection.find({}).toArray();

  let modifiedDocsCount = 0;
  let totalFieldsChanged = 0;

  for (const doc of projects) {
    const changes = [];
    let docChanged = false;

    // 1. coverImage
    if (doc.coverImage) {
      if (typeof doc.coverImage === 'string') {
        const norm = normalizeUrl(doc.coverImage);
        if (norm !== doc.coverImage) {
          changes.push(`coverImage (string): "${doc.coverImage}" -> "${norm}"`);
          doc.coverImage = norm;
          docChanged = true;
        }
      } else {
        if (normalizeImageObj(doc.coverImage, changes, 'coverImage')) {
          docChanged = true;
        }
      }
    }

    // 2. heroImage
    if (doc.heroImage) {
      if (typeof doc.heroImage === 'string') {
        const norm = normalizeUrl(doc.heroImage);
        if (norm !== doc.heroImage) {
          changes.push(`heroImage (string): "${doc.heroImage}" -> "${norm}"`);
          doc.heroImage = norm;
          docChanged = true;
        }
      } else {
        if (normalizeImageObj(doc.heroImage, changes, 'heroImage')) {
          docChanged = true;
        }
      }
    }

    // 3. gallery
    if (Array.isArray(doc.gallery)) {
      doc.gallery.forEach((item, idx) => {
        if (typeof item === 'string') {
          const norm = normalizeUrl(item);
          if (norm !== item) {
            changes.push(`gallery[${idx}] (string): "${item}" -> "${norm}"`);
            doc.gallery[idx] = norm;
            docChanged = true;
          }
        } else if (item && typeof item === 'object') {
          if (normalizeImageObj(item, changes, `gallery[${idx}]`)) {
            docChanged = true;
          }
        }
      });
    }

    if (docChanged) {
      modifiedDocsCount++;
      totalFieldsChanged += changes.length;
      console.log(`[Project: "${doc.slug || doc.title?.en || doc._id}"] - ${changes.length} field(s) changed:`);
      changes.forEach((c) => console.log(`   - ${c}`));

      if (isApply) {
        await collection.updateOne(
          { _id: doc._id },
          {
            $set: {
              coverImage: doc.coverImage,
              heroImage: doc.heroImage,
              gallery: doc.gallery,
            },
          }
        );
      }
      console.log('');
    }
  }

  console.log(`------------------------------------------------------`);
  console.log(`Summary:`);
  console.log(`  Total Projects Checked:  ${projects.length}`);
  console.log(`  Documents with changes:  ${modifiedDocsCount}`);
  console.log(`  Total Fields to update:  ${totalFieldsChanged}`);
  console.log(`------------------------------------------------------`);

  if (!isApply) {
    console.log(`\nDry run complete. No data was modified.`);
    console.log(`To apply these changes, run:`);
    console.log(`  node server/scripts/migrate-image-urls.js --apply\n`);
  } else {
    console.log(`\nChanges successfully applied to database!\n`);
  }

  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
