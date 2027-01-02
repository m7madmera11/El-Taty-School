import { sb, configured, lastProfileError, currentUser, list, insert, update, remove, getSettings, saveSettings, myProfile, signIn, signOut, uploadFile, removeFile, showUrl, imagesOf, findOrphanFiles, deleteMediaPaths, publishImages, removeImageRef, isPrivateRef, youtubeId, profilesMap } from './db.js?v=6';
import { $, el, icon, toast, fmtTime } from './ui.js?v=10';

let me = null;
const panel = $('#panel');

// ================= الدخول =================
async function boot() {
  if (!configured) { $('#login').hidden = false; $('#loginErr').textContent = 'Supabase لسه مش مربوط. اتبع ملف SETUP.md.'; return; }
  me = await myProfile();
  if (!me) { $('#login').hidden = false; return; }
  if (!['admin', 'editor'].includes(me.role) || me.banned) { $('#login').hidden = true; $('#denied').hidden = false;
    const u = await currentUser(); const d = el('p', 'hint', 'الحساب: ' + ((u && u.email) || '-') + ' | الصلاحية المقروءة: ' + me.role + (me.banned ? ' | محظور' : '') + (lastProfileError ? ' | خطأ: ' + lastProfileError : ''));
    d.dir = 'ltr'; $('#denied').append(d); return; }
  $('#login').hidden = true; $('#denied').hidden = true; $('#app').hidden = false;
  $('#roleTag').textContent = me.role === 'admin' ? 'مدير' : 'محرر';
  buildTabs();
}
$('#loginForm').onsubmit = async (e) => {
  e.preventDefault(); $('#loginErr').textContent = '';
  if (!configured) return;
  const { error } = await signIn($('#em').value.trim(), $('#pw').value);
  if (error) { $('#loginErr').textContent = /Invalid login/i.test(error.message) ? 'الإيميل أو كلمة المرور غلط' : 'تعذّر الدخول: ' + error.message; return; }
  boot();
};
const out = async () => { await signOut(); location.reload(); };
$('#logout').onclick = out; $('#deniedOut').onclick = out;

// ================= أدوات عامة =================
const showErr = (e) => toast('خطأ: ' + ((e && e.message) || 'حصل خطأ'));
const lab = (t) => el('label', '', t);

// حقل واحد حسب نوعه. بيرجّع {node, get}
function makeField(f, value, onChange) {
  const wrap = el('div'); let cur = value;
  if (f.type === 'bool') {
    const l = el('label', 'chk'), c = el('input'); c.type = 'checkbox'; c.checked = !!value; l.append(c, f.label); wrap.append(l);
    return { node: wrap, get: () => c.checked };
  }
  wrap.append(lab(f.label));
  if (f.type === 'img') {
    const pv = el('div', 'pv'), img = el('img'), file = el('input'), clear = el('button', 'btn glass-btn sm', 'حذف الصورة');
    file.type = 'file'; file.accept = 'image/*'; clear.type = 'button';
    const paint = () => { img.hidden = clear.hidden = !cur; if (cur) img.src = cur; };
    file.onchange = async () => {
      if (!file.files[0]) return; toast('جاري رفع الصورة...');
      try { const r = await uploadFile(file.files[0], f.folder || 'misc', f.opts); cur = r.url; paint(); toast('تم الرفع. اضغط حفظ'); } catch (e) { showErr(e); } file.value = '';
    };
    clear.onclick = () => { cur = ''; paint(); };
    pv.append(img, file, clear); wrap.append(pv); paint();
    return { node: wrap, get: () => cur || null };
  }
  if (f.type === 'imgs') {
    let arr = Array.isArray(value) ? [...value] : [];
    const grid = el('div', 'thumbs'), file = el('input'); file.type = 'file'; file.accept = 'image/*'; file.multiple = true;
    const paint = () => {
      grid.textContent = '';
      arr.forEach((ref, k) => {
        const t = el('div', 'thumb'), i = el('img'), x = el('button', '', '✕'); x.type = 'button'; x.title = 'حذف الصورة';
        showUrl(ref).then((u) => { if (u) i.src = u; });
        x.onclick = () => { arr.splice(k, 1); paint(); };
        t.append(i, x); if (isPrivateRef(ref)) t.append(el('small', 'lock', '🔒 خاصة')); grid.append(t);
      });
      if (!arr.length) grid.append(el('div', 'hint', 'لا توجد صور'));
    };
    file.onchange = async () => {
      const files = [...file.files]; file.value = '';
      for (let n = 0; n < files.length; n++) {
        if (arr.length >= 10) { toast('أقصى عدد ١٠ صور'); break; }
        toast(`جاري رفع الصورة ${n + 1} من ${files.length}...`);
        try { const r = await uploadFile(files[n], f.folder || 'works', f.opts); arr.push(r.url); paint(); } catch (e) { showErr(e); break; }
      }
      toast('تم الرفع. اضغط حفظ');
    };
    wrap.append(grid, file, el('div', 'hint', 'حتى ١٠ صور. الأولى هي الغلاف. الصور المرسلة من الطلاب تفضل خاصة 🔒 لحد ما تنشر العمل.')); paint();
    return { node: wrap, get: () => [...arr], set: (v) => { arr = Array.isArray(v) ? [...v] : []; paint(); } };
  }
  if (f.type === 'filelink') {
    const t = el('input', 'field'); t.dir = 'ltr'; t.value = value || ''; t.placeholder = 'https://...';
    const file = el('input'); file.type = 'file'; file.accept = 'application/pdf'; file.style.marginTop = '6px';
    file.onchange = async () => { if (!file.files[0]) return; toast('جاري رفع الملف...'); try { const r = await uploadFile(file.files[0], f.folder || 'files'); t.value = r.url; toast('تم الرفع. اضغط حفظ'); } catch (e) { showErr(e); } file.value = ''; };
    wrap.append(t, el('div', 'hint', 'الصق رابط، أو ارفع ملف PDF (حتى 20 ميجا)'), file);
    return { node: wrap, get: () => t.value.trim() };
  }
  if (f.type === 'sel') {
    const s = el('select', 'field');
    (f.options || []).forEach((o) => { const op = el('option', '', o.label); op.value = o.value; s.append(op); });
    s.value = value == null ? '' : value; wrap.append(s);
    return { node: wrap, get: () => (s.value === '' && f.nullable ? null : s.value) };
  }
  const i = el(f.type === 'area' ? 'textarea' : 'input', 'field');
  if (f.type === 'num') { i.type = 'number'; i.inputMode = 'numeric'; } else if (f.type === 'date') i.type = 'date'; else if (f.type !== 'area') i.type = 'text';
  if (f.ltr) i.dir = 'ltr'; if (f.ph) i.placeholder = f.ph; if (f.max) i.maxLength = f.max;
  i.value = value == null ? '' : value; wrap.append(i);
  return { node: wrap, get: () => (f.type === 'num' ? parseInt(i.value, 10) || 0 : f.nullable && !i.value ? null : i.value.trim()) };
}

