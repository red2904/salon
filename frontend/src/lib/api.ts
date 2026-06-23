const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '');

function buildUrl(path: string) {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;

  if (API_BASE_URL.endsWith('/api') && normalizedPath.startsWith('/api/')) {
    return `${API_BASE_URL}${normalizedPath.slice(4)}`;
  }

  return `${API_BASE_URL}${normalizedPath}`;
}

export type AuthUser = {
  id: string;
  email: string;
  roles: string[];
  profile: any;
  master: any;
};

let accessToken: string | null = localStorage.getItem('accessToken');

export const authStore = {
  getAccessToken: () => accessToken,
  setAccessToken: (token: string | null) => {
    accessToken = token;
    if (token) localStorage.setItem('accessToken', token);
    else localStorage.removeItem('accessToken');
  },
};

function isIsoDate(value: any) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value);
}

function deepTransform(obj: any): any {
  if (Array.isArray(obj)) return obj.map(deepTransform);

  if (obj && typeof obj === 'object') {
    const out: Record<string, any> = {};

    for (const [key, value] of Object.entries(obj)) {
      const newKey = key
        .replace(/([A-Z])/g, '_$1')
        .toLowerCase()
        .replace(/^_/, '');

      let newValue = deepTransform(value);
      if (isIsoDate(newValue)) newValue = newValue.slice(0, 10);

      out[newKey] = newValue;
    }

    return out;
  }

  return obj;
}

function buildPersonName(profile: any, fallback?: string) {
  const fullName = [
    profile?.last_name,
    profile?.first_name,
    profile?.patronymic,
  ]
    .filter(Boolean)
    .join(' ')
    .trim();

  return fullName || fallback || '';
}

function normalizeMaster(item: any) {
  const x = deepTransform(item);

  const profile = x.user?.profile || x.profile || null;

  if (profile?.phone && !x.phone) {
    x.phone = profile.phone;
  }

  if (!x.name) {
    x.name = buildPersonName(profile, x.name);
  }

  if (!x.first_name && profile?.first_name) x.first_name = profile.first_name;
  if (!x.last_name && profile?.last_name) x.last_name = profile.last_name;
  if (!x.patronymic && profile?.patronymic) x.patronymic = profile.patronymic;

  return x;
}

function normalizeService(item: any) {
  return deepTransform(item);
}

function normalizeClient(item: any) {
  const x = deepTransform(item);

  const profile = x.profile || x.user?.profile || null;

  if (!x.name) {
    x.name = buildPersonName(profile, x.name);
  }

  return x;
}

function normalizeAppointment(item: any) {
  const x = deepTransform(item);

  if (x.client) {
    x.user_id = x.client_user_id;
    x.client_profile = x.client.profile || x.client.user?.profile || null;

    if (!x.client_name) {
      x.client_name = buildPersonName(x.client_profile, x.client.name);
    }
  }

  if (typeof x.status === 'string') {
    x.status = x.status.toLowerCase();
  }

  if (x.master) {
    const masterProfile = x.master.user?.profile || x.master.profile || null;
    const masterName = buildPersonName(masterProfile, x.master.name);

    x.masters = {
      ...x.master,
      id: x.master.id,
      name: masterName,
      specialty: x.master.specialty,
      phone: x.master.phone || masterProfile?.phone || '',
    };
  }

  if (x.service) {
    x.services = x.service;
  }

  return x;
}

async function request<T = any>(path: string, options: RequestInit = {}, retry = true, useAuth = true): Promise<T> {
  const headers = new Headers(options.headers || {});

  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }

  if (useAuth && accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }

  const res = await fetch(buildUrl(path), {
    ...options,
    headers,
    credentials: 'include',
  });

  if (useAuth && res.status === 401 && retry) {
    try {
      const refreshed = await fetch(buildUrl('/auth/refresh'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({}),
      });

      if (refreshed.ok) {
        const tokens = await refreshed.json();
        authStore.setAccessToken(tokens.accessToken);
        return request(path, options, false);
      }
    } catch {}

    authStore.setAccessToken(null);
  }

  if (!res.ok) {
    let message = `HTTP ${res.status}`;

    try {
      const err = await res.json();
      message = err.message || err.error || message;
    } catch {}

    throw new Error(Array.isArray(message) ? message.join(', ') : message);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return res.json();
}

