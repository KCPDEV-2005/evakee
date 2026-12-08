import { useEffect } from 'react';

/**
 * Custom hook to update document title, meta description, and canonical link.
 * Exactly matches the pattern established on the About Us page.
 */
export function useSeo({ title, description, path = '' }) {
  useEffect(() => {
    if (title) {
      document.title = title;
    }

    if (description) {
      let metaDesc = document.querySelector('meta[name="description"]');
      if (!metaDesc) {
        metaDesc = document.createElement('meta');
        metaDesc.name = 'description';
        document.head.appendChild(metaDesc);
      }
      metaDesc.content = description;
    }

    if (typeof window !== 'undefined' && path) {
      let canonical = document.querySelector('link[rel="canonical"]');
      if (!canonical) {
        canonical = document.createElement('link');
        canonical.rel = 'canonical';
        document.head.appendChild(canonical);
      }
      const cleanPath = path.startsWith('/') ? path : `/${path}`;
      canonical.href = `${window.location.origin}${cleanPath}`;
    }
  }, [title, description, path]);
}
