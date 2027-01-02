import {
  configured, list, getSettings, currentUser, myProfile, onAuth, signIn, signUp, signOut, updateMyProfile, resetRequest, verifyReset, setPassword, uploadFile, removeFile
} from './db.js?v=6';

export const $ = (s, r = document) => r.querySelector(s);
export const el = (tag, cls = '', text = null) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
// تاريخ اليوم بتوقيت الجهاز (مش UTC) عشان بين 12 و2 بالليل ما يرجعش "إمبارح"
export const localDate = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
export const initial = (name) => ((name || '').replace(/^(أ\.|أ\/|د\.|م\.)\s*/, '').trim().charAt(0)) || '؟';
export const fmtDate = (d) => { try { return new Date(d).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' }); } catch { return ''; } };
export const fmtTime = (d) => { try { return new Date(d).toLocaleString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' }); } catch { return ''; } };
export const COLORS = ['#d2603c', '#1d6f6f', '#b8862b', '#6b4f8f', '#3f7d4e', '#2f5d9e', '#a84560', '#7a6a3a'];

// nameShown: الاسم ظاهر جنب الصورة (الافتراضي) فالصورة زخرفية وبتاخد alt فاضي عشان قارئ الشاشة ما يكرّره
export function avatarEl(name, url, cls = '', nameShown = true) {
  const a = el('div', 'avatar ' + cls);
  if (url) { const i = el('img'); i.src = url; i.alt = nameShown ? '' : (name || ''); i.loading = 'lazy'; a.append(i); } else { a.textContent = initial(name); if (nameShown) a.setAttribute('aria-hidden', 'true'); else if (name) { a.setAttribute('role', 'img'); a.setAttribute('aria-label', name); } }
  return a;
}

let toastT;
const ensureToast = () => {
  let t = document.querySelector('.toast');
  if (!t && document.body) { t = el('div', 'toast'); t.setAttribute('role', 'status'); t.setAttribute('aria-live', 'polite'); t.setAttribute('aria-atomic', 'true'); document.body.append(t); }
  return t;
};
ensureToast();
export function toast(msg) {
  const t = ensureToast(); if (!t) return;
  t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600);
}

// ---------- الوضع الليلي ----------
const savedTheme = (() => { try { return localStorage.getItem('theme'); } catch { return null; } })();
document.documentElement.dataset.theme = savedTheme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');

// ---------- أيقونات موحّدة (ستايل SF Symbols: خط 1.75 وأطراف مدوّرة) ----------
const IC = {
  home: 'M3.5 10.6 12 3.5l8.5 7.1V19a1.5 1.5 0 0 1-1.5 1.5h-4v-5.8h-6v5.8H5A1.5 1.5 0 0 1 3.5 19z',
  news: 'M5 4.5h10.5A1.5 1.5 0 0 1 17 6v13.5H6.5A2.5 2.5 0 0 1 4 17V5.5a1 1 0 0 1 1-1z M17 8.5h1.8A1.2 1.2 0 0 1 20 9.7v7.6a2.2 2.2 0 0 1-2.2 2.2H17 M7.5 8.5h6 M7.5 12h6 M7.5 15.5h3',
  star: 'm12 3.6 2.55 5.2 5.7.83-4.13 4.02.98 5.68L12 16.65l-5.1 2.68.98-5.68L3.75 9.63l5.7-.83z',
  photo: 'M6 4.5h12A1.5 1.5 0 0 1 19.5 6v12a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 18V6A1.5 1.5 0 0 1 6 4.5z M9 10.2a1.3 1.3 0 1 0 0-2.6 1.3 1.3 0 0 0 0 2.6z M19.5 15.5 15.2 11.2 7 19.5',
  book: 'M6 3.8h10.5A2 2 0 0 1 18.5 5.8v14.4H8A2.5 2.5 0 0 1 5.5 17.7V4.3 M5.5 17.7A2.5 2.5 0 0 1 8 15.2h10.5',
  cal: 'M6 5.5h12A1.5 1.5 0 0 1 19.5 7v11.5A1.5 1.5 0 0 1 18 20H6a1.5 1.5 0 0 1-1.5-1.5V7A1.5 1.5 0 0 1 6 5.5z M4.5 10h15 M8.5 3.5v4 M15.5 3.5v4',
  spark: 'm11 3.8 1.7 4.5 4.5 1.7-4.5 1.7L11 16.2 9.3 11.7 4.8 10l4.5-1.7z M17.8 14.5l.8 2.1 2.1.8-2.1.8-.8 2.1-.8-2.1-2.1-.8 2.1-.8z',
  mail: 'M5 6h14a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 18H5a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 5 6z m-1.2 1.4L12 13l8.2-5.6',
  moon: 'M19.8 14.2A7.8 7.8 0 0 1 9.8 4.2 8 8 0 1 0 19.8 14.2z',
  sun: 'M12 8.2a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 0 0 0-7.6z M12 2.8v2 M12 19.2v2 M5.2 5.2l1.4 1.4 M17.4 17.4l1.4 1.4 M2.8 12h2 M19.2 12h2 M5.2 18.8l1.4-1.4 M17.4 6.6l1.4-1.4',
  user: 'M12 11.5a3.8 3.8 0 1 0 0-7.6 3.8 3.8 0 0 0 0 7.6z M4.5 20a7.5 7.5 0 0 1 15 0',
  grid: 'M6.2 4.5h2.6a1.7 1.7 0 0 1 1.7 1.7v2.6a1.7 1.7 0 0 1-1.7 1.7H6.2a1.7 1.7 0 0 1-1.7-1.7V6.2a1.7 1.7 0 0 1 1.7-1.7z M15.2 4.5h2.6a1.7 1.7 0 0 1 1.7 1.7v2.6a1.7 1.7 0 0 1-1.7 1.7h-2.6a1.7 1.7 0 0 1-1.7-1.7V6.2a1.7 1.7 0 0 1 1.7-1.7z M6.2 13.5h2.6a1.7 1.7 0 0 1 1.7 1.7v2.6a1.7 1.7 0 0 1-1.7 1.7H6.2a1.7 1.7 0 0 1-1.7-1.7v-2.6a1.7 1.7 0 0 1 1.7-1.7z M15.2 13.5h2.6a1.7 1.7 0 0 1 1.7 1.7v2.6a1.7 1.7 0 0 1-1.7 1.7h-2.6a1.7 1.7 0 0 1-1.7-1.7v-2.6a1.7 1.7 0 0 1 1.7-1.7z',
  up: 'M12 19V5.5 M6 11.2l6-5.7 6 5.7',
  close: 'M6.5 6.5l11 11 M17.5 6.5l-11 11',
  chat: 'M5.5 5h13A1.5 1.5 0 0 1 20 6.5v8a1.5 1.5 0 0 1-1.5 1.5H11l-4.2 3.5V16H5.5A1.5 1.5 0 0 1 4 14.5v-8A1.5 1.5 0 0 1 5.5 5z',
  share: 'M12 15V3.8 M7.8 7.8 12 3.6l4.2 4.2 M6 11.5H5.5A1.5 1.5 0 0 0 4 13v5.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V13a1.5 1.5 0 0 0-1.5-1.5H18',
  like: 'M8 10.5v9H5.2A1.2 1.2 0 0 1 4 18.3v-6.6a1.2 1.2 0 0 1 1.2-1.2z M8 10.5l3.2-6.2a1.6 1.6 0 0 1 3 .9l-.7 4h4.4a1.8 1.8 0 0 1 1.8 2.1l-1 6a1.8 1.8 0 0 1-1.8 1.5H8',
  pin: 'M9 4.5h6l-1 5 3 3v1.5h-4.5V20l-.5.5-.5-.5v-6H6v-1.5l3-3z',
  search: 'M10.8 17.6a6.8 6.8 0 1 0 0-13.6 6.8 6.8 0 0 0 0 13.6z M20 20l-4.4-4.4',
  heart: 'M12 19.8s-7.3-4.4-7.3-9.7A4.2 4.2 0 0 1 12 7.5a4.2 4.2 0 0 1 7.3 2.6c0 5.3-7.3 9.7-7.3 9.7z',
  phone: 'M7.2 4h2.4l1.4 4-1.8 1.2a11 11 0 0 0 5.6 5.6L16 13l4 1.4v2.4A2.2 2.2 0 0 1 17.8 19 13.8 13.8 0 0 1 5 6.2 2.2 2.2 0 0 1 7.2 4z',
  help: 'M12 20.2a8.2 8.2 0 1 0 0-16.4 8.2 8.2 0 0 0 0 16.4z M9.6 9.6a2.5 2.5 0 1 1 3.6 2.2c-.8.4-1.2.9-1.2 1.7 M12 16.6h.01',
  cap: 'M2.5 9.5 12 5l9.5 4.5L12 14z M6.5 11.8V16c0 1 2.5 2.5 5.5 2.5s5.5-1.5 5.5-2.5v-4.2',
  shelf: 'M5 4.5v15 M9.5 4.5v15 M13.8 5.7l4.2.8-2.9 12.9-4.2-.8z',
  doc: 'M7 3.8h6.5L18.5 9v10.2a1.2 1.2 0 0 1-1.2 1.2H7a1.2 1.2 0 0 1-1.2-1.2V5A1.2 1.2 0 0 1 7 3.8z M13.5 4v5h5 M9 13h6 M9 16.5h6',
  mega: 'M4 10.2v3.6h3l7 3.7V6.5l-7 3.7z M17.2 9.2a4 4 0 0 1 0 5.6'
};
export const labeled = (node, name, text) => { node.textContent = ''; node.append(icon(name), document.createTextNode(text)); return node; };
export function icon(name, cls = '') {
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'ic ' + cls);
  const p = document.createElementNS(NS, 'path'); p.setAttribute('d', IC[name] || IC.star); s.append(p); return s;
}

// ---------- الهيدر والفوتر ----------
const NAV = [
  ['index.html', 'الرئيسية', 'home'], ['posts.html', 'المنشورات', 'news'], ['honor.html', 'لوحة شرف المدرسة', 'star'],
  ['gallery.html', 'المعرض', 'photo'], ['library.html', 'المكتبة', 'book'], ['schedule.html', 'الجداول والتقويم', 'cal'],
  ['works.html', 'معرض أعمال الطلاب', 'spark'], ['index.html#contact', 'تواصل معنا', 'mail']
];
const DOCK = [['index.html', 'الرئيسية', 'home'], ['posts.html', 'المنشورات', 'news'], ['honor.html', 'الشرف', 'star'], ['gallery.html', 'المعرض', 'photo']];

// انكسار "الزجاج السائل" على حواف الشريط. متصفحات كروم بس؛ سفاري مبيدعمش فلتر SVG في backdrop-filter.
let lensCount = 0;
function liquidLens(node) {
  if (!navigator.userAgentData || !window.ResizeObserver) return;
  const NS = 'http://www.w3.org/2000/svg';
  const make = (tag, attrs) => { const e = document.createElementNS(NS, tag); Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v)); return e; };
  const id = 'lg-lens-' + lensCount++;
  const svg = make('svg', { width: 0, height: 0, 'aria-hidden': 'true' }); svg.style.position = 'absolute';
  const filter = make('filter', { id, x: 0, y: 0, filterUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' });
  const map = make('feImage', { x: 0, y: 0, result: 'map', preserveAspectRatio: 'none' });
  filter.append(map, make('feDisplacementMap', { in: 'SourceGraphic', in2: 'map', scale: 40, xChannelSelector: 'R', yChannelSelector: 'G' }));
  svg.append(filter); document.body.append(svg);
  new ResizeObserver(() => {
    const w = Math.round(node.offsetWidth), h = Math.round(node.offsetHeight); if (!w || !h) return;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const ctx = c.getContext('2d'), img = ctx.createImageData(w, h);
    const r = Math.min(parseFloat(getComputedStyle(node).borderTopLeftRadius) || 24, h / 2, w / 2), edge = Math.min(24, r);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const px = x + .5, py = y + .5, dx = px - Math.max(r, Math.min(w - r, px)), dy = py - Math.max(r, Math.min(h - r, py));
      const d = Math.hypot(dx, dy) || 1, k = Math.max(0, Math.min(1, (d - (r - edge)) / edge)) ** 2, i = (y * w + x) * 4;
      img.data[i] = 128 - (dx / d) * k * 127; img.data[i + 1] = 128 - (dy / d) * k * 127; img.data[i + 2] = 128; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    [filter, map].forEach((e) => { e.setAttribute('width', w); e.setAttribute('height', h); });
    map.setAttribute('href', c.toDataURL()); node.style.setProperty('--lens', `url(#${id})`); node.classList.add('lens');
  }).observe(node);
}

// عدسة التبويب النشط: بتكبّر اللي تحتها وبتكسر الضوء عند الحافة (Chrome بس، والباقي ياخد شكل زجاجي عادي)
function bubbleLens(node) {
  if (!navigator.userAgentData || !window.ResizeObserver) return;
  const NS = 'http://www.w3.org/2000/svg';
  const make = (tag, attrs) => { const e = document.createElementNS(NS, tag); Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v)); return e; };
  const svg = make('svg', { width: 0, height: 0, 'aria-hidden': 'true' }); svg.style.position = 'absolute';
  const filter = make('filter', { id: 'lg-bubble', x: 0, y: 0, filterUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' });
  const map = make('feImage', { x: 0, y: 0, result: 'map', preserveAspectRatio: 'none' });
  filter.append(map, make('feDisplacementMap', { in: 'SourceGraphic', in2: 'map', scale: 26, xChannelSelector: 'R', yChannelSelector: 'G' }));
  svg.append(filter); document.body.append(svg);
  let last = '';
  new ResizeObserver(() => {
    const w = Math.round(node.offsetWidth), h = Math.round(node.offsetHeight); if (!w || !h || last === w + 'x' + h) return; last = w + 'x' + h;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const ctx = c.getContext('2d'), img = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = (x + .5 - w / 2) / (w / 2), dy = (y + .5 - h / 2) / (h / 2), d = Math.min(1, Math.hypot(dx, dy)), t = Math.max(0, (d - .55) / .45);
      const k = .32 + .68 * t * t, i = (y * w + x) * 4;
      img.data[i] = 128 - dx * k * 127; img.data[i + 1] = 128 - dy * k * 127; img.data[i + 2] = 128; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    [filter, map].forEach((e) => { e.setAttribute('width', w); e.setAttribute('height', h); });
    map.setAttribute('href', c.toDataURL()); node.classList.add('lens');
  }).observe(node);
}

// بانر فشل التحميل: بيفرّق بين "مفيش بيانات" و"حصل خطأ في الاتصال أو الصلاحيات"
let dbErrBar = null;
addEventListener('db-error', (e) => {
  if (dbErrBar && dbErrBar.isConnected) return;
  dbErrBar = el('div', 'err-bar'); dbErrBar.setAttribute('role', 'alert');
  const t = el('span', '', 'تعذّر تحميل بعض البيانات. اتأكد من الإنترنت وحاول تاني.');
  const b = el('button', 'btn sm clay', 'إعادة المحاولة'); b.type = 'button'; b.onclick = () => location.reload();
  const x = el('button', 'icon-btn'); x.type = 'button'; x.setAttribute('aria-label', 'إغلاق'); x.append(icon('close')); x.onclick = () => dbErrBar.remove();
  dbErrBar.append(icon('mega'), t, b, x); document.body.append(dbErrBar);
});

export async function mountChrome(active) {
  try {
    if (!document.querySelector('link[rel="manifest"]')) {
      const m = document.createElement('link'); m.rel = 'manifest'; m.href = 'manifest.webmanifest'; document.head.appendChild(m);
    }
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  } catch (e) {}
  const settings = await getSettings();
  const wrap = el('div', 'nav-wrap'), nav = el('nav', 'nav glass');
  const brand = el('a', 'brand'); brand.href = 'index.html';
  const logo = el('img'); logo.onerror = () => { logo.onerror = null; logo.src = 'logo.png'; }; logo.src = 'logo-256.png'; logo.alt = 'شعار المدرسة';
  brand.append(logo, el('span', '', settings.school.name));
  const links = el('div', 'links');
  NAV.forEach(([h, t, i]) => { const a = el('a', h === active ? 'on' : ''); a.href = h; if (h === active) a.setAttribute('aria-current', 'page'); a.append(icon(i), el('span', '', t)); links.append(a); });
  const theme = el('button', 'icon-btn'); theme.type = 'button'; theme.setAttribute('aria-label', 'تبديل الوضع الليلي');
  const setIcon = () => { const dk = document.documentElement.dataset.theme === 'dark'; theme.textContent = ''; theme.append(icon(dk ? 'sun' : 'moon')); theme.setAttribute('aria-pressed', String(dk)); };
  setIcon();
  theme.onclick = () => {
    const n = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = n; try { localStorage.setItem('theme', n); } catch {} setIcon();
  };
  const acct = el('button', 'icon-btn'); acct.setAttribute('aria-label', 'الحساب');
  const burger = el('button', 'icon-btn burger'); burger.append(icon('grid')); burger.setAttribute('aria-label', 'القائمة');
  burger.onclick = () => links.classList.toggle('open');
  links.onclick = (e) => { if (e.target.closest('a')) links.classList.remove('open'); };
  nav.append(brand, links, theme, acct, burger);
  wrap.append(nav);
  document.body.prepend(wrap);
  // رابط "تخطي إلى المحتوى" لازم يكون أول عنصر في الصفحة (قبل الهيدر اللي بيتضاف بالجافاسكريبت)
  const skip = document.querySelector('a.skip');
  if (skip) {
    document.body.prepend(skip);
    skip.addEventListener('click', (e) => { const mn = document.getElementById('main'); if (!mn) return; e.preventDefault(); mn.focus({ preventScroll: true }); mn.scrollIntoView(); });
  }
  liquidLens(nav);

  // شريط سفلي عائم على الموبايل (زي iOS 26)
  const dock = el('nav', 'dock glass-regular'); dock.setAttribute('aria-label', 'التنقل السريع');
  const ind = el('span', 'dock-ind'); dock.append(ind);
  const dockPages = DOCK.map((d) => d[0]);
  DOCK.forEach(([h, t, i]) => { const a = el('a', h === active ? 'on' : ''); if (h === active) a.setAttribute('aria-current', 'page'); a.draggable = false; a.href = h; a.append(icon(i), el('b', '', t)); dock.append(a); });
  const more = el('button', 'dock-more' + (dockPages.includes(active) ? '' : ' on')); more.type = 'button'; more.append(icon('grid'), el('b', '', 'المزيد'));
  more.setAttribute('aria-expanded', 'false');
  more.onclick = () => { const o = links.classList.toggle('open'); more.setAttribute('aria-expanded', String(o)); document.body.classList.toggle('sheet-open', o); };
  links.addEventListener('click', () => { document.body.classList.remove('sheet-open'); more.setAttribute('aria-expanded', 'false'); });
  document.addEventListener('click', (e) => { if (links.classList.contains('open') && !e.target.closest('.links, .dock, .burger')) { links.classList.remove('open'); document.body.classList.remove('sheet-open'); more.setAttribute('aria-expanded', 'false'); } });
  dock.append(more); document.body.append(dock); liquidLens(dock);
  let curX = null;
  const place = (animate) => {
    dock.querySelectorAll('a').forEach((n) => { if (n.classList.contains('on')) n.setAttribute('aria-current', 'page'); else n.removeAttribute('aria-current'); });
    const on = dock.querySelector('.on'); if (!on || !dock.offsetWidth) { ind.style.opacity = 0; return; }
    // offset* بدل getBoundingClientRect: مش بتتأثر بحركة الدخول (scale) ولا بتصغير الشريط، فالمؤشر يفضل ثابت على التبويب
    const x = on.offsetLeft, y = on.offsetTop;
    ind.style.width = on.offsetWidth + 'px'; ind.style.height = on.offsetHeight + 'px'; ind.style.opacity = 1; ind.dataset.y = y;
    const to = 'translate(' + x + 'px,' + y + 'px)';
    if (animate && curX !== null && Math.abs(curX - x) > 2 && ind.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      // حركة "سائلة": المؤشر بيتمدد وهو ماشي وبعدين بيرجع لحجمه (زي iOS 26)
      const from = 'translate(' + curX + 'px,' + y + 'px)', mid = 'translate(' + ((curX + x) / 2) + 'px,' + y + 'px) scale(1.28,.9)';
      ind.animate([{ transform: from }, { transform: mid, offset: .45 }, { transform: to }], { duration: 520, easing: 'cubic-bezier(.3,.9,.4,1)' });
    }
    ind.style.transform = to; curX = x;
    try { sessionStorage.setItem('dockX', String(Math.round(x))); } catch {}
  };
  // استمرارية بين الصفحات: المؤشر يبدأ من مكانه في الصفحة اللي فاتت ويتحرك لمكانه الجديد
  try { const px = parseFloat(sessionStorage.getItem('dockX')); if (!isNaN(px)) curX = px; } catch {}
  requestAnimationFrame(() => requestAnimationFrame(() => place(true)));
  // لما تدوس على تبويب: المؤشر يتحرك الأول وبعدين الصفحة تتفتح
  dock.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey || a.classList.contains('on')) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    e.preventDefault(); dock.querySelectorAll('.on').forEach((n) => n.classList.remove('on')); a.classList.add('on'); place(true);
    setTimeout(() => { location.href = a.href; }, 260);
  });
  // الشريط السفلي يستخبى وانت بتنزل ويرجع وانت بتطلع، والشريط العلوي يصغر
  let lastY = scrollY, tick = false;
  addEventListener('scroll', () => {
    if (tick) return; tick = true;
    requestAnimationFrame(() => {
      const y = scrollY, dy = y - lastY;
      if (Math.abs(dy) > 6) { dock.classList.toggle('hide', dy > 0 && y > 140 && !document.body.classList.contains('sheet-open')); lastY = y; }
      document.querySelector('.nav-wrap')?.classList.toggle('scrolled', y > 30); tick = false;
    });
  }, { passive: true });
  // اسحب العدسة بصباعك: وانت بتسحب بتكبّر، وأول ما تسيب بتلزق في أقرب تبويب وتفتحه
  {
    let down = null, moved = false, suppress = false, cx = 0;
    dock.addEventListener('contextmenu', (e) => e.preventDefault()); // منع قايمة الضغط المطوّل (نسخ الرابط/مشاركة) على الشريط
    dock.addEventListener('dragstart', (e) => e.preventDefault()); // منع سحب الروابط الأصلي اللي بيلغي الإيماءة
    dock.addEventListener('pointerdown', (e) => { if (e.button) return; down = { x: e.clientX, startX: curX == null ? 0 : curX }; moved = false; });
    addEventListener('pointermove', (e) => {
      if (!down) return; const dx = e.clientX - down.x;
      if (!moved) { if (Math.abs(dx) < 8) return; moved = true; dock.classList.add('drag'); ind.style.transition = 'none'; }
      cx = Math.max(-6, Math.min(dock.offsetWidth - ind.offsetWidth + 6, down.startX + dx));
      ind.style.transform = 'translate(' + cx + 'px,' + (ind.dataset.y || 0) + 'px) scale(1.08)';
    });
    const end = () => {
      if (!down) return; const was = moved; down = null; if (!was) return;
      dock.classList.remove('drag'); ind.style.transition = ''; suppress = true; setTimeout(() => (suppress = false), 450);
      const mid = cx + ind.offsetWidth / 2; let best = null, bd = 1e9;
      dock.querySelectorAll('a, .dock-more').forEach((n) => { const dd = Math.abs(n.offsetLeft + n.offsetWidth / 2 - mid); if (dd < bd) { bd = dd; best = n; } });
      if (!best || best.classList.contains('on')) { place(true); return; }
      best.click();
    };
    addEventListener('pointerup', end); addEventListener('pointercancel', end);
    dock.addEventListener('click', (e) => { if (suppress && e.isTrusted) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  }
  links.querySelectorAll('a').forEach((a, k) => a.style.setProperty('--i', k));
  addEventListener('resize', () => place());
  // أي تغيّر في عرض الشريط (تصغير/تكبير وقت السكرول، أو انتهاء حركة الدخول) يعيد ضبط المؤشر على التبويب النشط
  if (window.ResizeObserver) new ResizeObserver(() => place()).observe(dock);
  dock.addEventListener('transitionend', () => place()); dock.addEventListener('animationend', () => place()); document.fonts && document.fonts.ready.then(() => place());
  more.addEventListener('click', () => { dock.querySelectorAll('.on').forEach((n) => n.classList.remove('on')); more.classList.add('on'); place(true); });
  links.addEventListener('click', () => { if (dockPages.includes(active)) { dock.querySelectorAll('.on').forEach((n) => n.classList.remove('on')); dock.querySelector('a[href="' + active + '"]')?.classList.add('on'); } else more.classList.add('on'); place(true); });

  let acctTok = 0;
  const paintAcct = async () => {
    const my = ++acctTok; const u = await currentUser(); if (my !== acctTok) return;
    acct.textContent = '';
    if (!u) { acct.append(icon('user')); acct.title = 'تسجيل الدخول'; return; }
    const p = await myProfile(); if (my !== acctTok) return; acct.textContent = '';
    if (p && p.avatar_url) { const i = el('img'); i.src = p.avatar_url; i.alt = ''; acct.append(i); } else acct.textContent = initial((p && p.name) || u.email);
    acct.title = (p && p.name) || '';
  };
  acct.onclick = async () => ((await currentUser()) ? openProfile() : openAuth());
  paintAcct(); onAuth(paintAcct);
  window.addEventListener('profile-changed', paintAcct);

  const f = el('footer'), w = el('div', 'wrap');
  const p1 = el('p'); p1.append('© ' + new Date().getFullYear() + ' ', Object.assign(el('b'), { textContent: settings.school.name }), '. جميع الحقوق محفوظة.');
  const fl = el('p', 'foot-links');
  [['schedule.html', 'الجداول والتقويم'], ['faq.html', 'أسئلة شائعة'], ['index.html#contact', 'تواصل معنا / شكاوى واقتراحات']].forEach(([h, t], i) => { if (i) fl.append(' · '); const a = el('a', '', t); a.href = h; fl.append(a); });
  w.append(fl, p1);
  if (settings.designers.length) w.append(el('p', '', 'تصميم وتطوير: ' + settings.designers.join(' ، ')));
  f.append(w); document.body.append(f);

  showAnnouncements();

  const up = el('button', 'up'); up.append(icon('up')); up.setAttribute('aria-label', 'للأعلى'); document.body.append(up);
  addEventListener('scroll', () => up.classList.toggle('on', scrollY > 500), { passive: true });
  up.onclick = () => scrollTo({ top: 0 });

  if (!configured) {
    const n = el('div', 'notice glass', 'الموقع لسه مش مربوط بقاعدة البيانات. اتبع ملف SETUP.md وحط بيانات Supabase في config.js.');
    document.querySelector('main').prepend(n);
  }
  observeReveal();
  return settings;
}

export function observeReveal(root = document) {
  const items = [...root.querySelectorAll('.reveal:not(.in)')];
  if (!('IntersectionObserver' in window)) return items.forEach((i) => i.classList.add('in'));
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
  items.forEach((i) => io.observe(i));
}

// ---------- نافذة عامة ----------
// كل الطبقات المفتوحة (نوافذ + معرض الصور) في مكدس واحد: Escape بيقفل الأعلى بس، والـ Tab محصور جواه
const modalStack = []; let modalKey = false, modalSeq = 0;
const FOCUSABLE = 'a[href],button,input,select,textarea,summary,[tabindex]';
const focusables = (root) => [...root.querySelectorAll(FOCUSABLE)].filter((n) => !n.disabled && n.tabIndex >= 0 && n.type !== 'hidden' && !n.closest('[hidden]') && n.getClientRects().length > 0);
const restoreFocus = (n) => { try { if (n && n.isConnected && typeof n.focus === 'function') n.focus({ preventScroll: true }); } catch {} };
const lockScroll = () => { document.body.style.overflow = 'hidden'; };
const unlockScroll = () => { if (!modalStack.length) document.body.style.overflow = ''; };
function layerKeys() {
  if (modalKey) return; modalKey = true;
  addEventListener('keydown', (e) => {
    if (!modalStack.length) return;
    const top = modalStack[modalStack.length - 1];
    if (e.key === 'Escape') { e.preventDefault(); top.close(); return; }
    if (e.key === 'Tab') {
      const f = focusables(top.root); if (!f.length) { e.preventDefault(); return; }
      const first = f[0], last = f[f.length - 1], a = document.activeElement;
      if (!top.root.contains(a)) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && a === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && a === last) { e.preventDefault(); first.focus(); }
      return;
    }
    if (top.onKey) top.onKey(e);
  });
}
export function makeModal(title, sub) {
  const m = el('div', 'modal'), s = el('div', 'sheet glass'), x = el('button', 'x'); x.type = 'button'; x.append(icon('close'));
  x.setAttribute('aria-label', 'إغلاق');
  const h = el('h2', '', title); h.id = 'modal-title-' + (++modalSeq);
  s.setAttribute('role', 'dialog'); s.setAttribute('aria-modal', 'true'); s.setAttribute('aria-labelledby', h.id);
  s.append(x, h);
  if (sub) s.append(el('p', 'sub', sub));
  m.append(s); document.body.append(m);
  let prevFocus = null;
  const layer = { root: m, close: () => close() };
  const close = () => {
    const k = modalStack.indexOf(layer), was = k >= 0;
    m.classList.remove('on'); if (was) modalStack.splice(k, 1); unlockScroll();
    if (was) { const p = prevFocus; prevFocus = null; restoreFocus(p); }
    m.dispatchEvent(new Event('closed'));
  };
  x.onclick = close; m.onclick = (e) => { if (e.target === m) close(); };
  layerKeys();
  const open = () => {
    if (!modalStack.includes(layer)) { prevFocus = document.activeElement; modalStack.push(layer); }
    m.classList.add('on'); lockScroll();
    x.focus({ preventScroll: true }); requestAnimationFrame(() => { if (m.classList.contains('on') && !m.contains(document.activeElement)) x.focus({ preventScroll: true }); });
  };
  return { m, s, h, open, close };
}

