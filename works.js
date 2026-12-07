import { list } from './db.js?v=1';
import { $, el, mountChrome, makeModal, observeReveal } from './ui.js?v=1';

(async () => {
  await mountChrome('works.html');
  const works = await list('works', (q) => q.order('sort').order('created_at', { ascending: false }));
  const box = $('#works');
  const M = makeModal(''); const big = el('img'); big.style.cssText = 'width:100%;border-radius:16px;margin:10px 0'; const meta = el('p'), desc = el('p'); M.s.append(big, meta, desc);
  if (!works.length) box.append(el('div', 'empty glass', 'سيتم عرض أعمال الطلاب قريباً'));
  works.forEach((w) => {
    const c = el('button', 'work glass reveal'), img = el('div', 'img');
    if (w.image_url) { const i = el('img'); i.src = w.image_url; i.alt = w.title; i.loading = 'lazy'; img.append(i); }
    const info = el('div', 'info'); info.append(el('h3', '', w.title || 'عمل'), el('small', '', [w.student_name, w.grade].filter(Boolean).join(' - ')));
    c.append(img, info);
    c.onclick = () => { M.h.textContent = w.title; big.hidden = !w.image_url; if (w.image_url) big.src = w.image_url; meta.textContent = [w.student_name, w.grade].filter(Boolean).join(' - '); meta.style.fontWeight = '700'; desc.textContent = w.description || ''; desc.style.whiteSpace = 'pre-line'; M.open(); };
    box.append(c);
  });
  observeReveal();
})();
