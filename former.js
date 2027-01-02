import { list } from './db.js?v=5';
import { $, el, mountChrome, avatarEl, observeReveal } from './ui.js?v=10';

(async () => {
  await mountChrome('index.html');
  const rows = (await list('management', (q) => q.eq('kind', 'former'))).filter((r) => r.name);
  // الترتيب حسب سنة البداية لو متكتبة كأرقام، وإلا بالترتيب اليدوي
  const yr = (r) => parseInt((r.from_year || '').replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)), 10);
  const hasY = (r) => !isNaN(yr(r));
  rows.sort((a, b) => (hasY(a) && hasY(b) ? yr(b) - yr(a) : hasY(a) ? -1 : hasY(b) ? 1 : (a.sort || 0) - (b.sort || 0)));
  const tl = $('#timeline');
  if (!rows.length) tl.append(el('div', 'empty glass', 'سيتم إضافة أسماء المديرين السابقين قريباً'));
  rows.forEach((r) => {
    const c = el('div', 'tl-item glass reveal'), b = el('div');
    b.append(el('b', '', r.name));
    const period = r.from_year && r.to_year ? `من ${r.from_year} إلى ${r.to_year}` : r.from_year ? `من ${r.from_year}` : r.to_year ? `حتى ${r.to_year}` : '';
    if (period) { b.append(document.createElement('br'), el('span', 'years', period)); }
    if (r.role) b.append(el('small', '', r.role));
    if (r.bio) b.append(el('p', '', r.bio));
    c.append(avatarEl(r.name, r.photo_url), b); tl.append(c);
  });
  observeReveal();
})();