// ---------- تسجيل الدخول وإنشاء حساب (بيظهر لما تحتاجه بس) ----------
const AUTH_ERR = {
  'Invalid login credentials': 'الإيميل أو كلمة المرور غلط',
  'User already registered': 'الإيميل ده مسجل قبل كده، جرّب تسجيل الدخول',
  'Email not confirmed': 'لازم تأكد الإيميل الأول من الرسالة اللي وصلتلك'
};
const authMsg = (e) => AUTH_ERR[e.message] || (/at least 6/.test(e.message) ? 'كلمة المرور لازم تكون 6 حروف على الأقل' : /valid email|invalid format/i.test(e.message) ? 'الإيميل مكتوب غلط' : /rate limit/i.test(e.message) ? 'محاولات كتير، جرّب بعد شوية' : 'حصل خطأ: ' + (e.message || e));

// رسالة حالة/خطأ بتتقرأ تلقائياً لقارئ الشاشة لما نصها يتغير
const liveMsg = () => { const d = el('div', 'msg'); d.setAttribute('role', 'alert'); return d; };
const markInvalid = (fields, msgEl) => fields.forEach((f) => { f.setAttribute('aria-invalid', 'true'); if (msgEl && msgEl.id) f.setAttribute('aria-describedby', msgEl.id); });
const clearInvalid = (fields) => fields.forEach((f) => { f.removeAttribute('aria-invalid'); f.removeAttribute('aria-describedby'); });

