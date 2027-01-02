import { list } from './db.js?v=5';
import { $, el, icon, mountChrome, avatarEl, observeReveal, makeModal, openLightbox, toast } from './ui.js?v=10';

(async () => {
  await mountChrome('honor.html');
  const [talents, all] = await Promise.all([list('talents', (q) => q.order('sort')), list('honor_students', (q) => q.order('sort'))]);
  const students = all.filter((s) => s.name);
  const years = [...new Set(students.map((s) => s.school_year).filter(Boolean))].sort().reverse();
  const grades = [...new Set(students.map((s) => s.grade).filter(Boolean))];
  let year = years[0] || '', grade = '', q = '', current = talents[0] ? talents[0].id : 'other';
  const hasOther = students.some((s) => !s.talent_id || !talents.some((t) => t.id === s.talent_id));
  const tabs = [...talents.map((t) => ({ id: t.id, name: t.name })), ...(hasOther ? [{ id: 'other', name: 'مواهب أخرى' }] : [])];
  if (!tabs.some((t) => t.id === current) && tabs[0]) current = tabs[0].id;

  const norm = (x) => (x || '').toString().toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');
  const match = (s) => (!year || s.school_year === year) && (!grade || s.grade === grade) &&
    (!q || norm([s.name, s.grade, s.achievement_type, s.achievements, s.school_year].join(' ')).includes(norm(q)));
  const talentOf = (s) => talents.find((x) => x.id === s.talent_id);

  // ---- بطاقة الإنجاز
  let M = null;
  const openStudent = (s) => {
    if (!M) { M = makeModal(''); M.s.classList.add('student'); M.m.addEventListener('closed', () => { if (/^#s=/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search); }); }
    [...M.s.children].forEach((c) => { if (!c.classList.contains('x') && c !== M.h) c.remove(); });
    M.h.textContent = ''; if (s.is_top) M.h.append(icon('star', 'gold')); M.h.append(document.createTextNode(s.name));
    const top = el('div', 'st-top'); top.append(avatarEl(s.name, s.photo_url, 'big'));
    const chips = el('div', 'chips-row');
    const t = talentOf(s);
    [s.school_year && '🎓 ' + s.school_year, s.grade, t && t.name].filter(Boolean).forEach((x) => chips.append(el('span', 'chip', x)));
    top.append(chips); M.s.append(top);
    if (s.achievement_type) M.s.append(el('p', 'st-type', s.achievement_type));
    if (s.achievements) { const p = el('p', 'st-ach', s.achievements); M.s.append(p); }
    if (s.certificate_url) { const b = el('button', 'st-cert'), i = el('img'); i.src = s.certificate_url; i.alt = 'شهادة ' + s.name; i.loading = 'lazy'; b.append(i); b.onclick = () => openLightbox([{ url: s.certificate_url, caption: 'شهادة ' + s.name }]); M.s.append(b); }
    const sh = el('button', 'btn glass-btn sm', 'مشاركة بطاقة الإنجاز');
    sh.onclick = async () => {
      const url = location.origin + location.pathname + '#s=' + s.id;
      try { if (navigator.share) { await navigator.share({ title: s.name, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
      try { await navigator.clipboard.writeText(url); toast('تم نسخ الرابط'); } catch { prompt('انسخ الرابط:', url); }
    };
    M.s.append(sh); history.replaceState(null, '', '#s=' + s.id); M.open();
  };

  const card = (s, showTalent) => {
    const c = el('div', 'honor glass reveal'); c.tabIndex = 0; c.setAttribute('role', 'button'); c.append(avatarEl(s.name, s.photo_url, ''));
    { const b = el('b'); if (s.is_top) b.append(icon('star', 'gold')); b.append(document.createTextNode(s.name)); c.append(b); }
    if (s.grade) c.append(el('small', '', s.grade));
    if (s.school_year) c.append(el('small', '', s.school_year));
    const t = talentOf(s);
    if (showTalent && t) c.append(Object.assign(el('span', 'chip', t.name), { style: 'margin-top:6px' }));
    if (s.achievement_type) c.append(el('span', 'chip', s.achievement_type));
    if (s.achievements) c.append(el('p', 'clamp', s.achievements));
    c.onclick = () => openStudent(s); c.onkeydown = (e) => { if (e.key === 'Enter') openStudent(s); };
    return c;
  };

  const filters = $('#filters'), grid = $('#honorGrid');
  const draw = () => {
    const tops = students.filter((s) => s.is_top && match(s));
    $('#tops').hidden = !tops.length; $('#topGrid').textContent = '';
    tops.forEach((s) => $('#topGrid').append(card(s, true)));
    grid.textContent = '';
    let rows;
    if (q) { rows = students.filter(match); $('#hh').textContent = 'نتائج البحث (' + rows.length + ')'; filters.hidden = true; }
    else {
      $('#hh').textContent = 'المواهب والموهوبون'; filters.hidden = false;
      rows = students.filter((s) => match(s) && (current === 'other' ? (!s.talent_id || !talents.some((t) => t.id === s.talent_id)) : s.talent_id === current));
    }
    if (!rows.length) grid.append(el('div', 'empty glass', q ? 'لا توجد نتائج مطابقة' : 'لا توجد أسماء في هذا القسم لهذه السنة'));
    rows.forEach((s) => grid.append(card(s, !!q)));
    [...filters.children].forEach((b) => b.classList.toggle('on', b.dataset.id === current));
    observeReveal(grid); observeReveal($('#topGrid'));
  };
  tabs.forEach((t) => { const b = el('button', '', t.name); b.dataset.id = t.id; b.onclick = () => { current = t.id; draw(); }; filters.append(b); });

  const ys = $('#hYear');
  if (years.length) {
    ys.hidden = false;
    [['', 'كل السنوات (الأرشيف)'], ...years.map((y, i) => [y, y + (i === 0 ? ' (الحالية)' : '')])].forEach(([v, t]) => { const o = el('option', '', t); o.value = v; ys.append(o); });
    ys.value = year; ys.onchange = () => { year = ys.value; draw(); };
  }
  const gs = $('#hGrade');
  if (grades.length > 1) {
    gs.hidden = false;
    [['', 'كل الصفوف'], ...grades.map((g) => [g, g])].forEach(([v, t]) => { const o = el('option', '', t); o.value = v; gs.append(o); });
    gs.onchange = () => { grade = gs.value; draw(); };
  }
  let tm; $('#hq').oninput = (e) => { clearTimeout(tm); tm = setTimeout(() => { q = e.target.value.trim(); draw(); }, 200); };
  draw();
  const wanted = (location.hash.match(/^#s=([\w-]+)/) || [])[1];
  if (wanted) { const s = students.find((x) => x.id === wanted); if (s) { year = ''; if (ys) ys.value = ''; draw(); openStudent(s); } }
})();