// قائمة CRUD عامة لأي جدول
async function crud(box, cfg) {
  box.textContent = '';
  const head = el('div', 'a-head'); head.append(el('h2', '', cfg.title));
  const add = el('button', 'btn clay sm', '+ إضافة'); head.append(add); box.append(head);
  if (cfg.hint) box.append(el('p', 'hint', cfg.hint));
  const listEl = el('div'); box.append(listEl);
  let rows = await list(cfg.table, (q) => { if (cfg.filter) q = q.eq(cfg.filter[0], cfg.filter[1]); return cfg.desc ? q.order(cfg.order || 'sort', { ascending: false }) : q.order(cfg.order || 'sort'); });
  const fields = typeof cfg.fields === 'function' ? await cfg.fields() : cfg.fields;
  const label = (r) => (cfg.label ? cfg.label(r) : r.name || r.title || r.question || '') || '(بدون اسم)';

  const draw = (openId) => {
    listEl.textContent = '';
    if (!rows.length) listEl.append(el('div', 'empty', 'لا يوجد عناصر بعد. اضغط "+ إضافة".'));
    rows.forEach((r) => listEl.append(card(r, r.id === openId)));
    add.hidden = !!(cfg.max && rows.length >= cfg.max);
  };
  const card = (r, open) => {
    const d = el('details', 'a-card'); d.open = open;
    const sum = el('summary', '', label(r)); d.append(sum);
    const body = el('div', 'a-body'), got = {};
    fields.forEach((f) => { const fld = makeField(f, f.init ? f.init(r) : r[f.key]); got[f.key] = fld; body.append(fld.node); });
    const acts = el('div', 'a-actions'), save = el('button', 'btn clay sm', 'حفظ'), del = el('button', 'btn danger sm', 'حذف');
    save.onclick = async () => {
      const patch = {}; fields.forEach((f) => (patch[f.key] = got[f.key].get()));
      save.disabled = true;
      let hook = null;
      try {
        if (cfg.beforeSave) hook = await cfg.beforeSave(r, patch);
        try { await update(cfg.table, r.id, patch); } catch (e) { if (hook && hook.undo) hook.undo(); throw e; }
        if (hook && hook.done) hook.done();
        fields.filter((f) => f.type === 'img').forEach((f) => { if (r[f.key] && r[f.key] !== patch[f.key]) removeFile(r[f.key]); });
        Object.assign(r, patch);
        fields.forEach((f) => { if (f.type === 'imgs' && f.key in patch && got[f.key].set) got[f.key].set(patch[f.key]); });
        sum.textContent = label(r); toast('تم الحفظ ✓');
      } catch (e) { showErr(e); } finally { save.disabled = false; }
    };
    del.onclick = async () => {
      if (!confirm('تحذف "' + label(r) + '"؟ لا يمكن التراجع.')) return;
      try {
        const cleanup = cfg.onDelete ? await cfg.onDelete(r) : null;
        await remove(cfg.table, r.id);
        if (typeof cleanup === 'function') cleanup();
        fields.filter((f) => f.type === 'img').forEach((f) => r[f.key] && removeFile(r[f.key]));
        rows = rows.filter((x) => x.id !== r.id); draw(); toast('تم الحذف');
      } catch (e) { showErr(e); }
    };
    acts.append(save, del); body.append(acts); d.append(body);
    if (cfg.extra) { const x = cfg.extra(r); if (x) body.append(x); }
    return d;
  };
  add.onclick = async () => {
    try { const row = await insert(cfg.table, { ...(cfg.defaults || {}), ...(cfg.filter ? { [cfg.filter[0]]: cfg.filter[1] } : {}), ...(cfg.sortNew ? { sort: rows.length + 1 } : {}) }); rows.push(row); draw(row.id); }
    catch (e) { showErr(e); }
  };
  draw();
}

// مدير صور داخل ألبوم
function photosManager(album) {
  const w = el('div', 'nested'); w.append(el('h4', '', 'صور الألبوم (عدد غير محدود)'));
  const grid = el('div', 'thumbs'), file = el('input'); file.type = 'file'; file.accept = 'image/*'; file.multiple = true;
  w.append(file, grid);
  let photos = [];
  const draw = () => {
    grid.textContent = '';
    photos.forEach((p) => {
      const t = el('div', 'thumb'), i = el('img'); i.src = p.url; i.loading = 'lazy'; const x = el('button', '', '✕');
      x.type = 'button'; x.onclick = async () => { if (!confirm('تحذف الصورة؟')) return; try { await remove('album_photos', p.id); removeFile(p.url); photos = photos.filter((q) => q.id !== p.id); draw(); } catch (e) { showErr(e); } };
      t.append(i, x); grid.append(t);
    });
    if (!photos.length) grid.append(el('div', 'hint', 'لا توجد صور بعد'));
  };
  list('album_photos', (q) => q.eq('album_id', album.id).order('sort')).then((r) => { photos = r; draw(); });
  file.onchange = async () => {
    const files = [...file.files]; file.value = '';
    for (let n = 0; n < files.length; n++) {
      toast(`جاري رفع الصورة ${n + 1} من ${files.length}...`);
      try { const up = await uploadFile(files[n], 'albums/' + album.id); photos.push(await insert('album_photos', { album_id: album.id, url: up.url, sort: photos.length + 1 })); draw(); }
      catch (e) { showErr(e); break; }
    }
    toast('تم رفع الصور ✓');
  };
  return w;
}
async function deleteAlbumPhotos(album) {
  const ph = await list('album_photos', (q) => q.eq('album_id', album.id));
  return () => { ph.forEach((p) => removeFile(p.url)); if (album.cover_url) removeFile(album.cover_url); };
}

// ================= الأقسام =================
const T = (key, label, extra = {}) => ({ key, label, type: 'text', ...extra });
const A = (key, label, extra = {}) => ({ key, label, type: 'area', ...extra });
const IMG = (key, label, folder, opts) => ({ key, label, type: 'img', folder, opts });
const SORT = { key: 'sort', label: 'الترتيب (رقم أصغر = أول)', type: 'num' };

