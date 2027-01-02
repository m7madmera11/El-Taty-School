import { list, sb, currentUser, showUrl, imagesOf } from './db.js?v=5';
import { $, el, icon, labeled, mountChrome, openLightbox, requireLogin, toast, fmtDate } from './ui.js?v=10';

const CATMAP = { tech: 'البرمجة والتكنولوجيا', art: 'الرسم والفنون', science: 'الأبحاث العلمية', innovation: 'الابتكارات', literature: 'الأعمال الأدبية' };
(async () => {
  await mountChrome('works.html');
  const id = new URLSearchParams(location.search).get('id'), box = $('#wp');
  const w = id ? (await list('works', (q) => q.eq('id', id)))[0] : null;
  if (!w) { box.append(el('div', 'empty', 'العمل غير موجود أو لم يتم نشره بعد')); return; }
  document.title = (w.title || 'عمل') + ' - مدرسة الشهيد إسماعيل أحمد الطنطي الثانوية';
  if (w.status !== 'published') box.append(el('div', 'msg', w.status === 'pending' ? 'هذا العمل بانتظار مراجعة الإدارة، ولا يراه غيرك.' : 'تم رفض هذا العمل.'));
  const refs = imagesOf(w);
  if (refs.length) {
    const g = el('div', 'wp-gal' + (refs.length > 1 ? ' multi' : '')), urls = [];
    const open = (k) => {
      const items = urls.map((u, n) => ({ url: u, n })).filter((x) => x.url);
      const pos = items.findIndex((x) => x.n === k);
      if (pos < 0) return;
      openLightbox(items.map((x, m) => ({ url: x.url, caption: (w.title || '') + (items.length > 1 ? ' (' + (m + 1) + '/' + items.length + ')' : '') })), pos);
    };
    const btns = refs.map((r, k) => { const b = el('button', 'wp-img'), i = el('img'); i.alt = (w.title || '') + ' ' + (k + 1); b.type = 'button'; b.append(i); b.onclick = () => open(k); g.append(b); return { b, i }; });
    box.append(g);
    refs.forEach((r, k) => showUrl(r).then((u) => { urls[k] = u; if (u) btns[k].i.src = u; else btns[k].b.remove(); }));
  }
  const body = el('div', 'wp-body'); body.append(el('h1', '', w.title || 'عمل'));
  const chips = el('div', 'chips-row'); [CATMAP[w.category], w.school_year && '🎓 ' + w.school_year, w.grade].filter(Boolean).forEach((x) => chips.append(el('span', 'chip', x))); body.append(chips);
  if (w.show_name && w.student_name) body.append(el('p', 'wp-by', 'بواسطة: ' + w.student_name));
  if (w.description) body.append(el('p', 'wp-desc', w.description));
  body.append(el('small', '', fmtDate(w.created_at)));

  let likes = await list('work_likes', (q) => q.eq('work_id', w.id)), me = await currentUser().catch(() => null);
  const row = el('div', 'wp-actions'), lk = el('button', 'btn glass-btn like-btn'), sh = el('button', 'btn glass-btn', 'مشاركة');
  const paint = () => { const liked = me && likes.some((l) => l.user_id === me.id); labeled(lk, 'heart', String(likes.length)); lk.firstChild.classList.toggle('fill', !!liked); lk.classList.toggle('on', !!liked); lk.setAttribute('aria-pressed', liked ? 'true' : 'false'); };
  lk.onclick = async () => {
    if (w.status !== 'published') { toast('الإعجاب متاح بعد نشر العمل'); return; }
    const u = await requireLogin('سجّل دخولك عشان تعمل إعجاب'); if (!u) return; me = u;
    const liked = likes.some((l) => l.user_id === u.id);
    try {
      if (liked) { const { error } = await sb.from('work_likes').delete().eq('work_id', w.id).eq('user_id', u.id); if (error) throw error; likes = likes.filter((l) => l.user_id !== u.id); }
      else { const { error } = await sb.from('work_likes').insert({ work_id: w.id, user_id: u.id }); if (error) throw error; likes.push({ work_id: w.id, user_id: u.id }); }
      paint();
    } catch (e) { toast('تعذّر تنفيذ الإعجاب'); }
  };
  sh.onclick = async () => {
    const url = location.href;
    try { if (navigator.share) { await navigator.share({ title: w.title, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); toast('تم نسخ الرابط'); } catch { prompt('انسخ الرابط:', url); }
  };
  paint(); row.append(lk, sh); body.append(row); box.append(body);
})();