let authUI = null, authUI_showReset = null, authSeq = 0;
export function openAuth(reason) {
  if (!configured) { toast('الموقع لسه مش مربوط بقاعدة البيانات'); return Promise.resolve(null); }
  return new Promise((resolve) => {
    if (!authUI) {
      const M = makeModal('أهلاً بيك');
      const tabs = el('div', 'auth-tabs'), tIn = el('button', 'on', 'تسجيل الدخول'), tUp = el('button', '', 'إنشاء حساب');
      tabs.append(tIn, tUp);
      const aid = ++authSeq;
      tabs.setAttribute('role', 'tablist'); tabs.setAttribute('aria-label', 'تسجيل الدخول أو إنشاء حساب');
      tIn.id = 'auth-tab-in-' + aid; tUp.id = 'auth-tab-up-' + aid;
      [tIn, tUp].forEach((t) => { t.setAttribute('role', 'tab'); t.setAttribute('aria-selected', String(t === tIn)); });
      const form = el('form', 'auth-form'); form.noValidate = true; form.setAttribute('role', 'tabpanel'); form.setAttribute('aria-labelledby', tIn.id);
      const lName = el('label', '', 'الاسم'), name = el('input'); name.placeholder = 'اسمك اللي هيظهر في التعليقات'; name.maxLength = 60; name.autocomplete = 'name';
      const lMail = el('label', '', 'الإيميل'), mail = el('input'); mail.type = 'email'; mail.dir = 'ltr'; mail.autocomplete = 'email';
      const lPw = el('label', '', 'كلمة المرور'), pw = el('input'); pw.type = 'password'; pw.dir = 'ltr'; pw.minLength = 6;
      const lAv = el('label', '', 'صورتك الشخصية (اختياري)'), av = el('input'); av.type = 'file'; av.accept = 'image/*';
      const msg = liveMsg(), go = el('button', 'btn clay', 'دخول'); go.type = 'submit'; msg.id = 'auth-msg-' + aid;
      const forgot = el('button', 'linkbtn', 'هل نسيت كلمة المرور؟'); forgot.type = 'button';
      form.append(lName, name, lMail, mail, lPw, pw, lAv, av, msg, go, forgot);
      M.s.append(tabs, form);
      // ---- استرجاع كلمة المرور بالكود
      const rf = el('div', 'auth-form'); rf.hidden = true;
      const rInfo = el('p', 'sub', 'اكتب الإيميل اللي سجلت بيه وهنبعتلك رسالة على الإيميل فيها كود أو رابط.');
      const rMail = el('input'); rMail.type = 'email'; rMail.dir = 'ltr'; rMail.placeholder = 'الإيميل'; rMail.autocomplete = 'email';
      const rSend = el('button', 'btn clay', 'إرسال الكود'); rSend.type = 'button';
      const rCode = el('input'); rCode.dir = 'ltr'; rCode.placeholder = 'الكود اللي وصلك على الإيميل'; rCode.inputMode = 'numeric'; rCode.autocomplete = 'one-time-code'; rCode.maxLength = 10; rCode.hidden = true;
      const rPw = el('input'); rPw.type = 'password'; rPw.dir = 'ltr'; rPw.placeholder = 'كلمة المرور الجديدة (6 حروف على الأقل)'; rPw.autocomplete = 'new-password'; rPw.hidden = true;
      const rPw2 = el('input'); rPw2.type = 'password'; rPw2.dir = 'ltr'; rPw2.placeholder = 'أعد كتابة كلمة المرور الجديدة'; rPw2.autocomplete = 'new-password'; rPw2.hidden = true;
      const rGo = el('button', 'btn clay', 'تغيير كلمة المرور'); rGo.type = 'button'; rGo.hidden = true;
      const rMsg = liveMsg(), rBack = el('button', 'linkbtn', '‹ الرجوع لتسجيل الدخول'); rBack.type = 'button';
      rf.append(rInfo, rMail, rSend, rCode, rPw, rPw2, rGo, rMsg, rBack); M.s.append(rf);
      const showReset = (on) => { rf.hidden = !on; form.hidden = on; tabs.hidden = on; if (on) { rMsg.textContent = ''; rMail.value = authUI.mail.value; rCode.hidden = rPw.hidden = rPw2.hidden = rGo.hidden = true; rSend.textContent = 'إرسال الكود'; M.h.textContent = 'استرجاع كلمة المرور'; } };
      forgot.onclick = () => showReset(true); rBack.onclick = () => { showReset(false); M.h.textContent = 'سجّل دخولك للمتابعة'; };
      rSend.onclick = async () => {
        const em = rMail.value.trim(); rMsg.className = 'msg'; rMsg.textContent = '';
        if (!em) { rMsg.textContent = 'اكتب الإيميل'; return; }
        rSend.disabled = true;
        try {
          const { error } = await resetRequest(em); if (error) throw error;
          rMsg.className = 'msg ok'; rMsg.textContent = 'تم الإرسال. شوف الإيميل (وفولدر Spam). لو الرسالة فيها رابط اضغط عليه وهتفتحلك صفحة تغيير كلمة المرور، ولو فيها كود اكتبه هنا.';
          rCode.hidden = rPw.hidden = rPw2.hidden = rGo.hidden = false; rSend.textContent = 'إعادة إرسال الكود'; rInfo.textContent = 'اكتب الكود وكلمة المرور الجديدة.';
        } catch (er) { rMsg.textContent = /rate limit|seconds/i.test(er.message) ? 'استنى شوية وجرّب تاني (فيه حد لعدد الرسائل)' : 'تعذّر إرسال الكود: ' + (er.message || ''); } finally { rSend.disabled = false; }
      };
      rGo.onclick = async () => {
        rMsg.className = 'msg'; rMsg.textContent = '';
        const code = rCode.value.trim(), p1 = rPw.value, p2 = rPw2.value;
        if (!code) { rMsg.textContent = 'اكتب الكود'; return; }
        if (p1.length < 6) { rMsg.textContent = 'كلمة المرور لازم تكون 6 حروف على الأقل'; return; }
        if (p1 !== p2) { rMsg.textContent = 'كلمتا المرور غير متطابقتين'; return; }
        rGo.disabled = true;
        try {
          const v = await verifyReset(rMail.value.trim(), code); if (v.error) throw new Error(/expired|invalid/i.test(v.error.message) ? 'bad-code' : v.error.message);
          const s = await setPassword(p1); if (s.error) throw s.error;
          toast('تم تغيير كلمة المرور ✓'); window.dispatchEvent(new Event('profile-changed'));
          const d = authUI.done; authUI.done = null; M.close(); showReset(false); if (d) d(v.data.user);
        } catch (er) { rMsg.textContent = er.message === 'bad-code' ? 'الكود غلط أو انتهت صلاحيته' : 'تعذّر التغيير: ' + (er.message || ''); } finally { rGo.disabled = false; }
      };
      authUI_showReset = showReset;
      authUI = { M, tIn, tUp, name, mail, pw, av, msg, go, lName, lAv, mode: 'in', done: null };
      [[lName, name, 'name'], [lMail, mail, 'mail'], [lPw, pw, 'pw'], [lAv, av, 'av']].forEach(([l, i, k]) => { i.id = 'auth-' + k + '-' + aid; l.htmlFor = i.id; });
      rMail.setAttribute('aria-label', 'الإيميل'); rCode.setAttribute('aria-label', 'الكود اللي وصلك على الإيميل'); rPw.setAttribute('aria-label', 'كلمة المرور الجديدة'); rPw2.setAttribute('aria-label', 'إعادة كتابة كلمة المرور الجديدة');
      const setMode = (m) => {
        authUI.mode = m; tIn.classList.toggle('on', m === 'in'); tUp.classList.toggle('on', m === 'up');
        tIn.setAttribute('aria-selected', String(m === 'in')); tUp.setAttribute('aria-selected', String(m === 'up')); form.setAttribute('aria-labelledby', m === 'in' ? tIn.id : tUp.id);
        clearInvalid([name, mail, pw]);
        [lName, name, lAv, av].forEach((x) => (x.hidden = m === 'in')); forgot.hidden = m !== 'in'; go.textContent = m === 'in' ? 'دخول' : 'إنشاء الحساب'; msg.textContent = '';
        pw.autocomplete = m === 'in' ? 'current-password' : 'new-password';
      };
      authUI.setMode = setMode; tIn.type = tUp.type = 'button';
      tIn.onclick = () => setMode('in'); tUp.onclick = () => setMode('up');
      tabs.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault(); const t = e.target === tIn ? tUp : tIn; t.click(); t.focus();
      });
      M.m.addEventListener('closed', () => { if (authUI.done) { const d = authUI.done; authUI.done = null; d(null); } });
      form.onsubmit = async (e) => {
        e.preventDefault(); msg.className = 'msg'; msg.textContent = ''; go.disabled = true; clearInvalid([name, mail, pw]);
        try {
          const email = mail.value.trim(), password = pw.value;
          if (!email || !password) { markInvalid([!email ? mail : pw], msg); throw new Error('invalid format'); }
          let user;
          if (authUI.mode === 'in') {
            const { data, error } = await signIn(email, password); if (error) throw error; user = data.user;
          } else {
            const nm = name.value.trim(); if (!nm) { msg.textContent = 'اكتب اسمك'; markInvalid([name], msg); name.focus(); return; }
            const { data, error } = await signUp(email, password, nm); if (error) throw error;
            user = data.user;
            if (!data.session) { msg.className = 'msg ok'; msg.textContent = 'اتبعتلك رسالة تأكيد على الإيميل. أكدها وبعدين سجّل دخول.'; return; }
            if (av.files[0]) { try { const up = await uploadFile(av.files[0], 'avatars/' + user.id, { max: 400, q: 0.8 }); await updateMyProfile({ avatar_url: up.url }); } catch (er) { console.warn(er); } }
          }
          window.dispatchEvent(new Event('profile-changed'));
          const d = authUI.done; authUI.done = null; M.close(); if (d) d(user);
        } catch (er) {
          msg.textContent = authMsg(er);
          const em = er.message || '';
          if (/valid email|invalid format/i.test(em)) { if (!mail.value.trim() || !pw.value) markInvalid([!mail.value.trim() ? mail : pw], msg); else markInvalid([mail], msg); }
          else if (/at least 6/.test(em)) markInvalid([pw], msg);
          else if (/Invalid login credentials/.test(em)) markInvalid([mail, pw], msg);
          else if (/already registered/.test(em)) markInvalid([mail], msg);
        } finally { go.disabled = false; }
      };
    }
    authUI.M.h.textContent = reason || 'سجّل دخولك للمتابعة';
    authUI.msg.textContent = ''; authUI.pw.value = '';
    authUI.setMode('in'); if (authUI_showReset) authUI_showReset(false); authUI.done = resolve; authUI.M.open();
  });
}
export async function requireLogin(reason) {
  const u = await currentUser();
  return u || openAuth(reason);
}