// نشر عمل: الصور الخاصة بتتنقل للـ bucket العام أول ما الحالة تبقى "منشور"
async function worksBeforeSave(r, patch) {
  const before = imagesOf(r);
  let refs = Array.isArray(patch.images) ? patch.images : before;
  const removed = before.filter((x) => !refs.includes(x));
  const changed = refs.length !== before.length || refs.some((x, k) => x !== before[k]);
  const privInvolved = refs.some(isPrivateRef) || removed.some(isPrivateRef);
  let pub = null;
  if (patch.status === 'published' && refs.some(isPrivateRef)) { pub = await publishImages(refs, r.submitter_id || undefined); refs = pub.urls; }
  if (changed || pub || privInvolved || 'images' in r) patch.images = refs; else delete patch.images;
  patch.image_url = refs.find((x) => !isPrivateRef(x)) || '';
  return { done: () => { if (pub) pub.done(); removed.forEach((x) => removeImageRef(x)); }, undo: () => { if (pub) pub.undo(); } };
}
const SECTIONS = [
  { id: 'settings', title: 'الرئيسية', run: renderSettings },
  { id: 'posts', title: 'المنشورات', run: renderPosts },
  { id: 'principal', title: 'مدير المدرسة', run: (b) => crud(b, { title: 'مدير المدرسة الحالي', table: 'management', filter: ['kind', 'principal'], defaults: { kind: 'principal', role: 'مدير المدرسة' }, max: 1, hint: 'بياناته وكلمته بتظهر في قسم الإدارة.', fields: [T('name', 'الاسم'), T('role', 'المنصب'), IMG('photo_url', 'الصورة الشخصية', 'people', { max: 700, q: 0.82 }), A('bio', 'نبذة تعريفية'), A('word', 'كلمة مدير المدرسة'), T('phone', 'رقم التليفون', { ltr: true })] }) },
  { id: 'staff', title: 'الإدارة', run: (b) => crud(b, { title: 'الوكلاء وفريق الإدارة', table: 'management', filter: ['kind', 'staff'], defaults: { kind: 'staff' }, sortNew: true, fields: [T('name', 'الاسم'), T('role', 'المنصب (مثال: وكيل المدرسة)'), IMG('photo_url', 'الصورة الشخصية', 'people', { max: 700 }), A('bio', 'نبذة'), T('phone', 'رقم التليفون', { ltr: true }), SORT] }) },
  { id: 'former', title: 'المديرون السابقون', run: (b) => crud(b, { title: 'المديرون السابقون', table: 'management', filter: ['kind', 'former'], defaults: { kind: 'former' }, sortNew: true, hint: 'اكتب سنة البداية والنهاية بإيدك (مثال: من 1900 إلى 2000). بتظهر كتايم لاين في صفحة المديرين السابقين.', fields: [T('name', 'الاسم'), IMG('photo_url', 'الصورة الشخصية', 'people', { max: 700 }), T('from_year', 'من (تاريخ أو سنة البداية)', { max: 40 }), T('to_year', 'إلى (تاريخ أو سنة النهاية)', { max: 40 }), A('bio', 'نبذة (اختياري)'), SORT] }) },
  { id: 'subjects', title: 'المواد', run: (b) => crud(b, { title: 'المواد الدراسية', table: 'subjects', sortNew: true, fields: [T('name', 'اسم المادة'), SORT] }) },
  { id: 'teachers', title: 'المعلمون', run: renderTeachers },
  { id: 'honor', title: 'لوحة الشرف', run: renderHonor },
  { id: 'gallery', title: 'ألبومات المعرض', run: (b) => crud(b, albumCfg('gallery', 'ألبومات المعرض')) },
  { id: 'library', title: 'المكتبة', run: (b) => crud(b, albumCfg('library', 'ألبومات مكتبة المدرسة')) },
  { id: 'works', title: 'أعمال الطلاب', run: (b) => crud(b, { title: 'معرض أعمال الطلاب', table: 'works', order: 'created_at', desc: true, defaults: { status: 'published' }, hint: 'الأعمال اللي الطلاب بيرسلوها بتظهر هنا بعلامة 🟡 (بانتظار المراجعة). غيّر الحالة إلى "منشور" عشان تظهر للزوار، أو "مرفوض". علّم "إظهار اسم الطالب" فقط لو في موافقة على نشر الاسم.', label: (r) => ({ pending: '🟡 ', rejected: '⛔ ', published: '' }[r.status] || '') + (r.title || '(بدون عنوان)') + (r.student_name ? ' — ' + r.student_name : ''), fields: [T('title', 'عنوان العمل'), { key: 'status', label: 'الحالة', type: 'sel', options: [{ value: 'pending', label: '🟡 بانتظار المراجعة' }, { value: 'published', label: 'منشور' }, { value: 'rejected', label: 'مرفوض' }] }, { key: 'category', label: 'المجال', type: 'sel', options: [{ value: 'tech', label: 'البرمجة والتكنولوجيا' }, { value: 'art', label: 'الرسم والفنون' }, { value: 'science', label: 'الأبحاث العلمية' }, { value: 'innovation', label: 'الابتكارات' }, { value: 'literature', label: 'الأعمال الأدبية' }] }, T('student_name', 'اسم الطالب أو الفريق'), { key: 'show_name', label: 'إظهار اسم الطالب في الموقع (بعد الموافقة على النشر)', type: 'bool' }, T('grade', 'الصف'), T('school_year', 'السنة الدراسية', { ph: 'مثال: 2025/2026' }), { key: 'images', label: 'صور العمل', type: 'imgs', folder: 'works', opts: { max: 1600 }, init: (r) => imagesOf(r) }, A('description', 'وصف تفصيلي')], onDelete: async (r) => () => imagesOf(r).forEach((x) => removeImageRef(x)), beforeSave: worksBeforeSave }) },
  { id: 'certs', title: 'الشهادات الصادرة', run: renderCerts },
  { id: 'cert', title: 'منشئ الشهادات', run: (b) => { const h = el('div', 'a-head'); h.append(el('h2', '', 'منشئ الشهادات')); const c = el('div', 'glass pad'); c.append(el('p', '', 'اعمل شهادة تقدير باسم أي طالب (أو اختاره من لوحة الشرف) واطبعها أو احفظها PDF.')); const a = el('a', 'btn clay', 'فتح منشئ الشهادات'); a.href = 'certificate.html'; c.append(a); b.append(h, c); } },
  { id: 'libfiles', title: 'ملفات المكتبة', run: (b) => crud(b, { title: 'مكتبة الكتب والملفات', table: 'library_items', order: 'created_at', desc: true, hint: 'ارفع ملف PDF (حتى 20 ميجا) أو الصق رابط. اكتب الصف والمادة بنفس الشكل كل مرة عشان البحث والفلترة يشتغلوا صح.', fields: [T('title', 'عنوان الكتاب أو الملف'), { key: 'category', label: 'النوع', type: 'sel', options: [{ value: 'book', label: 'كتاب' }, { value: 'notes', label: 'ملخص / مذكرة' }, { value: 'exam', label: 'امتحان / نماذج' }, { value: 'other', label: 'أخرى' }] }, T('grade', 'الصف', { ph: 'مثال: الصف الأول الثانوي' }), T('subject', 'المادة'), A('description', 'وصف مختصر'), { key: 'file_url', label: 'ملف PDF', type: 'filelink', folder: 'library' }, IMG('cover_url', 'صورة الغلاف (اختياري)', 'library', { max: 800 })] }) },
  { id: 'news', title: 'الأخبار', run: (b) => crud(b, { title: 'أخبار وإنجازات المدرسة', table: 'news', order: 'date', fields: [T('title', 'العنوان'), A('body', 'التفاصيل'), { key: 'date', label: 'التاريخ', type: 'date' }] }) },
  { id: 'announce', title: 'إعلان عاجل', run: async (b) => { const ps = await list('posts', (q) => q.order('created_at', { ascending: false }).limit(60)); return crud(b, { title: 'الإعلان العاجل (شريط أعلى الموقع)', table: 'announcements', order: 'created_at', defaults: { active: true, popup: true }, hint: 'الإعلانات المفعّلة بتظهر في شريط أعلى كل صفحات الموقع. لو في أكتر من إعلان بيتبدلوا تلقائي. لو حطيت تاريخ انتهاء بيختفي الإعلان لوحده.', fields: [T('text', 'نص الإعلان', { max: 300 }), T('link', 'رابط عند الضغط (اختياري)', { ltr: true, ph: 'https://...' }), { key: 'ends_on', label: 'ينتهي في (اختياري)', type: 'date', nullable: true }, { key: 'post_id', label: 'ربط بمنشور (اختياري: الضغط على الإعلان يفتح المنشور)', type: 'sel', nullable: true, options: [{ value: '', label: '— بدون —' }, ...ps.map((p) => ({ value: p.id, label: p.title || 'منشور' }))] }, { key: 'popup', label: 'يظهر كنافذة "خبر عاجل" للزوار أول ما يفتحوا الموقع', type: 'bool' }, { key: 'active', label: 'مفعّل (ظاهر في الموقع)', type: 'bool' }], label: (r) => (r.active ? '🟢 ' : '⚪ ') + (r.text || '(بدون نص)') }); } },
  { id: 'schedules', title: 'الجداول', run: (b) => crud(b, { title: 'جداول الحصص والامتحانات', table: 'schedules', sortNew: true, hint: 'ارفع صورة الجدول أو ملف PDF، أو اكتب التفاصيل في الملاحظات. اكتب الصف زي ما تحب (مثال: الصف الأول الثانوي) وبيتفلتر في الموقع على حسبه.', fields: [{ key: 'kind', label: 'النوع', type: 'sel', options: [{ value: 'class', label: 'جدول حصص' }, { value: 'exam', label: 'جدول امتحانات' }] }, T('title', 'العنوان (مثال: جدول الفصل 1/1)'), T('grade', 'الصف'), A('notes', 'ملاحظات / تفاصيل'), IMG('image_url', 'صورة الجدول', 'schedules', { max: 2000, q: 0.85 }), { key: 'file_url', label: 'ملف PDF للجدول', type: 'filelink', folder: 'schedules' }, SORT], label: (r) => (r.kind === 'exam' ? '📝 ' : '🗓 ') + (r.title || '(بدون عنوان)') + (r.grade ? ' — ' + r.grade : '') }) },
  { id: 'events', title: 'التقويم', run: (b) => crud(b, { title: 'التقويم المدرسي', table: 'events', order: 'date', hint: 'إجازات وامتحانات وفعاليات. بتظهر في صفحة "الجداول والتقويم" مرتبة بالتاريخ.', fields: [T('title', 'العنوان'), { key: 'date', label: 'التاريخ', type: 'date' }, { key: 'kind', label: 'النوع', type: 'sel', options: [{ value: 'event', label: 'فعالية' }, { value: 'exam', label: 'امتحان' }, { value: 'holiday', label: 'إجازة' }, { value: 'activity', label: 'نشاط' }] }, A('description', 'تفاصيل (اختياري)')], label: (r) => (r.date || '') + ' — ' + (r.title || '(بدون عنوان)') }) },
  { id: 'faq', title: 'الأسئلة الشائعة', run: (b) => crud(b, { title: 'الأسئلة الشائعة', table: 'faq', sortNew: true, fields: [T('question', 'السؤال'), A('answer', 'الإجابة'), SORT] }) },
  { id: 'messages', title: 'الرسائل', run: renderMessages },
  { id: 'reports', title: 'البلاغات', run: renderReports },
  { id: 'users', title: 'المستخدمون', admin: true, run: renderUsers },
  { id: 'audit', title: 'سجل العمليات', admin: true, run: renderAudit },
  { id: 'backup', title: 'نسخة احتياطية', admin: true, run: renderBackup }
];

