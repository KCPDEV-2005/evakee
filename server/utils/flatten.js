export function flattenProject(doc, lang = 'en') {
  if (!doc) return null;
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };

  const targetLang = lang === 'it' ? 'it' : 'en';
  const fallbackLang = targetLang === 'it' ? 'en' : 'it';

  // Title
  if (obj.title && typeof obj.title === 'object') {
    obj.title = obj.title[targetLang] || obj.title[fallbackLang] || '';
  }

  // Roles visibility
  const showRoles = obj.showRoles !== false;
  obj.showRoles = showRoles;
  if (!showRoles) {
    obj.roles = [];
  }

  // Info
  const showInfo = obj.showInfo !== false;
  obj.showInfo = showInfo;
  if (!showInfo) {
    obj.info = '';
  } else if (obj.info && typeof obj.info === 'object') {
    obj.info = obj.info[targetLang] || obj.info[fallbackLang] || '';
  }

  // Concept
  if (Array.isArray(obj.concept)) {
    obj.concept = obj.concept
      .filter((sec) => sec.visible !== false)
      .map((sec) => {
        const title = typeof sec.title === 'object' ? (sec.title[targetLang] || sec.title[fallbackLang] || '') : sec.title;
        const paragraphs = Array.isArray(sec.paragraphs)
          ? sec.paragraphs.map((p) => (typeof p === 'object' ? (p[targetLang] || p[fallbackLang] || '') : p))
          : [];
        return {
          title,
          paragraphs,
          order: typeof sec.order === 'number' ? sec.order : 0,
          visible: true,
        };
      });
  }

  // Cover image flattening for backwards compatibility - prefer urlLarge for crisp quality
  if (obj.coverImage && typeof obj.coverImage === 'object') {
    obj.coverImage = obj.coverImage.urlLarge || obj.coverImage.url || '';
  }

  // Hero image flattening - prefer urlLarge for full crisp quality
  if (obj.heroImage && typeof obj.heroImage === 'object') {
    obj.heroImage = obj.heroImage.urlLarge || obj.heroImage.url || '';
  }

  // Gallery items normalization
  if (Array.isArray(obj.gallery)) {
    obj.gallery = obj.gallery.map((img) => ({
      ...img,
      src: img.urlLarge || img.url || img.src || '',
    }));
  }

  return obj;
}