// ---------- بيانات الحساب ----------
let profUI = null;
async function openProfile() {
  const p = await myProfile(); if (!p) return;
  if (!profUI) {
    const M = makeModal('حسابي');
    const wrap = el('div', 'auth-form'), pic = el('div'), lName = el('label', '', 'الاسم'), name = el('input'); name.maxLength = 60;
    const lAv = el('label', '', 'تغيير الصورة الشخصية'), av = el('input'); av.type = 'file'; av.accept = 'image/*';
    const msg = liveMsg(), save = el('button', 'btn clay', 'حفظ'), out = el('button', 'btn glass-btn', 'تسجيل الخروج');
    name.id = 'prof-name'; lName.htmlFor = name.id; av.id = 'prof-av'; lAv.htmlFor = av.id;
    wrap.append(pic, lName, name, lAv, av, msg, save);
    const pw = el('details', 'pwbox'), pws = el('summary', '', 'تغيير كلمة المرور'), np1 = el('input'), np2 = el('input'), pmsg = liveMsg(), pgo = el('button', 'btn glass-btn', 'حفظ كلمة المرور الجديدة');
    [np1, np2].forEach((i) => { i.type = 'password'; i.dir = 'ltr'; i.autocomplete = 'new-password'; }); np1.placeholder = 'كلمة المرور الجديدة (6 حروف على الأقل)'; np2.placeholder = 'أعد كتابتها'; np1.setAttribute('aria-label', 'كلمة المرور الجديدة'); np2.setAttribute('aria-label', 'إعادة كتابة كلمة المرور الجديدة');
    pw.append(pws, np1, np2, pmsg, pgo); wrap.append(pw, out); M.s.append(wrap);
    pgo.onclick = async () => {
      pmsg.className = 'msg'; pmsg.textContent = '';
      if (np1.value.length < 6) { pmsg.textContent = 'كلمة المرور لازم تكون 6 حروف على الأقل'; return; }
      if (np1.value !== np2.value) { pmsg.textContent = 'كلمتا المرور غير متطابقتين'; return; }
      pgo.disabled = true;
      try { const r = await setPassword(np1.value); if (r.error) throw r.error; np1.value = np2.value = ''; pmsg.className = 'msg ok'; pmsg.textContent = 'تم تغيير كلمة المرور ✓'; }
      catch (er) { pmsg.textContent = /same|different/i.test(er.message || '') ? 'اختار كلمة مرور مختلفة عن الحالية' : 'تعذّر التغيير: ' + (er.message || ''); } finally { pgo.disabled = false; }
    };
    profUI = { M, pic, name, av, msg };
    save.onclick = async () => {
      msg.className = 'msg'; msg.textContent = ''; save.disabled = true;
      try {
        const patch = { name: name.value.trim().slice(0, 60) }; if (!patch.name) { msg.textContent = 'الاسم مطلوب'; return; }
        const u = await currentUser();
        if (av.files[0]) { const up = await uploadFile(av.files[0], 'avatars/' + u.id, { max: 400, q: 0.8 }); patch.avatar_url = up.url; }
        await updateMyProfile(patch);
        if (patch.avatar_url) { if (profUI.oldAvatar) removeFile(profUI.oldAvatar); profUI.oldAvatar = patch.avatar_url; } // نمسح الصورة القديمة بعد نجاح الحفظ بس
        av.value = ''; window.dispatchEvent(new Event('profile-changed'));
        msg.className = 'msg ok'; msg.textContent = 'تم الحفظ ✓';
      } catch (er) { msg.textContent = 'تعذّر الحفظ: ' + (er.message || ''); } finally { save.disabled = false; }
    };
    out.onclick = async () => { await signOut(); M.close(); window.dispatchEvent(new Event('profile-changed')); toast('تم تسجيل الخروج'); };
  }
  profUI.name.value = p.name || ''; profUI.oldAvatar = p.avatar_url; profUI.msg.textContent = '';
  profUI.pic.textContent = ''; profUI.pic.append(avatarEl(p.name, p.avatar_url, 'lg'));
  profUI.M.open();
}

