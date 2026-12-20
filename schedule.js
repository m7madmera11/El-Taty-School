import { list } from './db.js?v=1';
import { $, el, mountChrome, openLightbox, fmtDate, observeReveal } from './ui.js?v=1';

const KINDS = { event: 'فعالية', exam: 'امتحان', holiday: 'إجازة', activity: 'نشاط' };
let schedules = [], events = [], tab = 'class', grade = '';

(async () => {
  await mountChrome('schedule.html');
  [schedules, events] = await Promise.all([
    list('schedules', (q) => q.order('sort')),
    list('events', (q) => q.order('date'))
  ]);
  const h = (location.hash || '').slice(1);
  if (['class', 'exam', 'calendar'].includes(h)) tab = h;
  document.querySelectorAll('#seg button').forEach((b) => (b.onclick = () => { tab = b.dataset.t; grade = ''; history.replaceState(null, '', '#' + tab); render(); }));
  render();
})();

function render() {
  document.querySelectorAll('#seg button').forEach((b) => b.classList.toggle('on', b.dataset.t === tab));
  const view = $('#view'), chips = $('#chips');
  view.textContent = ''; chips.textContent = ''; chips.hidden = true;
  if (tab === 'calendar') return renderCalendar(view);

  const rows = schedules.filter((r) => r.kind === tab);
  const grades = [...new Set(rows.map((r) => r.grade).filter(Boolean))];
  if (grades.length > 1) {
    chips.hidden = false;
    [['', 'الكل'], ...grades.map((g) => [g, g])].forEach(([v, t]) => { const b = el('button', v === grade ? 'on' : '', t); b.onclick = () => { grade = v; render(); }; chips.append(b); });
  }
  const shown = rows.filter((r) => !grade || r.grade === grade);
  if (!shown.length) { view.append(el('div', 'empty glass', tab === 'exam' ? 'لم يتم نشر جداول الامتحانات بعد' : 'لم يتم نشر جداول الحصص بعد')); return; }
  const box = el('div', 'sch-list');
  shown.forEach((r) => {
    const c = el('article', 'sch-card glass reveal');
    c.append(el('h3', '', r.title || (tab === 'exam' ? 'جدول امتحانات' : 'جدول حصص')));
    if (r.grade) c.append(el('span', 'grade', r.grade));
    if (r.image_url) { const b = el('button', 'sch-img'), i = el('img'); i.src = r.image_url; i.alt = r.title || ''; i.loading = 'lazy'; b.append(i); b.onclick = () => openLightbox([{ url: r.image_url, caption: r.title }]); c.append(b); }
    if (r.notes) c.append(el('div', 'notes', r.notes));
    if (/^https?:\/\//i.test(r.file_url || '')) { const a = el('a', 'btn glass-btn sm', 'تحميل الجدول (PDF)'); a.href = r.file_url; a.target = '_blank'; a.rel = 'noopener'; c.append(a); }
    box.append(c);
  });
  view.append(box); observeReveal();
}

function renderCalendar(view) {
  const today = new Date().toISOString().slice(0, 10);
  const rows = events.filter((e) => e.title);
  if (!rows.length) { view.append(el('div', 'empty glass', 'لا توجد أحداث في التقويم بعد')); return; }
  const upcoming = rows.filter((e) => e.date >= today), past = rows.filter((e) => e.date < today).reverse();
  const item = (e, isPast) => {
    const d = new Date(e.date + 'T00:00:00');
    const c = el('div', 'cal-item glass' + (isPast ? ' past' : ''));
    const dt = el('div', 'cal-date'); dt.append(el('b', '', d.toLocaleDateString('ar-EG', { day: 'numeric' })), el('small', '', d.toLocaleDateString('ar-EG', { month: 'short' })));
    const b = el('div'), h = el('h3', '', e.title); h.append(el('span', 'kind ' + (e.kind || 'event'), KINDS[e.kind] || 'فعالية')); b.append(h, el('small', '', fmtDate(e.date)));
    if (e.description) b.append(el('p', '', e.description));
    c.append(dt, b); return c;
  };
  if (!upcoming.length) view.append(el('div', 'empty glass', 'لا توجد أحداث قادمة'));
  let lastM = '';
  upcoming.forEach((e) => {
    const m = new Date(e.date + 'T00:00:00').toLocaleDateString('ar-EG', { month: 'long', year: 'numeric' });
    if (m !== lastM) { view.append(el('h2', 'cal-month', m)); lastM = m; }
    view.append(item(e, false));
  });
  if (past.length) {
    const d = el('details', 'cal-past'); d.append(el('summary', '', 'أحداث سابقة (' + past.length + ')'));
    past.forEach((e) => d.append(item(e, true))); view.append(d);
  }
}
