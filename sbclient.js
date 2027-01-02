// عميل Supabase خفيف مكتوب بدل مكتبة supabase-js، عشان الموقع يشتغل من غير ما يحمّل أي حاجة من مواقع خارجية
// (بعض شبكات المدارس بتحجب jsDelivr). بيدعم بس اللي الموقع محتاجه.
const KEY = 'tanty-auth-v1';
const NET = 'تعذّر الاتصال بالخادم. اتأكد من الإنترنت أو جرّب من شبكة تانية.';

// محاولة تانية لو الشبكة قطعت لحظة (بس للطلبات اللي مفيهاش تكرار خطر)
async function net(u, o, tries = 3) {
  for (let i = 1; ; i++) {
    try { return await fetch(u, o); }
    catch (e) { if (i >= tries) throw e; await new Promise((r) => setTimeout(r, 700 * i)); }
  }
}

export function createClient(url, anon) {
  url = url.replace(/\/+$/, '');
  let session = null, subs = [];
  try { session = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { session = null; }
  const save = () => { try { session ? localStorage.setItem(KEY, JSON.stringify(session)) : localStorage.removeItem(KEY); } catch (e) { /* مفيش تخزين */ } };
  const emit = (ev) => subs.slice().forEach((f) => { try { f(ev, session); } catch (e) { console.warn(e); } });
  try { window.addEventListener('storage', (e) => { if (e.key !== KEY) return; try { session = JSON.parse(e.newValue || 'null'); } catch (x) { session = null; } emit(session ? 'TOKEN_REFRESHED' : 'SIGNED_OUT'); }); } catch (e) { /* تجاهل */ }
  const offline = () => { try { window.dispatchEvent(new Event('sb-offline')); } catch (e) { /* تجاهل */ } };

  const mkSession = (d) => {
    if (!d || !d.access_token) return null;
    return { access_token: d.access_token, refresh_token: d.refresh_token, expires_at: Math.floor(Date.now() / 1000) + (d.expires_in || 3600), user: d.user };
  };
  let refreshing = null;
  async function fresh() {
    if (!session) return null;
    if (session.expires_at - 30 > Date.now() / 1000) return session;
    if (!refreshing) {
      refreshing = (async () => {
        try {
          const r = await net(url + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: { apikey: anon, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: session.refresh_token }) });
          const d = await r.json();
          if (r.ok && d.access_token) { session = mkSession(d); save(); emit('TOKEN_REFRESHED'); }
          else if (r.status === 400 || r.status === 401 || r.status === 403) {
            // تاب تانية ممكن تكون جدّدت الجلسة قبلنا: لو لقينا جلسة أحدث في التخزين نستخدمها بدل ما نطلّع المستخدم
            let other = null; try { other = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { other = null; }
            if (other && other.refresh_token && other.refresh_token !== session.refresh_token) { session = other; emit('TOKEN_REFRESHED'); }
            else { session = null; save(); emit('SIGNED_OUT'); }
          }
        } catch (e) { offline(); }
        refreshing = null;
      })();
    }
    await refreshing;
    return session;
  }
  async function headers(extra) {
    const s = await fresh();
    const h = { apikey: anon, ...extra };
    if (s) h.Authorization = 'Bearer ' + s.access_token;
    return h;
  }
  const errOf = (d, r) => ({ message: (d && (d.message || d.msg || d.error_description || d.error)) || ('HTTP ' + r.status), code: d && (d.code || d.error_code), status: r.status });

  // ---------- قاعدة البيانات
  class Q {
    constructor(t) { this.t = t; this.m = 'GET'; this.p = new URLSearchParams(); this.p.set('select', '*'); this.body = null; this.prefer = []; this.isOne = false; this.ret = false; this.ord = []; }
    select(cols) { if (cols && cols !== '*') this.p.set('select', cols); this.ret = true; return this; }
    insert(row) { this.m = 'POST'; this.body = row; return this; }
    update(row) { this.m = 'PATCH'; this.body = row; return this; }
    delete() { this.m = 'DELETE'; return this; }
    upsert(row, o = {}) { this.m = 'POST'; this.body = row; this.prefer.push('resolution=merge-duplicates'); if (o.onConflict) this.p.set('on_conflict', o.onConflict); return this; }
    eq(k, v) { this.p.append(k, 'eq.' + v); return this; }
    gte(k, v) { this.p.append(k, 'gte.' + v); return this; }
    lte(k, v) { this.p.append(k, 'lte.' + v); return this; }
    neq(k, v) { this.p.append(k, 'neq.' + v); return this; }
    or(expr) { this.p.append('or', '(' + expr + ')'); return this; }
    is(k, v) { this.p.append(k, 'is.' + v); return this; }
    in(k, a) { this.p.append(k, 'in.(' + a.map((x) => '"' + String(x).replace(/"/g, '\\"') + '"').join(',') + ')'); return this; }
    order(k, o = {}) { this.ord.push(k + '.' + (o.ascending === false ? 'desc' : 'asc')); return this; }
    limit(n) { this.p.set('limit', n); return this; }
    range(a, b) { this.p.set('offset', a); this.p.set('limit', b - a + 1); return this; }
    single() { this.isOne = true; return this; }
    maybeSingle() { this.isOne = true; this.maybe = true; return this; }
    then(res, rej) { return this.run().then(res, rej); }
    async run() {
      if (this.ord.length) this.p.set('order', this.ord.join(','));
      const h = { 'Content-Type': 'application/json' };
      const pref = [...this.prefer];
      if (this.m !== 'GET') pref.push(this.ret ? 'return=representation' : 'return=minimal');
      if (pref.length) h.Prefer = pref.join(',');
      if (this.isOne) h.Accept = 'application/vnd.pgrst.object+json';
      try {
        const r = await net(url + '/rest/v1/' + this.t + '?' + this.p.toString(), { method: this.m, headers: await headers(h), body: this.body ? JSON.stringify(this.body) : undefined }, this.m === 'GET' ? 3 : 1);
        const txt = await r.text(); let d = null;
        try { d = txt ? JSON.parse(txt) : null; } catch (e) { d = null; }
        if (!r.ok) { if (this.maybe && r.status === 406) return { data: null, error: null }; return { data: null, error: errOf(d, r) }; }
        return { data: d, error: null };
      } catch (e) { offline(); return { data: null, error: { message: NET + ' [' + this.m + ' ' + this.t + ']' } }; }
    }
  }

  // ---------- الحسابات
  async function authPost(path, body) {
    try {
      const r = await fetch(url + '/auth/v1/' + path, { method: 'POST', headers: { apikey: anon, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const d = await r.json().catch(() => ({}));
      return { r, d };
    } catch (e) { offline(); return { r: null, d: null }; }
  }
  const auth = {
    async getSession() { await fresh(); return { data: { session } }; },
    onAuthStateChange(cb) {
      subs.push(cb); setTimeout(() => cb('INITIAL_SESSION', session), 0);
      return { data: { subscription: { unsubscribe() { subs = subs.filter((f) => f !== cb); } } } };
    },
    async signInWithPassword({ email, password }) {
      const { r, d } = await authPost('token?grant_type=password', { email, password });
      if (!r) return { data: { user: null, session: null }, error: { message: NET } };
      if (!r.ok) return { data: { user: null, session: null }, error: errOf(d, r) };
      session = mkSession(d); save(); emit('SIGNED_IN');
      return { data: { user: session.user, session }, error: null };
    },
    async signUp({ email, password, options = {} }) {
      const { r, d } = await authPost('signup', { email, password, data: options.data || {} });
      if (!r) return { data: { user: null, session: null }, error: { message: NET } };
      if (!r.ok) return { data: { user: null, session: null }, error: errOf(d, r) };
      if (d.access_token) { session = mkSession(d); save(); emit('SIGNED_IN'); return { data: { user: session.user, session }, error: null }; }
      return { data: { user: d.user || d, session: null }, error: null };
    },
    async resetPasswordForEmail(email, o = {}) {
      const { r, d } = await authPost('recover' + (o.redirectTo ? '?redirect_to=' + encodeURIComponent(o.redirectTo) : ''), { email });
      if (!r) return { data: null, error: { message: NET } };
      return r.ok ? { data: {}, error: null } : { data: null, error: errOf(d, r) };
    },
    async verifyOtp({ email, token, type }) {
      const { r, d } = await authPost('verify', { email, token, type });
      if (!r) return { data: { user: null, session: null }, error: { message: NET } };
      if (!r.ok || !d.access_token) return { data: { user: null, session: null }, error: errOf(d, r) };
      session = mkSession(d); save(); emit('SIGNED_IN');
      return { data: { user: session.user, session }, error: null };
    },
    async updateUser({ password }) {
      try {
        const r = await fetch(url + '/auth/v1/user', { method: 'PUT', headers: await headers({ 'Content-Type': 'application/json' }), body: JSON.stringify({ password }) });
        const d = await r.json().catch(() => ({}));
        return r.ok ? { data: { user: d }, error: null } : { data: null, error: errOf(d, r) };
      } catch (e) { offline(); return { data: null, error: { message: NET } }; }
    },
    async signOut() {
      const s = session; session = null; save(); emit('SIGNED_OUT');
      if (s) { try { await fetch(url + '/auth/v1/logout', { method: 'POST', headers: { apikey: anon, Authorization: 'Bearer ' + s.access_token } }); } catch (e) { /* تجاهل */ } }
      return { error: null };
    }
  };

  // ---------- التخزين
  const storage = {
    from(bucket) {
      return {
        async upload(path, blob, o = {}) {
          try {
            const h = await headers({ 'Content-Type': o.contentType || blob.type || 'application/octet-stream', 'cache-control': 'max-age=' + (o.cacheControl || 3600), 'x-upsert': 'false' });
            const r = await net(url + '/storage/v1/object/' + bucket + '/' + path.split('/').map(encodeURIComponent).join('/'), { method: 'POST', headers: h, body: blob }, 2);
            const d = await r.json().catch(() => ({}));
            return r.ok ? { data: d, error: null } : { data: null, error: errOf(d, r) };
          } catch (e) { offline(); return { data: null, error: { message: NET + ' [رفع الصورة]' } }; }
        },
        getPublicUrl(path) { return { data: { publicUrl: url + '/storage/v1/object/public/' + bucket + '/' + path.split('/').map(encodeURIComponent).join('/') } }; },
        async list(prefix = '', o = {}) {
          try {
            const r = await fetch(url + '/storage/v1/object/list/' + bucket, { method: 'POST', headers: await headers({ 'Content-Type': 'application/json' }), body: JSON.stringify({ prefix, limit: o.limit || 100, offset: o.offset || 0, sortBy: { column: 'name', order: 'asc' } }) });
            const d = await r.json().catch(() => null);
            return r.ok && Array.isArray(d) ? { data: d, error: null } : { data: null, error: errOf(d, r) };
          } catch (e) { offline(); return { data: null, error: { message: NET } }; }
        },
        async createSignedUrl(path, expires = 3600) {
          try {
            const r = await fetch(url + '/storage/v1/object/sign/' + bucket + '/' + path.split('/').map(encodeURIComponent).join('/'), { method: 'POST', headers: await headers({ 'Content-Type': 'application/json' }), body: JSON.stringify({ expiresIn: expires }) });
            const d = await r.json().catch(() => ({}));
            if (!r.ok || !d.signedURL) return { data: null, error: errOf(d, r) };
            return { data: { signedUrl: url + '/storage/v1' + d.signedURL }, error: null };
          } catch (e) { offline(); return { data: null, error: { message: NET } }; }
        },
        async copyTo(srcPath, destBucket, destPath) {
          try {
            const r = await fetch(url + '/storage/v1/object/copy', { method: 'POST', headers: await headers({ 'Content-Type': 'application/json' }), body: JSON.stringify({ bucketId: bucket, sourceKey: srcPath, destinationBucket: destBucket, destinationKey: destPath }) });
            const d = await r.json().catch(() => ({}));
            return r.ok ? { data: d, error: null } : { data: null, error: errOf(d, r) };
          } catch (e) { offline(); return { data: null, error: { message: NET } }; }
        },
        async remove(paths) {
          try {
            const r = await fetch(url + '/storage/v1/object/' + bucket, { method: 'DELETE', headers: await headers({ 'Content-Type': 'application/json' }), body: JSON.stringify({ prefixes: paths }) });
            const d = await r.json().catch(() => ({}));
            return r.ok ? { data: d, error: null } : { data: null, error: errOf(d, r) };
          } catch (e) { offline(); return { data: null, error: { message: NET } }; }
        }
      };
    }
  };

  // رابط استرجاع كلمة المرور: بيرجع للموقع ومعاه التوكن في الـ hash
  try {
    const h = new URLSearchParams((location.hash || '').replace(/^#/, ''));
    if (h.get('access_token') && h.get('type') === 'recovery') {
      history.replaceState(null, '', location.pathname + location.search);
      window.__recovery = true;
      (async () => {
        try {
          const tok = h.get('access_token');
          const r = await fetch(url + '/auth/v1/user', { headers: { apikey: anon, Authorization: 'Bearer ' + tok } });
          const u = await r.json();
          if (!r.ok) throw new Error('bad');
          session = mkSession({ access_token: tok, refresh_token: h.get('refresh_token'), expires_in: parseInt(h.get('expires_in') || '3600', 10), user: u });
          save(); emit('SIGNED_IN'); window.dispatchEvent(new Event('sb-recovery'));
        } catch (e) { window.__recovery = false; window.dispatchEvent(new Event('sb-recovery-failed')); }
      })();
    } else if (h.get('error_code') || h.get('error_description')) {
      history.replaceState(null, '', location.pathname + location.search); window.__recoveryError = true;
    }
  } catch (e) { /* تجاهل */ }
  async function rpc(name, args = {}) {
    try {
      const r = await net(url + '/rest/v1/rpc/' + name, { method: 'POST', headers: await headers({ 'Content-Type': 'application/json' }), body: JSON.stringify(args) }, 2);
      const txt = await r.text(); let d = null;
      try { d = txt ? JSON.parse(txt) : null; } catch (e) { d = null; }
      return r.ok ? { data: d, error: null } : { data: null, error: errOf(d, r) };
    } catch (e) { offline(); return { data: null, error: { message: NET + ' [rpc ' + name + ']' } }; }
  }
  return { from: (t) => new Q(t), auth, storage, rpc };
}
