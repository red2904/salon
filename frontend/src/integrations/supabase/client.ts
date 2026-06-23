import { authApi, authStore, backend } from '@/lib/api';

type Filter = { op: 'eq' | 'in' | 'not'; column: string; value: any; extra?: any };

type Listener = (event: string, session: any | null) => void;
const listeners = new Set<Listener>();

function emitAuth(event: string, session: any | null) {
  listeners.forEach((cb) => {
    try { cb(event, session); } catch {}
  });
}

function toSessionUser(me: any) {
  if (!me) return null;
  return { id: me.id, email: me.email, user_metadata: me.profile || {} };
}

function toSession(me: any) {
  if (!me) return null;
  return { access_token: authStore.getAccessToken(), user: toSessionUser(me) };
}

function snake(value: any): any {
  if (Array.isArray(value)) return value.map(snake);
  if (!value || typeof value !== 'object') return value;
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(value)) {
    const nk = k.replace(/([A-Z])/g, '_$1').toLowerCase().replace(/^_/, '');
    out[nk] = snake(v);
  }
  return out;
}

function normalizeAppointment(item: any) {
  const x = snake(item);
  if (x.client) {
    x.user_id = x.client_user_id;
    x.client_profile = x.client.profile || null;
  }
  if (typeof x.status === 'string') x.status = x.status.toLowerCase();
  if (x.master) x.masters = { id: x.master.id, name: x.master.name, specialty: x.master.specialty };
  if (x.service) x.services = x.service;
  return x;
}

function normalizeMaster(item: any) {
  const x = snake(item);
  if (x.user?.profile?.phone && !x.phone) x.phone = x.user.profile.phone;
  return x;
}

function normalizeProfile(item: any) {
  const x = snake(item);
  if (x.birth_date && typeof x.birth_date === 'string') x.birth_date = x.birth_date.slice(0, 10);
  if (x.created_at && typeof x.created_at === 'string') x.created_at = x.created_at.slice(0, 10);
  return x;
}

function applyFilters(rows: any[], filters: Filter[]) {
  return rows.filter((row) => filters.every((f) => {
    const val = row?.[f.column];
    if (f.op === 'eq') return val === f.value;
    if (f.op === 'in') return Array.isArray(f.value) && f.value.includes(val);
    if (f.op === 'not') {
      if (f.extra === 'is' && f.value === null) return val !== null && val !== undefined;
      return val !== f.value;
    }
    return true;
  }));
}

class QueryBuilder {
  table: string;
  mode: 'select' | 'insert' | 'update' | 'delete' = 'select';
  selectColumns = '*';
  selectOpts: any = {};
  filters: Filter[] = [];
  orderings: Array<{ column: string; ascending: boolean }> = [];
  payload: any;
  expectSingle = false;
  expectMaybeSingle = false;

  constructor(table: string) { this.table = table; }
  select(columns = '*', opts: any = {}) { this.mode = 'select'; this.selectColumns = columns; this.selectOpts = opts || {}; return this; }
  insert(payload: any) { this.mode = 'insert'; this.payload = payload; return this; }
  update(payload: any) { this.mode = 'update'; this.payload = payload; return this; }
  delete() { this.mode = 'delete'; return this; }
  eq(column: string, value: any) { this.filters.push({ op: 'eq', column, value }); return this; }
  in(column: string, value: any[]) { this.filters.push({ op: 'in', column, value }); return this; }
  not(column: string, extra: any, value: any) { this.filters.push({ op: 'not', column, value, extra }); return this; }
  order(column: string, opts?: { ascending?: boolean }) { this.orderings.push({ column, ascending: opts?.ascending !== false }); return this; }
  single() { this.expectSingle = true; return this; }
  maybeSingle() { this.expectMaybeSingle = true; return this; }
  then(resolve: any, reject: any) { return this.execute().then(resolve, reject); }
  catch(reject: any) { return this.execute().catch(reject); }
  finally(cb: any) { return this.execute().finally(cb); }

