import { list } from './db.js?v=6';
import { $, el, icon, mountChrome, makeModal, observeReveal, fmtDate } from './ui.js?v=10';
import { safeUrl } from './defaults.js?v=1';

const CATS = [['book', 'كتب'], ['notes', 'ملخصات ومذكرات'], ['exam', 'امتحانات ونماذج'], ['other', 'أخرى']];
const CATMAP = Object.fromEntries(CATS);
(async () => {
  await mountChrome('library.html');
  const items = (await list('library_items', (q) => q.order('created_at', { ascending: false }))).filter((r) => r.title);
  const grades = [...new Set(items.map((r) => r.grade).filter(Boolean))], subjects = [...new Set(items.map((r) => r.subject).filter(Boolean))];
  let cat = '', grade = '', subject = '', q = '';
  const norm = (x) => (x || '').toString().toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');
  const box = $('#lib'), NEW = 14 * 864e5;
  let M = null;
  const preview = (r, url) => {
    if (!M) { M = makeModal(''); M.s.classList.add('pdfsheet'); M.m.addEventListener('closed', () => { const f = M.s.querySelector('iframe'); if (f) f.remove(); }); }
    M.h.textContent = r.title; M.s.querySelectorAll('iframe,.pdfnote').forEach((x) => x.remove());
    const fr = el('iframe'); fr.src = url; fr.title = r.title; M.s.append(fr, el('p', 'pdfnote hint', 'لو الملف مش بيظهر، استخدم زر التحميل.')); M.open();
  };
  const draw = () => {
    box.textContent = '';
    const rows = items.filter((r) => (!cat || r.category === cat) && (!grade || r.grade === grade) && (!subject || r.subject === subject) &&
      (!q || norm([r.title, r.description, r.subject, r.grade].join(' ')).includes(norm(q))));
    if (!rows.length) box.append(el('div', 'empty glass', items.length ? 'لا توجد ملفات مطابقة' : 'سيتم إضافة الكتب والملفات قريباً'));
    rows.forEach((r) => {
      const c = el('article', 'lib-card glass reveal'), url = safeUrl(r.file_url);
      const top = el('div', 'lib-top');
      if (r.cover_url) { const i = el('img'); i.src = r.cover_url; i.alt = r.title; i.loading = 'lazy'; top.append(i); } else top.append((() => { const d = el('div', 'lib-ic'); d.append(icon(r.category === 'exam' ? 'doc' : 'book')); return d; })());
      const t = el('div'); const h = el('h3', '', r.title);
      if (Date.now() - new Date(r.created_at).getTime() < NEW) h.append(el('span', 'new', 'جديد'));
      t.append(h); const m = el('div', 'chips-row'); [CATMAP[r.category], r.grade, r.subject].filter(Boolean).forEach((x) => m.append(el('span', 'chip', x))); t.append(m); top.append(t); c.append(top);
      if (r.description) c.append(el('p', 'lib-desc', r.description));
      const act = el('div', 'lib-act');
      if (url) {
        const pv = el('button', 'btn clay sm', 'معاينة'); pv.onclick = () => preview(r, url);
        const dl = el('a', 'btn glass-btn sm', 'تحميل'); dl.href = url; dl.target = '_blank'; dl.rel = 'noopener'; dl.setAttribute('download', '');
        act.append(pv, dl);
      } else act.append(el('small', '', 'الملف غير متاح حالياً'));
      c.append(act, el('small', 'lib-date', 'أضيف في ' + fmtDate(r.created_at))); box.append(c);
    });
    observeReveal(box);
  };
  const cats = $('#lcats');
  [['', 'الكل'], ...CATS].forEach(([v, t]) => { const b = el('button', v === cat ? 'on' : '', t); b.type = 'button'; b.dataset.v = v; b.onclick = () => { cat = v; [...cats.children].forEach((x) => x.classList.toggle('on', x.dataset.v === v)); draw(); }; cats.append(b); });
  const sel = (id, label, vals, set) => { if (vals.length < 1) return; const s = $(id); s.hidden = false; [['', label], ...vals.map((v) => [v, v])].forEach(([v, t]) => { const o = el('option', '', t); o.value = v; s.append(o); }); s.onchange = () => { set(s.value); draw(); }; };
  sel('#lGrade', 'كل الصفوف', grades, (v) => (grade = v)); sel('#lSubject', 'كل المواد', subjects, (v) => (subject = v));
  let tm; $('#lq').oninput = (e) => { clearTimeout(tm); tm = setTimeout(() => { q = e.target.value.trim(); draw(); }, 200); };
  draw();
})();
