import { loadSite } from './firebase.js';
import { normalize } from './data.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const COLORS = ['#cf5f3b', '#1d6f6f', '#b8862b', '#6b4f8f', '#3f7d4e', '#2f5d9e', '#a84560', '#7a6a3a'];
const ICONS = ['ع', 'E', 'F', '⚗', 'ت', '∑', '‹›', 'ف'];

function render(d) {
  const s = d.school;
  document.title = s.name;
  $('brandName').textContent = s.name.replace(/ الثانوية$/, '');
  $('district').textContent = s.district;
  $('district').hidden = !s.district;
  // الاسم في الهيرو: الجزء الأول أبيض والاسم الشخصي بلون مختلف
  const h = $('heroTitle'); h.textContent = '';
  const m = /^(مدرسة\s+الشهيد)\s+(.+?)\s+(الثانوية|الإعدادية|الابتدائية)$/.exec(s.name);
  if (m) { h.append(m[1], el('br'), Object.assign(el('em'), { textContent: m[2] }), el('br'), m[3]); }
  else h.textContent = s.name;
  $('slogan').textContent = s.slogan;
  $('about1').textContent = s.about1;
  $('about2').textContent = s.about2;
  if (d.aboutImage) { $('aboutPhoto').hidden = false; $('aboutPhoto').firstElementChild.src = d.aboutImage; }

  const st = $('stats'); st.textContent = '';
  [['students', 'طالب وطالبة', ''], ['success', 'نسبة النجاح', '%'], ['subjects', 'مواد دراسية', ''], ['teachers', 'معلم وإداري', '']].forEach(([k, label, suf]) => {
    const v = d.stats[k]; if (!v) return;
    const c = el('div', 'stat'); c.append(el('b', '', v + suf), el('span', '', label)); st.append(c);
  });

  const tl = $('teacherList'); tl.textContent = '';
  if (!d.teachers.length) tl.append(Object.assign(el('div', 'empty', 'سيتم إضافة هيئة التدريس قريباً'), { style: 'grid-column:1/-1' }));
  d.teachers.forEach((t) => {
    const c = el('div', 'teacher'), i = el('div', 'avatar', t.name.replace(/^(أ\.|أ\/|د\.|م\.)\s*/, '').charAt(0));
    const b = el('div'); b.append(el('b', '', t.name)); if (t.subject) b.append(el('span', '', t.subject));
    c.append(i, b); tl.append(c);
  });

  const sl = $('subjectList'); sl.textContent = '';
  d.subjects.forEach((n, idx) => {
    const c = el('div', 'subject'), i = el('i', '', ICONS[idx % ICONS.length]);
    i.style.background = COLORS[idx % COLORS.length];
    c.append(i, el('span', '', n)); sl.append(c);
  });
  $('portal').hidden = !d.portalUrl;
  if (d.portalUrl) $('portalLink').href = d.portalUrl;

  const nl = $('newsList'); nl.textContent = '';
  if (!d.news.length) nl.append(Object.assign(el('div', 'empty', 'لا توجد أخبار حالياً'), { style: 'grid-column:1/-1' }));
  [...d.news].sort((a, b) => (b.date || '').localeCompare(a.date || '')).forEach((n) => {
    const c = el('article', 'news');
    if (n.date) { const t = el('time', '', new Date(n.date + 'T12:00:00').toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' })); c.append(t); }
    if (n.title) c.append(el('h3', '', n.title));
    if (n.body) c.append(el('p', '', n.body));
    nl.append(c);
  });

  const gl = $('galList'); gl.textContent = '';
  if (!d.gallery.length) { gl.style.display = 'block'; gl.append(el('div', 'empty', 'سيتم رفع صور المدرسة قريباً')); }
  else gl.style.display = '';
  d.gallery.forEach((g) => {
    const b = el('button'); const im = el('img'); im.src = g.data; im.alt = g.caption || 'صورة من المدرسة'; im.loading = 'lazy';
    b.append(im); b.onclick = () => { $('lbImg').src = g.data; $('lbCap').textContent = g.caption; $('lb').classList.add('on'); };
    gl.append(b);
  });

  const c = d.contact, cc = $('ccards'); cc.textContent = '';
  const card = (title, node) => { const x = el('div', 'ccard'); x.append(el('small', '', title), node); cc.append(x); };
  if (c.address) { const w = el('div'); w.append(el('div', '', c.address)); if (c.mapLink) { const a = el('a', '', 'عرض على الخريطة'); a.href = c.mapLink; a.target = '_blank'; a.rel = 'noopener'; w.append(a); } card('العنوان', w); }
  if (c.phone) { const a = el('a', 'num', c.phone); a.href = 'tel:' + c.phone.replace(/[^\d+]/g, ''); card('الهاتف', a); }
  if (c.facebook) { const a = el('a', '', 'زيارة صفحتنا على فيسبوك'); a.href = c.facebook; a.target = '_blank'; a.rel = 'noopener'; card('فيسبوك', a); }
  $('mapBox').hidden = !c.mapEmbed;
  if (c.mapEmbed && $('mapFrame').getAttribute('src') !== c.mapEmbed) $('mapFrame').src = c.mapEmbed;

  $('footName').textContent = s.name;
  $('year').textContent = new Date().getFullYear();
  $('designers').textContent = d.designers.length ? 'تصميم وتطوير: ' + d.designers.join(' ، ') : '';
}

loadSite().then(({ data, gallery }) => render({ ...data, gallery })).catch(() => render({ ...normalize({}), gallery: [] }));

$('burger').onclick = () => $('nav').classList.toggle('open');
$('nav').onclick = (e) => { if (e.target.tagName === 'A') $('nav').classList.remove('open'); };
$('lb').onclick = () => $('lb').classList.remove('on');
const up = $('up');
addEventListener('scroll', () => up.classList.toggle('on', scrollY > 500), { passive: true });
up.onclick = () => scrollTo({ top: 0 });
