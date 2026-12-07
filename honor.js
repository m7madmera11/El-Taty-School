import { list } from './db.js?v=1';
import { $, el, mountChrome, avatarEl, observeReveal } from './ui.js?v=1';

(async () => {
  await mountChrome('honor.html');
  const [talents, students] = await Promise.all([list('talents', (q) => q.order('sort')), list('honor_students', (q) => q.order('sort'))]);
  const card = (s, showTalent) => {
    const c = el('div', 'honor glass reveal'); c.append(avatarEl(s.name, s.photo_url, ''));
    c.append(el('b', '', (s.is_top ? '★ ' : '') + s.name));
    if (s.grade) c.append(el('small', '', s.grade));
    const t = talents.find((x) => x.id === s.talent_id);
    if (showTalent && t) c.append(Object.assign(el('span', 'chip', t.name), { style: 'margin-top:6px' }));
    if (s.achievements) c.append(el('p', '', s.achievements));
    return c;
  };
  const tops = students.filter((s) => s.is_top && s.name);
  $('#tops').hidden = !tops.length;
  tops.forEach((s) => $('#topGrid').append(card(s, true)));

  const filters = $('#filters'), grid = $('#honorGrid');
  let current = 'all';
  const draw = () => {
    grid.textContent = '';
    const rows = students.filter((s) => s.name && (current === 'all' || s.talent_id === current));
    if (!rows.length) grid.append(el('div', 'empty glass', 'سيتم إضافة أسماء الموهوبين قريباً'));
    rows.forEach((s) => grid.append(card(s, current === 'all')));
    [...filters.children].forEach((b) => b.classList.toggle('on', b.dataset.id === current));
    observeReveal(grid);
  };
  [{ id: 'all', name: 'الكل' }, ...talents].forEach((t) => { const b = el('button', '', t.name); b.dataset.id = t.id; b.onclick = () => { current = t.id; draw(); }; filters.append(b); });
  draw(); observeReveal();
})();
