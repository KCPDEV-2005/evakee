import * as THREE from 'three';
import { imageUrl } from '../config/api.js';

// Global shared texture cache: Map<url, THREE.Texture>
export const sharedTextureCache = new Map();

// Global image bitmap / decoded image cache: Map<url, Promise<ImageBitmap | HTMLImageElement>>
const pendingLoads = new Map();

/**
 * Load an image texture using createImageBitmap when available for off-main-thread decode,
 * fallback to HTMLImageElement. Supports 1 retry on error.
 */
export async function loadDecodedImage(rawUrl, retryCount = 1) {
  if (!rawUrl) return null;
  const url = imageUrl(rawUrl);
  if (pendingLoads.has(url)) {
    return pendingLoads.get(url);
  }

  const loadPromise = (async () => {
    let attempt = 0;
    while (attempt <= retryCount) {
      try {
        if (typeof window !== 'undefined' && 'createImageBitmap' in window) {
          const resp = await fetch(url, { mode: 'cors' });
          if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
          const blob = await resp.blob();
          const bitmap = await createImageBitmap(blob, {
            imageOrientation: 'flipY',
            premultiplyAlpha: 'none',
            colorSpaceConversion: 'default',
          });
          return bitmap;
        } else {
          return await new Promise((resolve, reject) => {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => resolve(img);
            img.onerror = (e) => reject(e);
            img.src = url;
          });
        }
      } catch (err) {
        attempt++;
        if (attempt > retryCount) {
          console.warn(`[TextureLoader] Failed to load ${url} after retry:`, err);
          return null;
        }
      }
    }
    return null;
  })();

  pendingLoads.set(url, loadPromise);
  return loadPromise;
}

/**
 * Get or load a THREE.Texture with crisp settings (SRGB, anisotropy, mipmaps).
 */
export function getOrCreateTexture(rawUrl, onReady) {
  if (!rawUrl) return null;
  const url = imageUrl(rawUrl);
  if (sharedTextureCache.has(url)) {
    const cached = sharedTextureCache.get(url);
    if (onReady && cached.image) {
      onReady(cached);
    }
    return cached;
  }

  const tex = new THREE.Texture();
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;

  sharedTextureCache.set(url, tex);

  loadDecodedImage(url).then((imgSource) => {
    if (imgSource) {
      tex.image = imgSource;
      tex.needsUpdate = true;
      if (onReady) onReady(tex);
    }
  });

  return tex;
}
