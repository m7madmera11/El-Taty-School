import { list } from './db.js?v=5';
import { $, el, mountChrome, observeReveal } from './ui.js?v=10';

(async () => {
  await mountChrome('faq.html');
  const rows = (await list('faq', (q) => q.order('sort'))).filter((r) => r.question);
  const box = $('#faq');
  if (!rows.length) box.append(el('div', 'empty glass', 'سيتم إضافة الأسئلة الشائعة قريباً'));
  rows.forEach((r) => {
    const d = el('details', 'faq-item glass reveal');
    d.append(el('summary', '', r.question), el('div', 'ans', r.answer));
    box.append(d);
  });
  observeReveal();
})();
