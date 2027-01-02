import { list } from './db.js?v=5';
import { $, el, icon, mountChrome, openLightbox, observeReveal } from './ui.js?v=10';

(async () => {
  await mountChrome('gallery.html');
  const id = new URLSearchParams(location.search).get('a');
  if (id) return showAlbum(id);
  const albums = await list('albums', (q) => q.eq('kind', 'gallery').order('sort'));
  const photos = albums.length ? await list('album_photos', (q) => q.in('album_id', albums.map((a) => a.id)).order('sort')) : [];
  const box = $('#albums');
  if (!albums.length) box.append(el('div', 'empty glass', 'سيتم إضافة ألبومات الصور قريباً'));
  albums.forEach((al) => {
    const ph = photos.filter((p) => p.album_id === al.id), cv = al.cover_url || (ph[0] && ph[0].url);
    const a = el('a', 'album glass reveal'); a.href = 'gallery.html?a=' + al.id;
    const cover = el('div', 'cover'); if (cv) { const i = el('img'); i.src = cv; i.alt = ''; i.loading = 'lazy'; cover.append(i); } else cover.append(icon('photo'));
    const info = el('div', 'info'); info.append(el('h3', '', al.title || 'ألبوم')); if (al.description) info.append(el('p', '', al.description)); info.append(el('small', '', ph.length + ' صورة'));
    a.append(cover, info); box.append(a);
  });
  observeReveal();
})();

async function showAlbum(id) {
  const al = (await list('albums', (q) => q.eq('id', id)))[0];
  $('#albums').hidden = true; $('#albumView').hidden = false;
  document.querySelector('.back').href = al && al.kind === 'library' ? 'index.html#library' : 'gallery.html';
  if (!al) { $('#title').textContent = 'الألبوم غير موجود'; $('#sub').textContent = ''; return; }
  $('#title').textContent = al.title || 'ألبوم'; $('#sub').textContent = al.description || ''; document.title = al.title;
  const ph = await list('album_photos', (q) => q.eq('album_id', id).order('sort'));
  const g = $('#photos');
  if (!ph.length) g.append(el('div', 'empty glass', 'لا توجد صور في هذا الألبوم بعد'));
  const items = ph.map((p) => ({ url: p.url, caption: p.caption }));
  ph.forEach((p, i) => { const b = el('button'), im = el('img'); im.src = p.url; im.alt = p.caption || ''; im.loading = 'lazy'; b.append(im); b.onclick = () => openLightbox(items, i); g.append(b); });
}