export const api = {
  baseUrl: API_BASE_URL,
  get: <T = any>(path: string) => request<T>(path),
  getPublic: <T = any>(path: string) => request<T>(path, {}, true, false),
  post: <T = any>(path: string, body?: any) =>
    request<T>(path, {
      method: 'POST',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),
  patch: <T = any>(path: string, body?: any) =>
    request<T>(path, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  delete: <T = any>(path: string) =>
    request<T>(path, {
      method: 'DELETE',
    }),
};

export const authApi = {
  async register(payload: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    patronymic?: string;
    phone?: string;
  }) {
    return api.post('/auth/register', payload);
  },

  async resendVerification(email: string) {
    return api.post('/auth/resend-verification', { email });
  },

  async login(payload: { email: string; password: string }) {
    const tokens = await api.post('/auth/login', payload);
    authStore.setAccessToken((tokens as any).accessToken);
    return this.me();
  },

  async logout() {
    try {
      await api.post('/auth/logout');
    } finally {
      authStore.setAccessToken(null);
    }
  },

  async me(): Promise<AuthUser | null> {
    if (!authStore.getAccessToken()) return null;

    try {
      return await api.get('/auth/me');
    } catch {
      return null;
    }
  },
};

export const backend = {
  getServices: async () =>
    (await api.get<any[]>('/services')).map(normalizeService),

  getMasters: async () =>
    (await api.get<any[]>('/masters')).map(normalizeMaster),

  getMasterServices: async (masterId?: string) => {
    const path = masterId
      ? `/master-services?masterId=${encodeURIComponent(masterId)}`
      : '/master-services';

    return (await api.get<any[]>(path)).map((item) => {
      const x = deepTransform(item);

      if (x.service) x.services = x.service;
      if (x.master) x.masters = normalizeMaster(x.master);

      return x;
    });
  },

  getAvailability: async (params: {
    masterId?: string;
    availableDate?: string;
    onlyFree?: boolean;
    serviceId?: string;
  }) => {
    const q = new URLSearchParams();

    if (params.masterId) q.set('masterId', params.masterId);
    if (params.availableDate) q.set('availableDate', params.availableDate);
    if (params.onlyFree) q.set('onlyFree', 'true');
    if (params.serviceId) q.set('serviceId', params.serviceId);

    const qs = q.toString();
    return (await api.get<any[]>(`/master-availability${qs ? `?${qs}` : ''}`)).map(deepTransform);
  },

  getAppointments: async (params?: Record<string, string>) => {
    const q = new URLSearchParams(params || {}).toString();
    return (await api.get<any[]>(`/appointments${q ? `?${q}` : ''}`)).map(normalizeAppointment);
  },

  getProfileMe: async () =>
    normalizeClient(await api.get('/clients/me')),

  updateProfileMe: async (payload: any) =>
    normalizeClient(await api.patch('/clients/me', payload)),

  getClients: async () =>
    (await api.get<any[]>('/clients')).map(normalizeClient),

  getUserRoles: async () =>
    (await api.get<any[]>('/admin/user-roles')).map(deepTransform),

  addUserRole: async (userId: string, role: 'ADMIN' | 'MASTER' | 'CLIENT') =>
    api.post('/admin/user-roles', { userId, role }),

  removeUserRole: async (userId: string, role: 'ADMIN' | 'MASTER' | 'CLIENT') =>
    api.delete(`/admin/user-roles?userId=${encodeURIComponent(userId)}&role=${encodeURIComponent(role)}`),

  createService: async (payload: any) =>
    normalizeService(await api.post('/services', payload)),

  updateService: async (id: string, payload: any) =>
    normalizeService(await api.patch(`/services/${id}`, payload)),

  deleteService: async (id: string) =>
    api.delete(`/services/${id}`),

  createMaster: async (payload: any) =>
    normalizeMaster(await api.post('/masters', payload)),

  updateMaster: async (id: string, payload: any) =>
    normalizeMaster(await api.patch(`/masters/${id}`, payload)),

  deleteMaster: async (id: string) =>
    api.delete(`/masters/${id}`),

  createMasterService: async (payload: any) =>
    deepTransform(await api.post('/master-services', payload)),

  updateMasterService: async (id: string, payload: any) =>
    deepTransform(await api.patch(`/master-services/${id}`, payload)),

  deleteMasterService: async (id: string) =>
    api.delete(`/master-services/${id}`),

  createAvailability: async (payload: any) =>
    deepTransform(await api.post('/master-availability', payload)),

  updateAvailability: async (id: string, payload: any) =>
    deepTransform(await api.patch(`/master-availability/${id}`, payload)),

  deleteAvailability: async (id: string) =>
    api.delete(`/master-availability/${id}`),

  createAppointment: async (payload: any) =>
    normalizeAppointment(await api.post('/appointments', payload)),

  cancelAppointment: async (id: string) =>
    api.post(`/appointments/${id}/cancel`),

  completeAppointment: async (id: string) =>
    api.post(`/appointments/${id}/complete`),

  getAnalyticsRevenue: async () =>
    deepTransform(await api.get('/analytics/revenue')),

  getAnalyticsClients: async () =>
    deepTransform(await api.get('/analytics/clients')),

  getAnalyticsDashboard: async () =>
    deepTransform(await api.get('/analytics/dashboard')),

  sendBroadcast: async (payload: any) =>
    deepTransform(await api.post('/broadcast', payload)),

  sendPersonalBroadcast: async (payload: { items: { clientId: string; message: string; recommendationKey?: string; segment?: string; offerType?: string }[] }) =>
    deepTransform(await api.post('/broadcast/personal', payload)),

  getSentRecommendationKeys: async () =>
    deepTransform(await api.get('/broadcast/personal/sent')),

  syncRecommendationStatuses: async () =>
    deepTransform(await api.post('/broadcast/personal/sync-statuses')),

  getSalonSettings: async () => api.getPublic('/settings'),

  updateSalonSettings: async (payload: {
    name?: string;
    phone?: string;
    address?: string;
    email?: string;
    workHours?: string;
  }) => api.patch('/settings', payload),
};

const ML_API_BASE_URL = (import.meta.env.VITE_ML_API_URL || 'https://salon.rpdx.ru/util').replace(/\/$/, '');

async function mlRequest<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});

  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${ML_API_BASE_URL}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  });

  if (!res.ok) {
    let message = `HTTP ${res.status}`;

    try {
      const err = await res.json();
      message = err.message || err.error || message;
    } catch {}

    throw new Error(Array.isArray(message) ? message.join(', ') : message);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return res.json();
}

