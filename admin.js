import { adminEmail } from './firebase-config.js';
import { configured, loadSite, saveSite, addPhoto, deletePhoto, setCaption, addLibPhoto, deleteLibPhoto, login, logout, onUser } from './firebase.js';

const $ = (id) => document.getElementById(id);
let D = null;      // بيانات الموقع
let G = [];
let P = [];        // صور المكتبة [{id, groupId, data}]        // صور المعرض [{id, data, caption}]

if (!configured) $('cfgWarn').hidden = false;

const ERR = {
  'auth/invalid-credential': 'كلمة المرور غلط',
  'auth/invalid-email': 'الإيميل مكتوب غلط',
  'auth/too-many-requests': 'محاولات كتير، جرّب بعد شوية',
  'auth/network-request-failed': 'مفيش اتصال بالإنترنت',
  'permission-denied': 'مش مسموحلك تحفظ. اتأكد إنك داخل بإيميل الأدمن وإن قواعد Firestore متظبطة'
};
const errMsg = (e) => ERR[e.code] || ERR[(e.code || '').replace('firestore/', '')] || e.message || 'حصل خطأ';

$('loginBtn').onclick = async () => {
  $('loginErr').textContent = '';
  if (!configured) { $('loginErr').textContent = 'Firebase لسه مش مربوط'; return; }
  try { await login(adminEmail, $('pw').value); }
  catch (e) { $('loginErr').textContent = errMsg(e); }
};
$('pw').onkeydown = (e) => { if (e.key === 'Enter') $('loginBtn').click(); };
$('logout').onclick = async (e) => { e.preventDefault(); await logout(); };

onUser(async (user) => {
  $('login').classList.toggle('hidden', !!user);
  $('app').classList.toggle('hidden', !user);
  if (user) await start();
});

const bind = { st_students: ['stats', 'students'], st_success: ['stats', 'success'], st_subjects: ['stats', 'subjects'], st_teachers: ['stats', 'teachers'],
  c_phone: ['contact', 'phone'], c_address: ['contact', 'address'], c_facebook: ['contact', 'facebook'], c_mapLink: ['contact', 'mapLink'], c_mapEmbed: ['contact', 'mapEmbed'],
  c_waParents: ['contact', 'waParents'], c_waBoys: ['contact', 'waBoys'], c_waGirls: ['contact', 'waGirls'],
  s_name: ['school', 'name'], s_founded: ['school', 'founded'], s_district: ['school', 'district'], s_slogan: ['school', 'slogan'], s_about1: ['school', 'about1'], s_about2: ['school', 'about2'] };

async function start() {
  flash('جاري التحميل...');
  const r = await loadSite({ withLibrary: true });
  D = r.data; G = r.gallery; P = r.libPhotos; flash('');
  for (const [id, [a, b]] of Object.entries(bind)) $(id).value = D[a][b] || '';
  $('portalUrl').value = D.portalUrl || '';
  $('designers').value = D.designers.join('، ');
  $('libText').value = D.library.text || '';
  drawFormer(); drawTalents(); drawLibrary();
  drawMgmt(); drawTeachers(); drawNews(); drawGallery(); drawSubjects(); drawAbout();
}

const mk = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const inp = (val, ph, on, extra = {}) => mk('input', { value: val || '', placeholder: ph, oninput: (e) => on(e.target.value), ...extra });

function subjSelect(t) {
  const sel = mk('select', { onchange: (e) => (t.subject = e.target.value) });
  const names = D.subjects.filter(Boolean);
  if (t.subject && !names.includes(t.subject)) names.push(t.subject);
  sel.append(mk('option', { value: '', textContent: '— اختر المادة —' }));
  names.forEach((n) => sel.append(mk('option', { value: n, textContent: n, selected: n === t.subject })));
  return sel;
}

function drawMgmt() {
  const box = $('mgmt'); box.textContent = '';
  D.management.forEach((m, i) => {
    box.append(mk('div', { className: 'row three' }, inp(m.name, 'الاسم (مثال: أ. محمد أحمد)', (v) => (m.name = v)),
      inp(m.role, 'المنصب (مدير المدرسة)', (v) => (m.role = v)),
      inp(m.phone, 'رقم التليفون', (v) => (m.phone = v), { inputMode: 'tel', style: 'direction:ltr;text-align:left' }),
      mk('button', { className: 'x', textContent: 'حذف', onclick: () => { D.management.splice(i, 1); drawMgmt(); } })));
  });
}
$('addMgmt').onclick = () => { D.management.push({ name: '', role: '', phone: '' }); drawMgmt(); };