function albumCfg(kind, title) {
  return { title, table: 'albums', filter: ['kind', kind], defaults: { kind }, sortNew: true, hint: 'كل ألبوم له عنوان ووصف وصورة غلاف، وبداخله صور بعدد غير محدود.', fields: [T('title', 'عنوان الألبوم'), A('description', 'وصف'), IMG('cover_url', 'صورة الغلاف (لو سبتها فاضية بتتاخد أول صورة)', 'albums'), SORT], extra: photosManager, onDelete: deleteAlbumPhotos };
}

const GROUPS = [
  ['المحتوى', [['settings', 'home'], ['posts', 'news'], ['news', 'mega'], ['announce', 'mega'], ['gallery', 'photo'], ['library', 'shelf'], ['libfiles', 'book']]],
  ['المدرسة والناس', [['principal', 'user'], ['staff', 'user'], ['former', 'user'], ['teachers', 'cap'], ['subjects', 'book'], ['honor', 'star'], ['works', 'spark']]],
  ['الجداول والشهادات', [['schedules', 'cal'], ['events', 'cal'], ['faq', 'help'], ['cert', 'cap'], ['certs', 'doc']]],
  ['التواصل', [['messages', 'mail'], ['reports', 'pin']]],
  ['النظام', [['users', 'user'], ['audit', 'doc'], ['backup', 'grid']]]
];
function buildTabs() {
  document.querySelectorAll('.a-back').forEach((x) => x.remove());
  const grid = $('#tabs'); grid.textContent = ''; grid.className = 'adm-home';
  const allowed = SECTIONS.filter((s) => !s.admin || me.role === 'admin'), byId = Object.fromEntries(allowed.map((s) => [s.id, s]));
  const bar = el('div', 'a-back glass'); bar.hidden = true;
  const back = el('button', 'btn glass-btn sm', '→ كل الأقسام'); back.type = 'button';
  const ttl = el('b', '', ''); bar.append(back, ttl); grid.after(bar);
  ttl.tabIndex = -1;
  const home = (focus) => { tabSeq++; bar.hidden = true; grid.hidden = false; panel.textContent = ''; if (focus) { const t0 = grid.querySelector('a.tile'); if (t0) t0.focus(); } };
  const open = (s) => {
    const my = ++tabSeq; grid.hidden = true; bar.hidden = false; ttl.textContent = s.title; panel.textContent = 'جاري التحميل...'; scrollTo(0, 0); ttl.focus();
    const box = el('div');
    Promise.resolve(s.run(box)).then(() => { if (my !== tabSeq) return; panel.textContent = ''; panel.append(box); }).catch((e) => { if (my !== tabSeq) return; panel.textContent = ''; showErr(e); });
  };
  const route = (focus) => { let id = ''; try { id = decodeURIComponent((location.hash || '').slice(1)); } catch (e) { /* hash غير صالح */ } const s = byId[id]; if (s) open(s); else home(focus); };
  back.onclick = () => {
    if (location.hash && hadNav) history.back();
    else { home(true); if (location.hash) history.replaceState(null, '', location.pathname + location.search); }
  };
  GROUPS.forEach(([title, items]) => {
    const list2 = items.filter(([id]) => byId[id]); if (!list2.length) return;
    grid.append(el('h2', 'adm-group', title));
    const row = el('div', 'tiles adm-tiles');
    list2.forEach(([id, ic]) => {
      const t = el('a', 'tile glass'), i = el('i'); t.href = '#' + id; i.setAttribute('aria-hidden', 'true'); i.append(icon(ic)); t.append(i, el('span', '', byId[id].title));
      row.append(t);
    });
    grid.append(row);
  });
  if (tabsHash) removeEventListener('hashchange', tabsHash);
  hadNav = false;
  tabsHash = () => { hadNav = true; route(true); };
  addEventListener('hashchange', tabsHash); route(false);
}
let tabsHash = null, hadNav = false;