  async execute() {
    try {
      let result: any;
      if (this.mode === 'select') result = await this.executeSelect();
      else if (this.mode === 'insert') result = await this.executeInsert();
      else if (this.mode === 'update') result = await this.executeUpdate();
      else result = await this.executeDelete();
      return { data: result?.data ?? result ?? null, error: null, count: result?.count ?? null };
    } catch (error: any) {
      return { data: null, error, count: null };
    }
  }

  private async currentMe() {
    return authApi.me();
  }

  private async executeSelect() {
    const head = !!this.selectOpts?.head;
    const needCount = this.selectOpts?.count === 'exact';
    let rows: any[] = [];

    if (this.table === 'appointments') rows = (await backend.getAppointments()).map(normalizeAppointment);
    else if (this.table === 'services') rows = (await backend.getServices()).map(snake);
    else if (this.table === 'master_services') rows = (await backend.getMasterServices()).map((x: any) => {
      const y = snake(x); if (y.master) y.masters = y.master; if (y.service) y.services = y.service; return y;
    });
    else if (this.table === 'masters') rows = (await backend.getMasters()).map(normalizeMaster);
    else if (this.table === 'master_availability') rows = (await backend.getAvailability({})).map(snake);
    else if (this.table === 'user_roles') rows = (await backend.getUserRoles()).map((x: any) => ({ ...snake(x), role: String(x.role || '').toLowerCase() }));
    else if (this.table === 'profiles') {
      const me = await this.currentMe();
      const eqUser = this.filters.find((f) => f.op === 'eq' && f.column === 'user_id');
      if (eqUser && me && eqUser.value === me.id) rows = [normalizeProfile(me.profile)];
      else rows = (await backend.getClients()).map(normalizeProfile);
    }

    rows = applyFilters(rows, this.filters);
    for (const ord of this.orderings.slice().reverse()) {
      rows.sort((a, b) => {
        const av = a?.[ord.column]; const bv = b?.[ord.column];
        if (av == null && bv == null) return 0;
        if (av == null) return ord.ascending ? -1 : 1;
        if (bv == null) return ord.ascending ? 1 : -1;
        return ord.ascending ? String(av).localeCompare(String(bv)) : String(bv).localeCompare(String(av));
      });
    }

    if (head) return { data: null, count: needCount ? rows.length : null };
    if (this.expectSingle) return rows[0] ?? null;
    if (this.expectMaybeSingle) return rows[0] ?? null;
    return { data: rows, count: needCount ? rows.length : null };
  }

  private async executeInsert() {
    const p = this.payload;
    if (this.table === 'appointments') return await backend.createAppointment({
      serviceId: p.service_id,
      masterId: p.master_id,
      appointmentDate: p.appointment_date,
      startTime: p.start_time,
      notes: p.notes,
    });
    if (this.table === 'services') return await backend.createService({
      name: p.name, category: p.category, price: Number(p.price), isActive: p.is_active ?? true,
    });
    if (this.table === 'masters') return await backend.createMaster({
      name: p.name, specialty: p.specialty, email: p.email, password: p.password, firstName: p.first_name, lastName: p.last_name, patronymic: p.patronymic, phone: p.phone, isActive: p.is_active,
    });
    if (this.table === 'master_services') return await backend.createMasterService({ masterId: p.master_id, serviceId: p.service_id, durationMinutes: Number(p.duration_minutes) });
    if (this.table === 'master_availability') {
      const rows = Array.isArray(p) ? p : [p];
      const created = [];
      for (const row of rows) created.push(await backend.createAvailability({ masterId: row.master_id, availableDate: row.available_date, startTime: row.start_time, endTime: row.end_time }));
      return Array.isArray(p) ? created : created[0];
    }
    if (this.table === 'user_roles') return await backend.addUserRole(p.user_id, String(p.role).toUpperCase() as any);
    throw new Error(`Insert unsupported for ${this.table}`);
  }

