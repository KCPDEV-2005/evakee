import { API_BASE } from '../config/api.js';

async function request(path, opts = {}) {
  const url = path.startsWith('/api') ? `${API_BASE}${path.slice(4)}` : `${API_BASE}${path}`;
  const token = typeof window !== 'undefined' ? localStorage.getItem('admin_token') : null;
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...opts.headers,
  };
  const res = await fetch(url, {
    credentials: 'include',
    headers,
    ...opts,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  if (['POST', 'PUT', 'DELETE'].includes(opts.method) && path.startsWith('/api/admin/projects')) {
    try {
      localStorage.setItem('public-projects-changed', String(Date.now()));
    } catch {
      // A browser storage restriction must never turn a successful save into an error.
    }
  }
  return data;
}

// Helper HTTP methods
export async function apiGet(path) {
  return request(path);
}

export async function apiPost(path, body) {
  return request(path, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function apiPut(path, body) {
  return request(path, {
    method: 'PUT',
    body: JSON.stringify(body),
  });
}

export async function apiPatch(path, body) {
  return request(path, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

export async function apiDelete(path) {
  return request(path, {
    method: 'DELETE',
  });
}

export const adminApi = {
  login: async (email, password) => {
    const data = await request('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    if (data?.token && typeof window !== 'undefined') {
      localStorage.setItem('admin_token', data.token);
    }
    return data;
  },

  logout: async () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('admin_token');
    }
    return request('/api/admin/logout', { method: 'POST' });
  },

  me: () => request('/api/admin/me'),

  getProjects: () => request('/api/admin/projects'),

  getProject: (id) => request(`/api/admin/projects/${id}`),

  createProject: (data) =>
    request('/api/admin/projects', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateProject: (id, data) =>
    request(`/api/admin/projects/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  deleteProject: (id) =>
    request(`/api/admin/projects/${id}`, { method: 'DELETE' }),

  reorder: (ids) =>
    request('/api/admin/projects/reorder', {
      method: 'PATCH',
      body: JSON.stringify({ ids }),
    }),

  getFilterCategories: () => request('/api/projects/filter-categories'),

  saveFilterCategories: (categories) =>
    request('/api/admin/filter-categories', {
      method: 'PUT',
      body: JSON.stringify({ categories }),
    }),

  upload: (file, onProgress) => {
    return new Promise((resolve, reject) => {
      const formData = new FormData();
      formData.append('image', file);
      const xhr = new XMLHttpRequest();
      xhr.withCredentials = true;
      if (onProgress) {
        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
        };
      }
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(JSON.parse(xhr.responseText));
        } else {
          reject(new Error(`Upload failed: ${xhr.status}`));
        }
      };
      xhr.onerror = () => reject(new Error('Upload network error'));
      xhr.open('POST', `${API_BASE}/admin/upload`);
      xhr.send(formData);
    });
  },
};