// ----- المعلمون
async function renderTeachers(box) {
  const subs = await list('subjects', (q) => q.order('sort'));
  const opts = [{ value: '', label: '— اختر المادة —' }, ...subs.map((s) => ({ value: s.id, label: s.name }))];
  return crud(box, {
    title: 'المعلمون', table: 'teachers', sortNew: true, hint: 'أول معلم في كل مادة (حسب الترتيب) بيظهر بلون مميز في الموقع.',
    fields: [T('name', 'الاسم'), { key: 'subject_id', label: 'المادة', type: 'sel', options: opts, nullable: true }, T('grades', 'الصفوف اللي بيدرّسها (مثال: الأول والثاني الثانوي)'), IMG('photo_url', 'الصورة الشخصية', 'people', { max: 700 }), A('bio', 'نبذة تعريفية'), SORT],
    label: (r) => r.name + ((subs.find((s) => s.id === r.subject_id) || {}).name ? ' — ' + subs.find((s) => s.id === r.subject_id).name : ''),
    extra: (t) => { const w = el('div', 'nested'); w.append(el('h4', '', 'الملفات والمذكرات ومصادر الشرح')); const inner = el('div'); w.append(inner);
      crud(inner, { title: 'ملفات المعلم', table: 'teacher_files', filter: ['teacher_id', t.id], sortNew: true, fields: [T('title', 'عنوان الملف'), { key: 'kind', label: 'النوع', type: 'sel', options: [{ value: 'pdf', label: 'ملف PDF / مذكرة' }, { value: 'link', label: 'رابط شرح' }] }, { key: 'url', label: 'الرابط أو الملف', type: 'filelink', folder: 'files' }, SORT] }); return w; },
    onDelete: async (t) => { const fs = await list('teacher_files', (q) => q.eq('teacher_id', t.id)); return () => fs.forEach((f) => /\/media\//.test(f.url) && removeFile(f.url)); }
  });
}

// ----- لوحة الشرف
async function renderHonor(box) {
  const wrap = el('div'); box.append(wrap);
  const talentsBox = el('div'), studentsBox = el('div'); wrap.append(talentsBox, el('hr'), studentsBox);
  await crud(talentsBox, { title: 'المواهب (التخصصات)', table: 'talents', sortNew: true, hint: 'مثال: البرمجة وعلوم الحاسب، التربية الفنية...', fields: [T('name', 'اسم الموهبة'), SORT] });
  const talents = await list('talents', (q) => q.order('sort'));
  await crud(studentsBox, {
    title: 'الطلاب الموهوبون والأوائل', table: 'honor_students', sortNew: true, defaults: { consent: false }, hint: 'علّم "من أوائل الطلاب" عشان يظهر في قسم الأوائل. الطالب ما بيظهرش في الموقع غير لما تعلّم "تمت الموافقة على النشر" (حماية لخصوصية الطلاب). اكتب السنة الدراسية بنفس الشكل لكل الطلاب عشان الأرشيف يتفلتر صح.', label: (r) => (r.consent ? '' : '🔒 ') + (r.name || '(بدون اسم)') + (r.school_year ? ' — ' + r.school_year : ''),
    fields: [T('name', 'اسم الطالب'), T('grade', 'الصف'), { key: 'talent_id', label: 'الموهبة', type: 'sel', nullable: true, options: [{ value: '', label: '— بدون —' }, ...talents.map((t) => ({ value: t.id, label: t.name }))] }, IMG('photo_url', 'صورة الطالب', 'honor', { max: 700 }), T('school_year', 'السنة الدراسية', { ph: 'مثال: 2025/2026' }), T('achievement_type', 'نوع الإنجاز أو المسابقة', { ph: 'مثال: مسابقة البرمجة على مستوى المحافظة' }), A('achievements', 'تفاصيل الإنجاز والجوائز'), IMG('certificate_url', 'صورة الشهادة أو الجائزة', 'honor', { max: 1600 }), { key: 'is_top', label: 'من أوائل الطلاب', type: 'bool' }, { key: 'consent', label: 'تمت الموافقة على نشر اسم الطالب وصورته (ضروري عشان يظهر في الموقع)', type: 'bool' }, SORT]
  });
}

// ----- إعدادات الرئيسية
async function renderSettings(box) {
  const S = await getSettings();
  box.append(Object.assign(el('div', 'a-head'), {}));
  box.firstChild.append(el('h2', '', 'إعدادات الصفحة الرئيسية'));
  const spec = [
    ['school.name', 'اسم المدرسة', 'text'], ['school.district', 'الإدارة التعليمية والمحافظة', 'text'], ['school.slogan', 'الجملة التعريفية', 'text'], ['school.founded', 'تاريخ إنشاء المدرسة', 'text'],
    ['heroImage', 'الصورة الرئيسية الكبيرة (الهيرو)', 'img', 'site'], ['school.about1', 'عن المدرسة - الفقرة الأولى', 'area'], ['school.about2', 'عن المدرسة - الفقرة الثانية', 'area'], ['aboutImage', 'صورة قسم عن المدرسة', 'img', 'site'],
    ['stats.students', 'عدد الطلاب', 'text'], ['stats.teachers', 'عدد المعلمين', 'text'], ['stats.classes', 'عدد الفصول', 'text'], ['stats.years', 'سنوات الخبرة', 'text'], ['stats.success', 'نسبة النجاح %', 'text'],
    ['libraryText', 'نص مكتبة المدرسة', 'area'], ['portalUrl', 'رابط بوابة التعليم الإلكتروني', 'text', null, true],
    ['contact.address', 'العنوان', 'text'], ['contact.phone', 'رقم التليفون', 'text', null, true], ['contact.facebook', 'رابط فيسبوك', 'text', null, true], ['contact.mapLink', 'رابط الموقع على خرائط جوجل', 'text', null, true], ['contact.mapEmbed', 'رابط الخريطة المضمّنة (iframe)', 'text', null, true],
    ['contact.waParents', 'جروب واتساب - أولياء الأمور', 'text', null, true], ['contact.waBoys', 'جروب واتساب - الطلاب (بنين)', 'text', null, true], ['contact.waGirls', 'جروب واتساب - الطالبات (بنات)', 'text', null, true]
  ];
  const get = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
  const set = (o, p, v) => { const ks = p.split('.'); const l = ks.pop(); ks.reduce((a, k) => (a[k] = a[k] || {}), o)[l] = v; };
  const form = el('div', 'glass pad'), fields = [];
  spec.forEach(([path, label, type, folder, ltr]) => { const f = makeField({ key: path, label, type: type === 'img' ? 'img' : type, folder, ltr, opts: path === 'heroImage' ? { max: 2000 } : undefined }, get(S, path)); fields.push([path, f]); form.append(f.node); });
  const des = makeField({ key: 'designers', label: 'أسماء المصممين (مفصولة بفاصلة)', type: 'text' }, S.designers.join('، ')); form.append(des.node);
  const save = el('button', 'btn clay', 'حفظ التعديلات'); save.style.marginTop = '14px'; form.append(save); box.append(form);
  save.onclick = async () => {
    const out = JSON.parse(JSON.stringify(S));
    fields.forEach(([p, f]) => set(out, p, f.get() || ''));
    out.designers = des.get().split(/[,،]/).map((x) => x.trim()).filter(Boolean);
    save.disabled = true;
    try { await saveSettings(out); [['heroImage'], ['aboutImage']].forEach(([k]) => { if (S[k] && S[k] !== out[k]) removeFile(S[k]); }); Object.assign(S, out); toast('تم الحفظ ✓'); } catch (e) { showErr(e); } finally { save.disabled = false; }
  };
}

// ----- المنشورات
async function renderPosts(box) {
  const head = el('div', 'a-head'); head.append(el('h2', '', 'المنشورات'));
  const add = el('button', 'btn clay sm', '+ منشور جديد'); head.append(add); box.append(head);
  box.append(el('p', 'hint', 'الصور والفيديوهات (حتى 50 ميجا) بتترفع مباشرة. للفيديوهات الأكبر استخدم رابط يوتيوب.'));
  const listEl = el('div'); box.append(listEl);
  let posts = await list('posts', (q) => q.order('pinned', { ascending: false }).order('created_at', { ascending: false }));
  const draw = (openId) => { listEl.textContent = ''; if (!posts.length) listEl.append(el('div', 'empty', 'لا توجد منشورات بعد')); posts.forEach((p) => listEl.append(postCard(p, p.id === openId))); };
  const postCard = (p, open) => {
    const d = el('details', 'a-card'); d.open = open; const sum = el('summary', '', (p.pinned ? '📌 ' : '') + (p.title || '(منشور جديد)')); d.append(sum);
    const body = el('div', 'a-body'), fT = makeField(T('title', 'العنوان'), p.title), fTp = makeField(T('topic', 'الموضوع (تصنيف قصير)'), p.topic), fC = makeField({ key: 'category', label: 'التصنيف', type: 'sel', options: [{ value: 'news', label: 'أخبار المدرسة' }, { value: 'announcement', label: 'إعلانات' }, { value: 'activity', label: 'أنشطة' }, { value: 'contest', label: 'مسابقات' }, { value: 'alert', label: 'تنبيهات مهمة' }] }, p.category || 'news'), fB = makeField(A('body', 'نص المنشور'), p.body), fP = makeField({ type: 'bool', label: '📌 تثبيت المنشور في الأعلى' }, p.pinned);
    body.append(fT.node, fC.node, fTp.node, fB.node, fP.node);
    // الوسائط
    const mw = el('div', 'nested'); mw.append(el('h4', '', 'الصور والفيديوهات')); const grid = el('div', 'thumbs'); let media = [];
    const drawM = () => { grid.textContent = ''; media.forEach((m) => { const t = el('div', 'thumb'); if (m.kind === 'image') { const i = el('img'); i.src = m.url; t.append(i); } else t.textContent = m.kind === 'youtube' ? '▶ يوتيوب' : '🎬 فيديو'; const x = el('button', '', '✕'); x.type = 'button'; x.onclick = async () => { try { await remove('post_media', m.id); if (m.kind !== 'youtube') removeFile(m.url); media = media.filter((q) => q.id !== m.id); drawM(); } catch (e) { showErr(e); } }; t.append(x); grid.append(t); }); if (!media.length) grid.append(el('div', 'hint', 'لا توجد وسائط')); };
    list('post_media', (q) => q.eq('post_id', p.id).order('sort')).then((r) => { media = r; drawM(); });
    const fi = el('input'); fi.type = 'file'; fi.accept = 'image/*'; fi.multiple = true;
    const fv = el('input'); fv.type = 'file'; fv.accept = 'video/mp4,video/webm';
    let busyM = false;
    const addMedia = async (files, kind) => {
      if (busyM || !files.length) return; busyM = true; let ok = 0, bad = 0, last = '';
      try {
        for (const f of files) {
          toast('جاري الرفع ' + (ok + bad + 1) + ' من ' + files.length + '...'); let up = null;
          try {
            up = await uploadFile(f, 'posts/' + p.id);
            media.push(await insert('post_media', { post_id: p.id, kind, url: up.url, sort: media.length + 1 })); ok++; drawM();
          } catch (e) { bad++; last = (e && e.message) || ''; if (up) await removeFile(up.url); /* الملف اترفع بس سجله فشل: ننضّف الملف اليتيم */ }
        }
      } finally { busyM = false; }
      if (bad) { showErr(new Error('نجح رفع ' + ok + ' وفشل ' + bad + (last ? ' — ' + last : ''))); toast('فشل رفع ' + bad + ' ملف'); } else toast('تم رفع ' + ok + ' ملف ✓');
    };
    fi.onchange = () => { const f = [...fi.files]; fi.value = ''; addMedia(f, 'image'); };
    fv.onchange = () => { const f = [...fv.files]; fv.value = ''; addMedia(f, 'video'); };
    const yt = el('input', 'field'); yt.dir = 'ltr'; yt.placeholder = 'رابط فيديو يوتيوب'; const ytb = el('button', 'btn glass-btn sm', 'إضافة الفيديو');
    ytb.type = 'button'; ytb.onclick = async () => { const u = yt.value.trim(); if (!youtubeId(u)) { toast('رابط يوتيوب غير صحيح'); return; } try { media.push(await insert('post_media', { post_id: p.id, kind: 'youtube', url: u, sort: media.length + 1 })); yt.value = ''; drawM(); } catch (e) { showErr(e); } };
    mw.append(grid, lab('إضافة صور'), fi, lab('رفع فيديو (mp4 حتى 50 ميجا)'), fv, lab('أو رابط يوتيوب'), yt, ytb); body.append(mw);
    const acts = el('div', 'a-actions'), save = el('button', 'btn clay sm', 'حفظ المنشور'), del = el('button', 'btn danger sm', 'حذف المنشور');
    save.onclick = async () => { const patch = { title: fT.get(), category: fC.get(), topic: fTp.get(), body: fB.get(), pinned: fP.get(), updated_at: new Date().toISOString() }; try { await update('posts', p.id, patch); Object.assign(p, patch); sum.textContent = (p.pinned ? '📌 ' : '') + (p.title || '(منشور جديد)'); toast('تم الحفظ ✓'); } catch (e) { showErr(e); } };
    del.onclick = async () => { if (!confirm('تحذف المنشور بكل تعليقاته وتفاعلاته؟')) return; try { const files = media.filter((m) => m.kind !== 'youtube').map((m) => m.url); await remove('posts', p.id); files.forEach((u) => removeFile(u)); posts = posts.filter((x) => x.id !== p.id); draw(); toast('تم الحذف'); } catch (e) { showErr(e); } };
    acts.append(save, del); body.append(acts); d.append(body); return d;
  };
  add.onclick = async () => { try { const row = await insert('posts', { author_id: me.id }); posts.unshift(row); draw(row.id); } catch (e) { showErr(e); } };
  draw();
}

// ----- البلاغات
async function renderReports(box) {
  const head = el('div', 'a-head'); head.append(el('h2', '', 'بلاغات التعليقات')); box.append(head);
  const reps = await list('reports', (q) => q.order('created_at', { ascending: false }));
  if (!reps.length) { box.append(el('div', 'empty', 'لا توجد بلاغات')); return; }
  const comments = await list('comments', (q) => q.in('id', [...new Set(reps.map((r) => r.comment_id))]));
  const prof = await profilesMap([...reps.map((r) => r.user_id), ...comments.map((c) => c.user_id)]);
  reps.forEach((r) => {
    const c = comments.find((x) => x.id === r.comment_id); const card = el('div', 'rep glass');
    card.append(el('b', '', 'التعليق: ' + (c ? c.body : '(محذوف)')), el('div', 'hint', 'صاحب التعليق: ' + ((c && prof[c.user_id] && prof[c.user_id].name) || '-') + ' | المبلّغ: ' + ((prof[r.user_id] && prof[r.user_id].name) || '-') + ' | ' + fmtTime(r.created_at)), el('div', '', 'السبب: ' + (r.reason || 'بدون سبب')));
    const a = el('div', 'a-actions'), dc = el('button', 'btn danger sm', 'حذف التعليق'), ig = el('button', 'btn glass-btn sm', 'تجاهل البلاغ');
    dc.onclick = async () => { if (!confirm('تحذف التعليق؟')) return; try { await remove('comments', r.comment_id); card.remove(); toast('تم حذف التعليق'); } catch (e) { showErr(e); } };
    ig.onclick = async () => { try { await remove('reports', r.id); card.remove(); } catch (e) { showErr(e); } };
    a.append(dc, ig); card.append(a); box.append(card);
  });
}

// ----- رسائل التواصل
async function renderCerts(box) {
  const head = el('div', 'a-head'); head.append(el('h2', '', 'أرشيف الشهادات الصادرة'), Object.assign(el('a', 'btn clay sm', '+ شهادة جديدة'), { href: 'certificate.html' })); box.append(head);
  let rows;
  try { rows = await list('certificates', (q) => q.order('created_at', { ascending: false }).limit(300)); }
  catch (e) { box.append(el('div', 'empty', 'تعذّر تحميل الأرشيف. اتأكد إنك شغّلت update-7.sql. (' + ((e && e.message) || '') + ')')); return; }
  if (!rows.length) { box.append(el('div', 'empty', 'لسه ما اتصدرتش شهادات. أي شهادة تنزّلها من منشئ الشهادات بتتحفظ هنا لوحدها.')); return; }
  const s = el('input', 'field'); s.type = 'search'; s.placeholder = 'ابحث بالاسم أو الرقم'; box.append(s);
  const wrap = el('div'); box.append(wrap);
  const WHO = { s: 'طالب', sf: 'طالبة', p: 'ولي أمر', t: 'معلم', tf: 'معلمة' };
  const draw = () => {
    wrap.textContent = ''; const q = s.value.trim().toLowerCase().replace(/[^a-z0-9\u0600-\u06ff ]/g, '');
    rows.filter((r) => !q || (r.recipient_name + ' ' + r.code).toLowerCase().includes(q)).forEach((r) => {
      const d = el('details', 'a-card'), sum = el('summary', '', r.recipient_name + ' — ' + r.kind + ' (' + (WHO[r.who] || '') + ')'); d.append(sum);
      const b = el('div', 'a-body'), vUrl = new URL('verify.html', location.href).href + '?c=' + r.code;
      b.append(el('p', '', r.reason || ''), el('div', 'hint', 'الرقم: ' + r.code.slice(0, 5) + '-' + r.code.slice(5) + ' | ' + fmtTime(r.created_at)));
      const a = el('div', 'a-actions');
      const open = el('a', 'btn glass-btn sm', 'فتح PDF'); open.href = /^https?:\/\//i.test(r.pdf_url) ? r.pdf_url : '#'; open.target = '_blank'; open.rel = 'noopener';
      const chk = el('a', 'btn glass-btn sm', 'صفحة التحقق'); chk.href = vUrl; chk.target = '_blank'; chk.rel = 'noopener';
      const cp = el('button', 'btn glass-btn sm', 'نسخ رابط التحقق'); cp.onclick = async () => { try { await navigator.clipboard.writeText(vUrl); toast('اتنسخ الرابط'); } catch (e) { prompt('انسخ الرابط:', vUrl); } };
      const dl = el('button', 'btn danger sm', 'حذف'); dl.onclick = async () => {
        if (!confirm('تحذف الشهادة؟ الـ QR الموجود على النسخ المطبوعة هيبطّل يشتغل.')) return;
        try { const { error } = await sb.from('certificates').delete().eq('code', r.code); if (error) throw error; await removeFile(r.pdf_url); await removeFile(r.preview_url); rows = rows.filter((x) => x !== r); draw(); toast('تم الحذف'); } catch (e) { showErr(e); }
      };
      a.append(open, chk, cp, dl); b.append(a); d.append(b); wrap.append(d);
    });
  };
  s.oninput = draw; draw();
}

async function renderMessages(box) {
  const head = el('div', 'a-head'); head.append(el('h2', '', 'رسائل وشكاوى واقتراحات الزوار')); box.append(head);
  const msgs = await list('contact_messages', (q) => q.order('created_at', { ascending: false }).limit(300));
  if (!msgs.length) { box.append(el('div', 'empty', 'لا توجد رسائل')); return; }
  const KIND = { message: 'رسالة', complaint: 'شكوى', suggestion: 'اقتراح' };
  msgs.forEach((m) => {
    const d = el('details', 'a-card'), sum = el('summary'); d.append(sum);
    const paint = () => (sum.textContent = (m.is_read ? '' : '🔵 ') + (KIND[m.kind] || 'رسالة') + ' — ' + m.name);
    paint();
    const body = el('div', 'a-body');
    body.append(el('p', '', m.message), el('div', 'hint', 'للتواصل: ' + (m.contact || 'لم يكتب وسيلة تواصل') + ' | ' + fmtTime(m.created_at)));
    const a = el('div', 'a-actions'), rd = el('button', 'btn glass-btn sm'), dl = el('button', 'btn danger sm', 'حذف');
    const rdText = () => (rd.textContent = m.is_read ? 'علّمها غير مقروءة' : 'علّمها مقروءة');
    rdText();
    rd.onclick = async () => { try { await update('contact_messages', m.id, { is_read: !m.is_read }); m.is_read = !m.is_read; paint(); rdText(); } catch (e) { showErr(e); } };
    dl.onclick = async () => { if (!confirm('تحذف الرسالة؟')) return; try { await remove('contact_messages', m.id); d.remove(); toast('تم الحذف'); } catch (e) { showErr(e); } };
    d.addEventListener('toggle', async () => { if (d.open && !m.is_read) { try { await update('contact_messages', m.id, { is_read: true }); m.is_read = true; paint(); rdText(); } catch (e) { /* مش مهم */ } } });
    a.append(rd, dl); body.append(a); d.append(body); box.append(d);
  });
}

// ----- سجل العمليات (للمدير بس)
const TABLE_AR = { settings: 'إعدادات الموقع', management: 'الإدارة', subjects: 'المواد', teachers: 'المعلمون', teacher_files: 'ملفات المعلمين', talents: 'المواهب', honor_students: 'لوحة الشرف', albums: 'الألبومات', works: 'أعمال الطلاب', news: 'الأخبار', events: 'التقويم', faq: 'الأسئلة الشائعة', posts: 'المنشورات', announcements: 'الإعلانات', schedules: 'الجداول', profiles: 'المستخدمون' };
const ACTION_AR = { insert: '➕ إضافة', update: '✏️ تعديل', delete: '🗑 حذف' };
async function renderAudit(box) {
  const head = el('div', 'a-head'); head.append(el('h2', '', 'سجل العمليات')); box.append(head);
  box.append(el('p', 'hint', 'آخر 200 عملية إضافة وتعديل وحذف نفّذها المديرون والمحررون (العمليات الناجحة بس). عند الحذف تقدر تستعيد البيانات النصية للعنصر. الصور والملفات المحذوفة من التخزين مش بترجع.'));
  const rows = await list('audit_log', (q) => q.order('created_at', { ascending: false }).limit(200));
  if (!rows.length) { box.append(el('div', 'empty', 'لا توجد عمليات مسجّلة بعد')); return; }
  rows.forEach((r) => {
    const d = el('details', 'a-card');
    d.append(el('summary', '', (ACTION_AR[r.action] || r.action) + ' — ' + (TABLE_AR[r.table_name] || r.table_name) + (r.summary ? ' — ' + r.summary : '')));
    const body = el('div', 'a-body');
    body.append(el('div', 'hint', 'بواسطة: ' + (r.user_name || '-') + ' | ' + fmtTime(r.created_at)));
    if (r.action === 'delete' && r.old_data) {
      const b = el('button', 'btn clay sm', 'استعادة العنصر');
      b.onclick = async () => {
        if (!confirm('تستعيد "' + (r.summary || 'العنصر') + '"؟')) return;
        try { await insert(r.table_name, r.old_data); b.disabled = true; b.textContent = 'تمت الاستعادة ✓'; toast('تمت الاستعادة'); } catch (e) { showErr(/duplicate|already exists/i.test((e && e.message) || '') ? { message: 'العنصر موجود بالفعل' } : e); }
      };
      body.append(b);
    }
    d.append(body); box.append(d);
  });
}

// ----- المستخدمون (للمدير بس)
async function renderUsers(box) {
  const head = el('div', 'a-head'); head.append(el('h2', '', 'المستخدمون والصلاحيات')); box.append(head);
  box.append(el('p', 'hint', 'مدير: كل الصلاحيات | محرر: يدير المحتوى والمنشورات ويحذف التعليقات | مستخدم: تفاعل وتعليق فقط. الحظر بيمنع الحساب من التفاعل والتعليق.'));
  const users = await list('profiles', (q) => q.order('created_at', { ascending: false }).limit(300));
  const RANK = { admin: 0, editor: 1, user: 2 };
  users.sort((a, b) => (RANK[a.role] ?? 3) - (RANK[b.role] ?? 3));
  const GROUP = { admin: 'المديرون', editor: 'المحررون', user: 'المستخدمون' };
  let lastRole = null;
  users.forEach((u) => {
    if (u.role !== lastRole) { lastRole = u.role; box.append(el('h3', 'a-sec', (GROUP[u.role] || 'أخرى') + ' (' + users.filter((x) => x.role === u.role).length + ')')); }
    const d = el('details', 'a-card'), s = el('summary', '', (u.name || '(بدون اسم)') + (u.banned ? ' 🚫' : '') + ' — ' + ({ admin: 'مدير', editor: 'محرر', user: 'مستخدم' }[u.role])); d.append(s);
    const body = el('div', 'a-body'), role = makeField({ key: 'role', label: 'الصلاحية', type: 'sel', options: [{ value: 'user', label: 'مستخدم' }, { value: 'editor', label: 'محرر' }, { value: 'admin', label: 'مدير' }] }, u.role), ban = makeField({ type: 'bool', label: 'محظور' }, u.banned);
    const save = el('button', 'btn clay sm', 'حفظ'); const self = u.id === me.id;
    if (self) { body.append(el('p', 'hint', 'ده حسابك، مش ممكن تغيّر صلاحياتك.')); } else { body.append(role.node, ban.node, save); }
    save.onclick = async () => { try { await update('profiles', u.id, { role: role.get(), banned: ban.get() }); u.role = role.get(); u.banned = ban.get(); s.textContent = (u.name || '(بدون اسم)') + (u.banned ? ' 🚫' : '') + ' — ' + ({ admin: 'مدير', editor: 'محرر', user: 'مستخدم' }[u.role]); toast('تم الحفظ ✓'); } catch (e) { showErr(e); } };
    d.append(body); box.append(d);
  });
}

// ----- نسخة احتياطية (للمدير)
const BACKUP_TABLES = ['settings', 'profiles', 'management', 'subjects', 'teachers', 'teacher_files', 'talents', 'honor_students', 'albums', 'album_photos', 'works', 'news', 'events', 'faq', 'posts', 'post_media', 'reactions', 'comments', 'comment_reactions', 'reports', 'contact_messages', 'announcements', 'schedules', 'library_items', 'work_likes', 'certificates'];
let tabSeq = 0;
const ORDER_BY = { reactions: 'post_id,user_id', comment_reactions: 'comment_id,user_id', work_likes: 'work_id,user_id', certificates: 'code' }; // جداول مفاتيحها مش id
async function readAll(t) {
  const out = []; let from = 0;
  for (;;) {
    let q = sb.from(t).select('*'); (ORDER_BY[t] || 'id').split(',').forEach((c) => { q = q.order(c); });
    const { data, error } = await q.range(from, from + 999);
    if (error) throw new Error(t + ': ' + error.message);
    out.push(...(data || [])); if (!data || data.length < 1000) break; from += 1000;
  }
  return out;
}
async function renderBackup(box) {
  const head = el('div', 'a-head'); head.append(el('h2', '', 'نسخة احتياطية')); box.append(head);
  box.append(el('p', 'hint', 'بتنزّل كل البيانات (المنشورات والتعليقات والتفاعلات والمعلمين والإدارة والأخبار والحسابات وغيرها) في ملف JSON واحد. الصور والفيديوهات نفسها بتفضل في Supabase Storage، والملف فيه روابطها. احتفظ بالملف في مكان آمن (جوجل درايف مثلًا).'));
  const card = el('div', 'glass pad'), btn = el('button', 'btn clay', 'تنزيل نسخة احتياطية الآن'), st = el('div', 'hint'); st.style.marginTop = '10px';
  card.append(btn, st); box.append(card);
  btn.onclick = async () => {
    btn.disabled = true; const data = { _meta: { app: 'el-tanty-school', created_at: new Date().toISOString(), tables: BACKUP_TABLES } }; let total = 0;
    try {
      for (const t of BACKUP_TABLES) { st.textContent = 'جاري قراءة ' + t + '...'; data[t] = await readAll(t); total += data[t].length; }
      const blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
      a.download = 'tanty-backup-' + new Date().toISOString().slice(0, 10) + '.json'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      st.textContent = 'تم تنزيل النسخة (' + total + ' سجل) ✓'; toast('تم تنزيل النسخة الاحتياطية');
    } catch (e) { st.textContent = ''; showErr(e); } finally { btn.disabled = false; }
  };
  renderCleanup(box);
}

// تنظيف الملفات اليتيمة: بيعرض الأول، وانت اللي بتأكد المسح
function renderCleanup(box) {
  const card = el('div', 'glass pad'); card.style.marginTop = '14px';
  card.append(el('h3', '', 'تنظيف الملفات الزيادة'), el('p', 'hint', 'بيدوّر على ملفات في التخزين مفيش حاجة في الموقع بتستخدمها (صور قديمة اتبدلت أو اتشالت). بيعرضها لك الأول، وما بيمسحش غير اللي تأكده. الملفات اللي اترفعت من أقل من ٢٤ ساعة بيسيبها.'));
  const btn = el('button', 'btn glass-btn', 'افحص الملفات'), st = el('div', 'hint'), listBox = el('div', 'orph'); st.style.marginTop = '10px';
  card.append(btn, st, listBox); box.append(card);
  const fmt = (b) => (b > 1048576 ? (b / 1048576).toFixed(1) + ' ميجا' : Math.max(1, Math.round(b / 1024)) + ' كيلو');
  btn.onclick = async () => {
    btn.disabled = true; listBox.textContent = ''; st.textContent = 'جاري الفحص...';
    try {
      const { total, orphans } = await findOrphanFiles(24);
      if (!orphans.length) { st.textContent = 'تمام ✓ كل الملفات (' + total + ') مستخدمة، مفيش حاجة زيادة'; return; }
      const sum = orphans.reduce((a, f) => a + (Number(f.size) || 0), 0), chosen = new Set(orphans.map((f) => f.path));
      st.textContent = 'لقيت ' + orphans.length + ' ملف زيادة (' + fmt(sum) + ') من أصل ' + total + '. شيل علامة أي ملف عايز تسيبه:';
      orphans.forEach((f) => {
        const row = el('label', 'chk'), c = el('input'); c.type = 'checkbox'; c.checked = true;
        c.onchange = () => { c.checked ? chosen.add(f.path) : chosen.delete(f.path); go.disabled = !chosen.size; go.textContent = 'مسح المحدد (' + chosen.size + ')'; };
        const a = el('a', '', f.path); a.target = '_blank'; a.rel = 'noopener noreferrer'; a.href = sb.storage.from('media').getPublicUrl(f.path).data.publicUrl; a.dir = 'ltr';
        row.append(c, a, el('small', '', ' — ' + fmt(Number(f.size) || 0))); listBox.append(row);
      });
      const go = el('button', 'btn danger', 'مسح المحدد (' + chosen.size + ')'); go.style.marginTop = '10px';
      go.onclick = async () => {
        if (!chosen.size || !confirm('هتمسح ' + chosen.size + ' ملف نهائياً. لا يمكن التراجع. متأكد؟')) return;
        go.disabled = true;
        try { await deleteMediaPaths([...chosen]); toast('تم مسح ' + chosen.size + ' ملف ✓'); listBox.textContent = ''; st.textContent = 'تم المسح. اضغط "افحص الملفات" تاني للتأكد.'; } catch (e) { showErr(e); go.disabled = false; }
      };
      listBox.append(go);
    } catch (e) { st.textContent = ''; showErr(e); } finally { btn.disabled = false; }
  };
}

boot();
