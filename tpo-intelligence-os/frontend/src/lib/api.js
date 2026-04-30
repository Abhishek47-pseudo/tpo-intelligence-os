const BASE = '/api';

function getToken() {
  return localStorage.getItem('tpo_token');
}

async function request(path, options = {}) {
  const token = getToken();
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  if (res.status === 401) {
    localStorage.removeItem('tpo_token');
    window.location.href = '/login';
    return;
  }

  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

export const api = {
  auth: {
    login: (body) => request('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
    me: () => request('/auth/me'),
  },
  drives: {
    list: () => request('/drives'),
    get: (id) => request(`/drives/${id}`),
    create: (body) => request('/drives', { method: 'POST', body: JSON.stringify(body) }),
    approve: (id) => request(`/drives/${id}/approve`, { method: 'POST' }),
    dueDiligence: (id) => request(`/drives/${id}/due-diligence`, { method: 'POST' }),
    match: (id) => request(`/drives/${id}/match`, { method: 'POST' }),
    getDraftEmail: (id) => request(`/drives/${id}/draft-email`),
    sendEmail: (id) => request(`/drives/${id}/send-email`, { method: 'POST' }),
  },
  students: {
    list: (params = {}) => {
      const qs = new URLSearchParams(params).toString();
      return request(`/students?${qs}`);
    },
    stats: () => request('/students/stats'),
    upload: (formData) => {
      const token = getToken();
      return fetch(`${BASE}/students/upload`, {
        method: 'POST',
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: formData,
      }).then((r) => r.json());
    },
    delete: (id) => request(`/students/${id}`, { method: 'DELETE' }),
  },
  agents: {
    triggerIngest: () => request('/agents/ingest', { method: 'POST' }),
  },
};