function drawTeachers() {
  const box = $('teachers'); box.textContent = '';
  D.teachers.forEach((t, i) => {
    box.append(mk('div', { className: 'row' }, inp(t.name, 'اسم المعلم (مثال: أ. أحمد محمد)', (v) => (t.name = v)), subjSelect(t),
      mk('button', { className: 'x', textContent: 'حذف', onclick: () => { D.teachers.splice(i, 1); drawTeachers(); } })));
  });
}
$('addTeacher').onclick = () => { D.teachers.push({ name: '', subject: '' }); drawTeachers(); };

function drawSubjects() {
  if (D.teachers) drawTeachers();
  const box = $('subjects'); box.textContent = '';
  D.subjects.forEach((s, i) => box.append(mk('div', { className: 'row one' }, inp(s, 'اسم المادة', (v) => (D.subjects[i] = v)),
    mk('button', { className: 'x', textContent: 'حذف', onclick: () => { D.subjects.splice(i, 1); drawSubjects(); } }))));
}
$('addSubject').onclick = () => { D.subjects.push(''); drawSubjects(); };

function drawNews() {
  const box = $('news'); box.textContent = '';
  D.news.forEach((n, i) => {
    box.append(mk('div', { className: 'item' },
      mk('div', { className: 'head' }, inp(n.date, '', (v) => (n.date = v), { type: 'date', style: 'width:auto' }),
        mk('button', { className: 'x', textContent: 'حذف الخبر', onclick: () => { D.news.splice(i, 1); drawNews(); } })),
      inp(n.title, 'عنوان الخبر', (v) => (n.title = v)),
      mk('textarea', { value: n.body || '', placeholder: 'نص الخبر', style: 'margin-top:8px;min-height:80px', oninput: (e) => (n.body = e.target.value) })));
  });
}
$('addNews').onclick = () => { D.news.unshift({ date: new Date().toISOString().slice(0, 10), title: '', body: '' }); drawNews(); };

// تصغير الصورة قبل الحفظ (Firestore بيقبل مستند لحد 1 ميجا، فبنصغّر كويس)
function shrink(file, max, q) {
  return new Promise((res, rej) => {
    const img = new Image(), u = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(u);
      const out = c.toDataURL('image/jpeg', q);
      out.length > 900000 ? rej(new Error('الصورة تقيلة، جرّب صورة تانية')) : res(out);
    };
    img.onerror = () => rej(new Error('الملف مش صورة صالحة'));
    img.src = u;
  });
}

function drawGallery() {
  const box = $('gallery'); box.textContent = '';
  G.forEach((g, i) => box.append(mk('div', { className: 'thumb' }, mk('img', { src: g.data }),
    mk('button', { className: 'x', textContent: '✕', onclick: async () => {
      if (!confirm('تحذف الصورة دي؟')) return;
      try { await deletePhoto(g.id); G.splice(i, 1); drawGallery(); } catch (e) { flash(errMsg(e), 'err'); }
    } }),
    inp(g.caption, 'تعليق (اختياري)', (v) => (g.caption = v)))));
}
$('galFile').onchange = async (e) => {
  const files = [...e.target.files]; e.target.value = '';
  try {
    for (let i = 0; i < files.length; i++) {
      flash(`جاري رفع الصورة ${i + 1} من ${files.length}...`);
      const data = await shrink(files[i], 1100, 0.72);
      G.push({ id: await addPhoto(data), data, caption: '' });
      drawGallery();
    }
    flash('تم رفع الصور ✓', 'ok');
  } catch (er) { flash(errMsg(er), 'err'); }
};

function drawAbout() {
  const p = $('aboutPrev'); p.textContent = '';
  if (D.aboutImage) p.append(mk('img', { src: D.aboutImage, style: 'max-width:240px;border-radius:10px;display:block;margin-bottom:8px' }),
    mk('button', { className: 'x', textContent: 'حذف الصورة', onclick: () => { D.aboutImage = ''; drawAbout(); } }));
}
$('aboutFile').onchange = async (e) => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  try { D.aboutImage = await shrink(f, 1000, 0.75); drawAbout(); flash('اتضافت الصورة، اضغط حفظ التعديلات', 'ok'); } catch (er) { flash(errMsg(er), 'err'); }
};

function flash(t, cls = '') { const m = $('msg'); m.textContent = t; m.className = cls; }