export type RecommendationItem = {
  client_id: string;
  full_name?: string | null;
  phone?: string | null;
  snapshot_date?: string;
  recommended_segment?: string;
  recommended_offer_type?: string;
  offer_title?: string | null;
  offer_reason?: string | null;
  why_now?: string | null;
  priority?: string | null;
  next_best_master_name?: string | null;
  next_best_service_name?: string | null;
  favorite_master_name?: string | null;
  favorite_service_name?: string | null;
  master_service_confidence?: number | null;
  offer_model_score?: number | null;
  pair_model_score?: number | null;
  overall_confidence?: number | null;
  recommendation_mode?: string | null;
  best_contact_hour?: number | null;
  message_preview?: string | null;
  raw_payload?: any;
};

export const recommendationsApi = {
  baseUrl: ML_API_BASE_URL,

  rebuild: async () =>
    mlRequest('/score/rebuild', { method: 'POST' }),

  rebuildModels: async () =>
    mlRequest('/train/rebuild-models', { method: 'POST' }),

  list: async (params?: Record<string, string | number | undefined | null>) => {
    const q = new URLSearchParams();

    Object.entries(params || {}).forEach(([k, v]) => {
      if (v !== undefined && v !== null && `${v}` !== '') {
        q.set(k, String(v));
      }
    });

    return mlRequest<{ items: RecommendationItem[]; paging: any; filters: any }>(
      `/recommendations${q.toString() ? `?${q.toString()}` : ''}`,
    );
  },

  summary: async () =>
    mlRequest<any[]>('/recommendations/segments/summary'),

  generateOfferMessage: async (body: Record<string, unknown>) =>
    mlRequest<{ message: string; source: string }>('/messages/generate-offer', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
};