  private async executeUpdate() {
    const filters = Object.fromEntries(this.filters.filter((f) => f.op === 'eq').map((f) => [f.column, f.value]));
    const p = this.payload;
    if (this.table === 'profiles') {
      return await backend.updateProfileMe({ lastName: p.last_name, firstName: p.first_name, patronymic: p.patronymic, phone: p.phone, birthDate: p.birth_date });
    }
    if (this.table === 'appointments') {
      if (p.status === 'cancelled') return await backend.cancelAppointment(filters.id);
      if (p.status === 'completed') return await backend.completeAppointment(filters.id);
      throw new Error('Unsupported appointment update');
    }
    if (this.table === 'master_availability') {
      const all = (await backend.getAvailability({ masterId: filters.master_id, availableDate: filters.available_date })).map(snake);
      const slot = all.find((s: any) => s.start_time === filters.start_time) || all.find((s: any) => s.id === filters.id);
      if (!slot) throw new Error('Слот не найден');
      return await backend.updateAvailability(slot.id, {
        availableDate: p.available_date ?? slot.available_date,
        startTime: p.start_time ?? slot.start_time,
        endTime: p.end_time ?? slot.end_time,
      });
    }
    if (this.table === 'masters') return await backend.updateMaster(filters.id, { name: p.name, specialty: p.specialty, isActive: p.is_active });
    if (this.table === 'services') return await backend.updateService(filters.id, { name: p.name, category: p.category, price: Number(p.price), isActive: p.is_active });
    if (this.table === 'master_services') return await backend.updateMasterService(filters.id, { durationMinutes: Number(p.duration_minutes) });
    throw new Error(`Update unsupported for ${this.table}`);
  }

  private async executeDelete() {
    const filters = Object.fromEntries(this.filters.filter((f) => f.op === 'eq').map((f) => [f.column, f.value]));
    if (this.table === 'user_roles') return await backend.removeUserRole(filters.user_id, String(filters.role).toUpperCase() as any);
    if (this.table === 'services') return await backend.deleteService(filters.id);
    if (this.table === 'master_services') return await backend.deleteMasterService(filters.id);
    if (this.table === 'master_availability') return await backend.deleteAvailability(filters.id);
    throw new Error(`Delete unsupported for ${this.table}`);
  }
}

export const supabase = {
  auth: {
    async signUp({ email, password, options }: any) {
      try {
        await authApi.register({
          email,
          password,
          firstName: options?.data?.first_name || '',
          lastName: options?.data?.last_name || '',
          patronymic: options?.data?.patronymic || '',
          phone: options?.data?.phone || '',
        });
        return { data: { user: null, session: null }, error: null };
      } catch (error: any) {
        return { data: { user: null, session: null }, error };
      }
    },
    async signInWithPassword({ email, password }: any) {
      try {
        await authApi.login({ email, password });
        const me = await authApi.me();
        const session = toSession(me);
        emitAuth('SIGNED_IN', session);
        return { data: { user: toSessionUser(me), session }, error: null };
      } catch (error: any) {
        return { data: { user: null, session: null }, error };
      }
    },
    async resend({ email }: any) {
      try {
        await authApi.resendVerification(email);
        return { data: {}, error: null };
      } catch (error: any) {
        return { data: null, error };
      }
    },
    async signOut() {
      await authApi.logout();
      emitAuth('SIGNED_OUT', null);
      return { error: null };
    },
    async getSession() {
      const me = await authApi.me();
      return { data: { session: toSession(me) } };
    },
    onAuthStateChange(callback: Listener) {
      listeners.add(callback);
      return { data: { subscription: { unsubscribe: () => listeners.delete(callback) } } };
    },
  },
  from(table: string) {
    return new QueryBuilder(table);
  },
  functions: {
    async invoke(name: string, { body }: any = {}) {
      try {
        if (name === 'create-master') return { data: await backend.createMaster(body), error: null };
        throw new Error(`Function ${name} not supported`);
      } catch (error: any) {
        return { data: null, error };
      }
    },
  },
};
