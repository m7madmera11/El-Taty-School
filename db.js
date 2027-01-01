import { createClient } from './sbclient.js?v=2';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js?v=1';
import { normalizeSettings } from './defaults.js?v=1';

export const configured = !!SUPABASE_URL && !/PASTE/.test(SUPABASE_URL) && !/PASTE/.test(SUPABASE_ANON_KEY);
export const sb = configured ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

// ---------- قراءة وكتابة
export async function list(table, f = (q) => q) {
  if (!sb) return [];
  const { data, error } = await f(sb.from(table).select('*'));
  if (error) { // فشل حقيقي ≠ "مفيش بيانات": نبلّغ الواجهة عشان تعرض رسالة وزر إعادة المحاولة
    try { window.dispatchEvent(new CustomEvent('db-error', { detail: { table, message: error.message || '' } })); } catch {}
    return [];
  }
  return data || [];
}
export async function insert(table, row) {
  const { data, error } = await sb.from(table).insert(row).select().single();
  if (error) throw error;
  return data;
}
export async function update(table, id, patch) {
  const { data, error } = await sb.from(table).update(patch).eq('id', id).select('id');
  if (error) throw error;
  if (!data || !data.length) throw new Error('ما اتحفظش: مفيش صلاحية أو السجل مش موجود');
}
export async function remove(table, id) {
  const { data, error } = await sb.from(table).delete().eq('id', id).select('id');
  if (error) throw error;
  if (!data || !data.length) throw new Error('ما اتحذفش: مفيش صلاحية أو السجل مش موجود');
}
export async function getSettings() {
  const rows = await list('settings', (q) => q.eq('id', 1));
  return normalizeSettings(rows[0] && rows[0].data);
}
export async function saveSettings(data) {
  const { error } = await sb.from('settings').upsert({ id: 1, data: normalizeSettings(data) }, { onConflict: 'id' });
  if (error) throw error;
}
// بيجيب بيانات أصحاب المنشورات والتعليقات (الاسم والصورة) في طلب واحد
export async function profilesMap(ids) {
  const u = [...new Set(ids.filter(Boolean))];
  if (!u.length || !sb) return {};
  const rows = await list('profiles', (q) => q.in('id', u));
  return Object.fromEntries(rows.map((p) => [p.id, p]));
}

// ---------- الحسابات
export async function currentUser() {
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  return (data.session && data.session.user) || null;
}
export let lastProfileError = '';
export async function myProfile() {
  const u = await currentUser();
  if (!u) return null;
  lastProfileError = '';
  const { data, error } = await sb.from('profiles').select('*').eq('id', u.id);
  if (error) lastProfileError = error.message;
  else if (!data || !data.length) lastProfileError = 'لا يوجد صف لهذا الحساب في جدول profiles';
  return (data && data[0]) || { id: u.id, name: '', role: 'user', avatar_url: null, banned: false, _email: u.email };
}
// ملاحظة: ما بنعملش طلبات Supabase جوه الـ callback نفسه عشان ما يحصلش تعليق
export function onAuth(cb) {
  if (!sb) return;
  sb.auth.onAuthStateChange((_e, session) => setTimeout(() => cb((session && session.user) || null), 0));
}
export const signIn = (email, password) => sb.auth.signInWithPassword({ email, password });
export const signUp = (email, password, name) => sb.auth.signUp({ email, password, options: { data: { name } } });
export const signOut = () => sb.auth.signOut();
export const resetRequest = (email) => sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname.replace(/[^/]*$/, '') + 'index.html' });
export const verifyReset = (email, token) => sb.auth.verifyOtp({ email, token, type: 'recovery' });
export const setPassword = (password) => sb.auth.updateUser({ password });
export async function updateMyProfile(patch) {
  const u = await currentUser();
  if (!u) throw new Error('غير مسجل');
  await update('profiles', u.id, patch);
}

// ---------- الملفات
export async function shrink(file, max = 1600, q = 0.82) {
  const draw = (src, w, h) => new Promise((res, rej) => {
    const k = Math.min(1, max / Math.max(w, h));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
    c.toBlob((bl) => (bl ? res(bl) : rej(new Error('تعذّر معالجة الصورة'))), 'image/jpeg', q);
  });
  if (window.createImageBitmap) {
    try { const bm = await createImageBitmap(file); const r = await draw(bm, bm.width, bm.height); bm.close && bm.close(); return r; } catch (e) { /* نجرب الطريقة التانية */ }
  }
  return new Promise((res, rej) => {
    const img = new Image(), u = URL.createObjectURL(file);
    img.onload = () => { draw(img, img.width, img.height).then(res, rej); URL.revokeObjectURL(u); };
    img.onerror = () => { URL.revokeObjectURL(u); rej(new Error('الملف مش صورة صالحة')); };
    img.src = u;
  });
}
const LIMITS = { video: 50 * 1024 * 1024, pdf: 20 * 1024 * 1024 };
export async function uploadFile(file, folder, opts = {}) {
  if (!sb) throw new Error('Supabase مش مربوط');
  let blob = file, type = file.type || (/\.(jpe?g|png|webp|gif)$/i.test(file.name) ? 'image/' + file.name.split('.').pop().toLowerCase().replace('jpg', 'jpeg') : ''), ext;
  if (/^image\//.test(type) && type !== 'image/gif') {
    try { blob = await shrink(file, opts.max || 1600, opts.q || 0.82); type = 'image/jpeg'; ext = 'jpg'; }
    catch (e) {
      if (file.size > 6 * 1024 * 1024) throw new Error('تعذّر تصغير الصورة وحجمها كبير (أكثر من 6 ميجا)');
      ext = (/\/(png|webp|jpe?g)$/.exec(type) || [, 'jpg'])[1].replace('jpeg', 'jpg'); blob = file;
    }
  } else if (/^image\//.test(type)) { ext = 'gif'; if (file.size > 6 * 1024 * 1024) throw new Error('الصورة أكبر من 6 ميجا'); }
  else if (/^video\/(mp4|webm)$/.test(type)) { ext = type.split('/')[1]; if (file.size > LIMITS.video) throw new Error('الفيديو أكبر من 50 ميجا. ارفعه على يوتيوب وحط الرابط'); }
  else if (type === 'application/pdf') { ext = 'pdf'; if (file.size > LIMITS.pdf) throw new Error('ملف PDF أكبر من 20 ميجا'); }
  else throw new Error('نوع الملف غير مدعوم (صور أو mp4 أو PDF)');
  const path = `${folder}/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await sb.storage.from('media').upload(path, blob, { contentType: type, cacheControl: '31536000' });
  if (error) throw error;
  return { path, url: sb.storage.from('media').getPublicUrl(path).data.publicUrl };
}
const pathOf = (url) => { const i = (url || '').indexOf('/media/'); return i < 0 ? null : decodeURIComponent(url.slice(i + 7).split('?')[0]); };
export async function removeFile(url) {
  const p = pathOf(url);
  if (p && sb) await sb.storage.from('media').remove([p]).catch(() => {});
}

export function youtubeId(u) {
  const m = /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/.exec(u || '');
  return m ? m[1] : '';
}