// ---------- نافذة "خبر عاجل" ----------
const annLink = (r) => (r.post_id ? 'posts.html#post-' + r.post_id : /^https?:\/\//i.test(r.link || '') ? r.link : '');
async function maybePopup(rows) {
  try {
    if (/admin\.html/.test(location.pathname)) return;
    let seen = []; try { seen = JSON.parse(localStorage.getItem('seen-urgent') || '[]'); } catch {}
    const DAY = 864e5, now = Date.now();
    const items = rows.filter((r) => r.popup !== false && now - new Date(r.created_at).getTime() < 14 * DAY).map((r) => ({ id: 'a:' + r.id, text: r.text, href: annLink(r), t: new Date(r.created_at).getTime() }));
    try {
      const alerts = await list('posts', (q) => q.eq('category', 'alert').order('created_at', { ascending: false }).limit(1));
      alerts.filter((p) => now - new Date(p.created_at).getTime() < 3 * DAY).forEach((p) => items.push({ id: 'p:' + p.id, text: p.title || 'تنبيه مهم', href: 'posts.html#post-' + p.id, t: new Date(p.created_at).getTime() }));
    } catch {}
    const it = items.filter((x) => !seen.includes(x.id)).sort((a, b) => b.t - a.t)[0];
    if (!it) return;
    setTimeout(() => {
      const md = makeModal('خبر عاجل'); md.s.classList.add('urgent');
      md.s.append(el('p', 'urgent-txt', it.text));
      const row = el('div', 'urgent-btns');
      if (it.href) { const go = el('a', 'btn clay', 'اعرض الخبر'); go.href = it.href; go.onclick = () => { try { seen.push(it.id); localStorage.setItem('seen-urgent', JSON.stringify(seen.slice(-50))); } catch {} if (it.href.startsWith('posts.html') && /posts\.html$/.test(location.pathname)) { md.close(); } }; row.append(go); }
      const ok = el('button', 'btn glass-btn', 'حسناً'); ok.onclick = () => md.close(); row.append(ok); md.s.append(row);
      md.m.addEventListener('closed', () => { try { seen.push(it.id); localStorage.setItem('seen-urgent', JSON.stringify(seen.slice(-50))); } catch {} });
      md.open();
    }, 1200);
  } catch (e) { /* مش أساسي */ }
}

// ---------- شريط الإعلان العاجل ----------
async function showAnnouncements() {
  try {
    if (!configured || document.getElementById('annBar')) return;
    const today = localDate();
    const rows = (await list('announcements', (q) => q.eq('active', true).order('created_at', { ascending: false }))).filter((r) => r.text && (!r.ends_on || r.ends_on >= today));
    maybePopup(rows);
    if (!rows.length) return;
    const key = 'ann-' + rows.map((r) => r.id).join(',');
    try { if (sessionStorage.getItem(key)) return; } catch {}
    const bar = el('div', 'ann-bar'); bar.id = 'annBar'; bar.setAttribute('role', 'status');
    const ic = el('span', 'ann-ic'), txt = el('a', 'ann-txt'), x = el('button', 'ann-x'); ic.append(icon('mega')); x.append(icon('close')); x.setAttribute('aria-label', 'إغلاق');
    let i = 0;
    const paint = () => { const r = rows[i % rows.length]; txt.textContent = r.text; const lk = annLink(r); if (lk) { txt.href = lk; if (/^https?:/i.test(lk)) { txt.target = '_blank'; txt.rel = 'noopener'; } else { txt.removeAttribute('target'); } } else txt.removeAttribute('href'); };
    paint();
    if (rows.length > 1) setInterval(() => { i++; txt.classList.add('out'); setTimeout(() => { paint(); txt.classList.remove('out'); }, 250); }, 6000);
    x.onclick = () => { bar.remove(); try { sessionStorage.setItem(key, '1'); } catch {} };
    bar.append(ic, txt, x); document.body.prepend(bar);
  } catch (e) { /* الإعلان مش أساسي */ }
}

// ---------- معرض الصور (تكبير وتنقل) ----------
let lb = null;
export function openLightbox(items, start = 0) {
  if (!lb) {
    const root = el('div', 'lightbox'), img = el('img'), cap = el('p'), prev = el('button', 'nav-b prev', '›'), next = el('button', 'nav-b next', '‹'), cl = el('button', 'close'); cl.append(icon('close'));
    root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'معرض الصور');
    prev.type = next.type = cl.type = 'button';
    prev.setAttribute('aria-label', 'السابق'); next.setAttribute('aria-label', 'التالي'); cl.setAttribute('aria-label', 'إغلاق');
    root.append(img, cap, prev, next, cl); document.body.append(root);
    lb = { root, img, cap, cl, i: 0, items: [], prevFocus: null };
    const show = (n) => { lb.i = (n + lb.items.length) % lb.items.length; const it = lb.items[lb.i]; img.hidden = false; delete img.dataset.bad; img.alt = it.caption || ''; img.src = it.url; cap.textContent = it.caption || ''; prev.hidden = next.hidden = lb.items.length < 2; };
    lb.show = show;
    prev.onclick = (e) => { e.stopPropagation(); show(lb.i - 1); }; next.onclick = (e) => { e.stopPropagation(); show(lb.i + 1); };
    const close = () => {
      const k = modalStack.indexOf(lb.layer), was = k >= 0;
      root.classList.remove('on'); if (was) modalStack.splice(k, 1); unlockScroll();
      if (was) { const p = lb.prevFocus; lb.prevFocus = null; restoreFocus(p); }
    };
    lb.close = close;
    lb.layer = { root, close, onKey: (e) => { if (e.key === 'ArrowLeft') show(lb.i + 1); else if (e.key === 'ArrowRight') show(lb.i - 1); } };
    layerKeys();
    cl.onclick = close; root.onclick = (e) => { if (e.target === root) close(); };
    let sx = null;
    root.addEventListener('touchstart', (e) => (sx = e.touches[0].clientX), { passive: true });
    root.addEventListener('touchend', (e) => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 50) show(lb.i + (dx < 0 ? 1 : -1)); });
  }
  if (!modalStack.includes(lb.layer)) { lb.prevFocus = document.activeElement; modalStack.push(lb.layer); }
  lb.items = items; lb.show(start); lb.root.classList.add('on'); lockScroll();
  lb.cl.focus({ preventScroll: true }); requestAnimationFrame(() => { if (lb.root.classList.contains('on') && !lb.root.contains(document.activeElement)) lb.cl.focus({ preventScroll: true }); });
}