$('saveBtn').onclick = async () => {
  for (const [id, [a, b]] of Object.entries(bind)) D[a][b] = $(id).value.trim();
  D.portalUrl = $('portalUrl').value.trim();
  D.library.text = $('libText').value.trim();
  D.designers = $('designers').value.split(/[,،]/).map((x) => x.trim()).filter(Boolean);
  flash('جاري الحفظ...');
  try {
    await saveSite(D);
    for (const g of G) await setCaption(g.id, g.caption);
    flash('تم الحفظ ✓', 'ok');
  } catch (e) { flash(errMsg(e), 'err'); }
};

// ---------- المديرون السابقون
function drawFormer() {
  const box = $('former'); box.textContent = '';
  D.formerManagers.forEach((m, i) => box.append(mk('div', { className: 'row' },
    inp(m.name, 'الاسم', (v) => (m.name = v)), inp(m.period, 'مدة الإدارة (مثال: 2005 - 2012)', (v) => (m.period = v)),
    mk('button', { className: 'x', textContent: 'حذف', onclick: () => { D.formerManagers.splice(i, 1); drawFormer(); } }))));
}
$('addFormer').onclick = () => { D.formerManagers.push({ name: '', period: '' }); drawFormer(); };

// ---------- المواهب
function drawTalents() {
  const box = $('talents'); box.textContent = '';
  D.talents.forEach((t, ti) => {
    const kids = mk('div');
    t.students.forEach((s, si) => kids.append(mk('div', { className: 'row' },
      inp(s.name, 'اسم الطالب', (v) => (s.name = v)), inp(s.grade, 'الصف (اختياري)', (v) => (s.grade = v)),
      mk('button', { className: 'x', textContent: 'حذف', onclick: () => { t.students.splice(si, 1); drawTalents(); } }))));
    box.append(mk('div', { className: 'item' },
      mk('div', { className: 'head' }, inp(t.name, 'اسم الموهبة', (v) => (t.name = v), { style: 'font-weight:700' }),
        mk('button', { className: 'x', textContent: 'حذف الموهبة', onclick: () => { if (confirm('تحذف الموهبة وكل أسماء موهوبيها؟')) { D.talents.splice(ti, 1); drawTalents(); } } })),
      mk('div', { className: 'sub-item' }, kids,
        mk('button', { className: 'btn light', textContent: '+ إضافة موهوب', onclick: () => { t.students.push({ name: '', grade: '' }); drawTalents(); } }))));
  });
}
$('addTalent').onclick = () => { D.talents.push({ name: '', students: [] }); drawTalents(); };

// ---------- مكتبة المدرسة
function drawLibrary() {
  const box = $('libGroups'); box.textContent = '';
  D.library.groups.forEach((g, gi) => {
    const thumbs = mk('div', { className: 'thumbs' });
    P.filter((p) => p.groupId === g.id).forEach((p) => thumbs.append(mk('div', { className: 'thumb' }, mk('img', { src: p.data }),
      mk('button', { className: 'x', textContent: '✕', onclick: async () => {
        if (!confirm('تحذف الصورة دي؟')) return;
        try { await deleteLibPhoto(p.id); P = P.filter((x) => x.id !== p.id); drawLibrary(); } catch (e) { flash(errMsg(e), 'err'); }
      } }))));
    const file = mk('input', { type: 'file', accept: 'image/*', multiple: true, onchange: async (e) => {
      const files = [...e.target.files]; e.target.value = '';
      try {
        for (let i = 0; i < files.length; i++) {
          flash(`جاري رفع الصورة ${i + 1} من ${files.length}...`);
          const data = await shrink(files[i], 1100, 0.72);
          P.push({ id: await addLibPhoto(g.id, data), groupId: g.id, data });
          drawLibrary();
        }
        flash('تم رفع الصور ✓ (اضغط حفظ لو غيّرت العنوان)', 'ok');
      } catch (er) { flash(errMsg(er), 'err'); }
    } });
    box.append(mk('div', { className: 'item' },
      mk('div', { className: 'head' }, inp(g.title, 'عنوان المجموعة (مثال: معرض الكتاب)', (v) => (g.title = v), { style: 'font-weight:700' }),
        mk('button', { className: 'x', textContent: 'حذف المجموعة', onclick: async () => {
          if (!confirm('تحذف المجموعة وكل صورها؟')) return;
          try {
            for (const p of P.filter((x) => x.groupId === g.id)) await deleteLibPhoto(p.id);
            P = P.filter((x) => x.groupId !== g.id); D.library.groups.splice(gi, 1); drawLibrary();
            flash('اتحذفت، اضغط حفظ التعديلات', 'ok');
          } catch (er) { flash(errMsg(er), 'err'); }
        } })),
      file, thumbs));
  });
}
$('addLibGroup').onclick = () => { D.library.groups.push({ id: 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), title: '' }); drawLibrary(); };