// لو الاتصال بقاعدة البيانات اتحجب (شبكة مدرسة مثلاً) نبّه الزائر بدل ما الصفحة تفضل فاضية
addEventListener('sb-offline', () => {
  if (document.getElementById('offlineBar')) return;
  const b = document.createElement('div'); b.id = 'offlineBar';
  b.style.cssText = 'position:fixed;inset:auto 12px 12px 12px;z-index:9999;background:#7a2e1a;color:#fff;padding:12px 14px;border-radius:14px;font:600 14px/1.6 Tajawal,sans-serif;text-align:center;box-shadow:0 8px 30px #0006';
  b.textContent = 'تعذّر تحميل بيانات الموقع. الشبكة الحالية ممكن تكون بتحجب الاتصال بالخادم. جرّب من شبكة أو إنترنت تاني.';
  document.body.append(b);
});


// ---------- فتح رابط استرجاع كلمة المرور ----------
function openRecovery() {
  const M = makeModal('اختار كلمة مرور جديدة');
  const f = el('div', 'auth-form'), a = el('input'), b = el('input'), msg = liveMsg(), go = el('button', 'btn clay', 'حفظ كلمة المرور');
  a.setAttribute('aria-label', 'كلمة المرور الجديدة'); b.setAttribute('aria-label', 'إعادة كتابة كلمة المرور الجديدة');
  [a, b].forEach((i) => { i.type = 'password'; i.dir = 'ltr'; i.autocomplete = 'new-password'; });
  a.placeholder = 'كلمة المرور الجديدة (6 حروف على الأقل)'; b.placeholder = 'أعد كتابتها';
  f.append(a, b, msg, go); M.s.append(f); M.open();
  go.onclick = async () => {
    msg.className = 'msg'; msg.textContent = '';
    if (a.value.length < 6) { msg.textContent = 'كلمة المرور لازم تكون 6 حروف على الأقل'; return; }
    if (a.value !== b.value) { msg.textContent = 'كلمتا المرور غير متطابقتين'; return; }
    go.disabled = true;
    try { const r = await setPassword(a.value); if (r.error) throw r.error; toast('تم تغيير كلمة المرور ✓'); window.dispatchEvent(new Event('profile-changed')); M.close(); }
    catch (er) { msg.textContent = 'تعذّر التغيير: ' + (er.message || ''); } finally { go.disabled = false; }
  };
}
window.addEventListener('sb-recovery', () => setTimeout(openRecovery, 300));
window.addEventListener('sb-recovery-failed', () => setTimeout(() => toast('الرابط انتهت صلاحيته. اطلب رابط جديد من «نسيت كلمة المرور»'), 500));
if (window.__recoveryError) setTimeout(() => toast('الرابط انتهت صلاحيته. اطلب رابط جديد من «نسيت كلمة المرور»'), 800);

// بديل onerror (سياسة CSP بتمنع الـ inline handlers)
(() => {
  const fix = (i) => {
    if (i.dataset.fallback && !i.dataset.fbDone) { i.dataset.fbDone = '1'; i.src = i.dataset.fallback; }
    else if (i.dataset.fallback || i.hasAttribute('data-hide-on-error')) { i.dataset.bad = 1; i.hidden = true; }
  };
  document.addEventListener('error', (e) => { if (e.target && e.target.tagName === 'IMG') fix(e.target); }, true);
  const sweep = () => document.querySelectorAll('img[data-fallback],img[data-hide-on-error]').forEach((i) => { if (i.complete && i.naturalWidth === 0 && i.getAttribute('src')) fix(i); });
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', sweep); else sweep();
})();
