import {
  configured, list, getSettings, currentUser, myProfile, onAuth, signIn, signUp, signOut, updateMyProfile, resetRequest, verifyReset, setPassword, uploadFile, removeFile
} from './db.js?v=1';

export const $ = (s, r = document) => r.querySelector(s);
export const el = (tag, cls = '', text = null) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
export const initial = (name) => ((name || '').replace(/^(أ\.|أ\/|د\.|م\.)\s*/, '').trim().charAt(0)) || '؟';
export const fmtDate = (d) => { try { return new Date(d).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' }); } catch { return ''; } };
export const fmtTime = (d) => { try { return new Date(d).toLocaleString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' }); } catch { return ''; } };
export const COLORS = ['#d2603c', '#1d6f6f', '#b8862b', '#6b4f8f', '#3f7d4e', '#2f5d9e', '#a84560', '#7a6a3a'];

export function avatarEl(name, url, cls = '') {
  const a = el('div', 'avatar ' + cls);
  if (url) { const i = el('img'); i.src = url; i.alt = name || ''; i.loading = 'lazy'; a.append(i); } else a.textContent = initial(name);
  return a;
}

let toastT;
export function toast(msg) {
  let t = $('.toast'); if (!t) { t = el('div', 'toast'); document.body.append(t); }
  t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600);
}

// ---------- الوضع الليلي ----------
const savedTheme = (() => { try { return localStorage.getItem('theme'); } catch { return null; } })();
document.documentElement.dataset.theme = savedTheme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');

// ---------- الهيدر والفوتر ----------
const NAV = [
  ['index.html', 'الرئيسية'], ['posts.html', 'المنشورات'], ['honor.html', 'لوحة شرف المدرسة'],
  ['gallery.html', 'المعرض'], ['library.html', 'المكتبة'], ['schedule.html', 'الجداول والتقويم'], ['works.html', 'معرض أعمال الطلاب'], ['index.html#contact', 'تواصل معنا']
];

// ---------- الزجاج السائل ----------
// انكسار الحواف: متصفحات كروم بس؛ سفاري مبيدعمش فلتر SVG في backdrop-filter.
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
    const w = Math.round(node.offsetWidth), h = Math.round(node.offsetHeight);
    if (!w || !h) return;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const ctx = c.getContext('2d'), img = ctx.createImageData(w, h);
    const r = Math.min(parseFloat(getComputedStyle(node).borderTopLeftRadius) || 24, h / 2, w / 2), edge = Math.min(24, r);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const px = x + .5, py = y + .5;
      let dx = px - Math.max(r, Math.min(w - r, px)), dy = py - Math.max(r, Math.min(h - r, py));
      const d = Math.hypot(dx, dy) || 1, k = Math.max(0, Math.min(1, (d - (r - edge)) / edge)) ** 2, i = (y * w + x) * 4;
      img.data[i] = 128 - (dx / d) * k * 127; img.data[i + 1] = 128 - (dy / d) * k * 127; img.data[i + 2] = 128; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    [filter, map].forEach((e) => { e.setAttribute('width', w); e.setAttribute('height', h); });
    map.setAttribute('href', c.toDataURL());
    node.style.setProperty('--lens', `url(#${id})`);
    node.classList.add('lens');
  }).observe(node);
}

let touchReady = false;
function liquidTouch() {
  if (touchReady) return;
  touchReady = true;
  let lit = null;
  const off = () => { if (lit) lit.classList.remove('lit'); lit = null; };
  const move = (e) => {
    const t = e.target.closest && e.target.closest('.glass-btn, .icon-btn, .tile, .stat, .glass:not(.nav):not(.hero-card)');
    if (t !== lit) { off(); lit = t; if (t) t.classList.add('lit'); }
    if (!t) return;
    const r = t.getBoundingClientRect();
    t.style.setProperty('--mx', e.clientX - r.left + 'px'); t.style.setProperty('--my', e.clientY - r.top + 'px');
  };
  addEventListener('pointerdown', move, { passive: true });
  addEventListener('pointermove', move, { passive: true });
  addEventListener('pointercancel', off);
  addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') off(); });

  // الاختيار بينزلق ويتمطّ زي قطرة المية بين التبويبات
  addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('.seg button, .auth-tabs button');
    if (!b || !b.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const old = b.parentElement.querySelector('button.on');
    if (!old || old === b) return;
    const dx = old.getBoundingClientRect().left - b.getBoundingClientRect().left;
    b.animate([{ transform: `translateX(${dx}px)` }, { transform: `translateX(${dx * .4}px) scale(1.25, .82)`, offset: .45 },
      { transform: 'scale(.94, 1.08)', offset: .78 }, { transform: 'none' }], { duration: 480, easing: 'ease-out' });
  }, true);
}

// شريط التبويبات العائم للموبايل
const TAB_ICONS = {
  home: 'M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z',
  posts: 'M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM8 9h8M8 13h8M8 16.5h5',
  honor: 'M12 3a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM8.5 14 7 21l5-2.5 5 2.5-1.5-7',
  gallery: 'M5 5h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM4 16l5-5 4 4 2.5-2.5L20 17M15.5 9.2h.01',
  more: 'M6 12h.01M12 12h.01M18 12h.01'
};
function mountTabbar(active) {
  const tabs = [['index.html', 'الرئيسية', 'home'], ['posts.html', 'المنشورات', 'posts'], ['honor.html', 'الشرف', 'honor'], ['gallery.html', 'المعرض', 'gallery'], ['', 'المزيد', 'more']];
  const bar = el('nav', 'tabbar'); bar.setAttribute('aria-label', 'التنقل السريع');
  const drop = el('i', 'tab-drop'); bar.append(drop);
  let at = tabs.findIndex(([h]) => h === active); if (at < 0) at = 4;
  bar.style.setProperty('--i', at);
  const items = tabs.map(([href, label, icon], i) => {
    const a = el(href ? 'a' : 'button', i === at ? 'on' : '');
    if (href) a.href = href; else a.type = 'button';
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), path = document.createElementNS(NS, 'path');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true'); path.setAttribute('d', TAB_ICONS[icon]);
    if (icon === 'more') path.style.strokeWidth = '3';
    svg.append(path); a.append(svg, el('span', '', label));
    a.addEventListener('pointerdown', () => bar.style.setProperty('--i', i));
    a.addEventListener('pointercancel', () => bar.style.setProperty('--i', at));
    bar.append(a); return a;
  });
  const more = items[4];
  more.onclick = (e) => { e.stopPropagation(); const l = document.querySelector('.links'); if (l) l.classList.toggle('open'); };
  addEventListener('click', (e) => {
    const l = document.querySelector('.links');
    if (l && !e.target.closest('.links, .burger, .tabbar')) l.classList.remove('open');
    if (!e.target.closest('.tabbar button')) bar.style.setProperty('--i', at);
  });
  document.body.append(bar);
  let last = scrollY;
  addEventListener('scroll', () => {
    const y = Math.max(0, scrollY);
    document.body.style.setProperty('--par', Math.min(y * .04, 70).toFixed(1));
    if (Math.abs(y - last) < 8) return;
    bar.classList.toggle('mini', y > last && y > 160); last = y;
  }, { passive: true });
}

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
  const logo = el('img'); logo.src = 'logo.png'; logo.alt = 'شعار المدرسة';
  brand.append(logo, el('span', '', settings.school.name));
  const links = el('div', 'links');
  NAV.forEach(([h, t]) => { const a = el('a', h === active ? 'on' : '', t); a.href = h; links.append(a); });
  const theme = el('button', 'icon-btn'); theme.setAttribute('aria-label', 'تبديل الوضع الليلي');
  const setIcon = () => (theme.textContent = document.documentElement.dataset.theme === 'dark' ? '☀' : '☾');
  setIcon();
  theme.onclick = () => {
    const n = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = n; try { localStorage.setItem('theme', n); } catch {} setIcon();
  };
  const acct = el('button', 'icon-btn'); acct.setAttribute('aria-label', 'الحساب');
  const burger = el('button', 'icon-btn burger', '☰'); burger.setAttribute('aria-label', 'القائمة');
  burger.onclick = () => links.classList.toggle('open');
  links.onclick = (e) => { if (e.target.tagName === 'A') links.classList.remove('open'); };
  nav.append(brand, links, theme, acct, burger);
  wrap.append(nav);
  document.body.prepend(wrap);
  liquidLens(nav);
  mountTabbar(active);
  liquidTouch();
  document.querySelectorAll('.searchbar.glass, .seg.glass, .tabbar').forEach(liquidLens);

  const paintAcct = async () => {
    acct.textContent = ''; const u = await currentUser();
    if (!u) { acct.textContent = '👤'; acct.title = 'تسجيل الدخول'; return; }
    const p = await myProfile();
    if (p && p.avatar_url) { const i = el('img'); i.src = p.avatar_url; acct.append(i); } else acct.textContent = initial((p && p.name) || u.email);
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

  const up = el('button', 'up', '↑'); up.setAttribute('aria-label', 'للأعلى'); document.body.append(up);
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
export function makeModal(title, sub) {
  const m = el('div', 'modal'), s = el('div', 'sheet glass'), x = el('button', 'x', '✕');
  x.setAttribute('aria-label', 'إغلاق');
  const h = el('h3', '', title); s.append(x, h);
  if (sub) s.append(el('p', 'sub', sub));
  m.append(s); document.body.append(m);
  const close = () => { m.classList.remove('on'); document.body.style.overflow = ''; m.dispatchEvent(new Event('closed')); };
  x.onclick = close; m.onclick = (e) => { if (e.target === m) close(); };
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && m.classList.contains('on')) close(); });
  const open = () => { m.classList.add('on'); document.body.style.overflow = 'hidden'; };
  return { m, s, h, open, close };
}

// ---------- تسجيل الدخول وإنشاء حساب (بيظهر لما تحتاجه بس) ----------
const AUTH_ERR = {
  'Invalid login credentials': 'الإيميل أو كلمة المرور غلط',
  'User already registered': 'الإيميل ده مسجل قبل كده، جرّب تسجيل الدخول',
  'Email not confirmed': 'لازم تأكد الإيميل الأول من الرسالة اللي وصلتلك'
};
const authMsg = (e) => AUTH_ERR[e.message] || (/at least 6/.test(e.message) ? 'كلمة المرور لازم تكون 6 حروف على الأقل' : /valid email|invalid format/i.test(e.message) ? 'الإيميل مكتوب غلط' : /rate limit/i.test(e.message) ? 'محاولات كتير، جرّب بعد شوية' : 'حصل خطأ: ' + (e.message || e));

let authUI = null, authUI_showReset = null;
export function openAuth(reason) {
  if (!configured) { toast('الموقع لسه مش مربوط بقاعدة البيانات'); return Promise.resolve(null); }
  return new Promise((resolve) => {
    if (!authUI) {
      const M = makeModal('أهلاً بيك');
      const tabs = el('div', 'auth-tabs'), tIn = el('button', 'on', 'تسجيل الدخول'), tUp = el('button', '', 'إنشاء حساب');
      tabs.append(tIn, tUp);
      const form = el('form', 'auth-form'); form.noValidate = true;
      const lName = el('label', '', 'الاسم'), name = el('input'); name.placeholder = 'اسمك اللي هيظهر في التعليقات'; name.maxLength = 60; name.autocomplete = 'name';
      const lMail = el('label', '', 'الإيميل'), mail = el('input'); mail.type = 'email'; mail.dir = 'ltr'; mail.autocomplete = 'email';
      const lPw = el('label', '', 'كلمة المرور'), pw = el('input'); pw.type = 'password'; pw.dir = 'ltr'; pw.minLength = 6;
      const lAv = el('label', '', 'صورتك الشخصية (اختياري)'), av = el('input'); av.type = 'file'; av.accept = 'image/*';
      const msg = el('div', 'msg'), go = el('button', 'btn clay', 'دخول'); go.type = 'submit';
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
      const rMsg = el('div', 'msg'), rBack = el('button', 'linkbtn', '‹ الرجوع لتسجيل الدخول'); rBack.type = 'button';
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
      const setMode = (m) => {
        authUI.mode = m; tIn.classList.toggle('on', m === 'in'); tUp.classList.toggle('on', m === 'up');
        [lName, name, lAv, av].forEach((x) => (x.hidden = m === 'in')); forgot.hidden = m !== 'in'; go.textContent = m === 'in' ? 'دخول' : 'إنشاء الحساب'; msg.textContent = '';
        pw.autocomplete = m === 'in' ? 'current-password' : 'new-password';
      };
      authUI.setMode = setMode; tIn.type = tUp.type = 'button';
      tIn.onclick = () => setMode('in'); tUp.onclick = () => setMode('up');
      M.m.addEventListener('closed', () => { if (authUI.done) { const d = authUI.done; authUI.done = null; d(null); } });
      form.onsubmit = async (e) => {
        e.preventDefault(); msg.className = 'msg'; msg.textContent = ''; go.disabled = true;
        try {
          const email = mail.value.trim(), password = pw.value;
          if (!email || !password) throw new Error('invalid format');
          let user;
          if (authUI.mode === 'in') {
            const { data, error } = await signIn(email, password); if (error) throw error; user = data.user;
          } else {
            const nm = name.value.trim(); if (!nm) { msg.textContent = 'اكتب اسمك'; return; }
            const { data, error } = await signUp(email, password, nm); if (error) throw error;
            user = data.user;
            if (!data.session) { msg.className = 'msg ok'; msg.textContent = 'اتبعتلك رسالة تأكيد على الإيميل. أكدها وبعدين سجّل دخول.'; return; }
            if (av.files[0]) { try { const up = await uploadFile(av.files[0], 'avatars/' + user.id, { max: 400, q: 0.8 }); await updateMyProfile({ avatar_url: up.url }); } catch (er) { console.warn(er); } }
          }
          window.dispatchEvent(new Event('profile-changed'));
          const d = authUI.done; authUI.done = null; M.close(); if (d) d(user);
        } catch (er) { msg.textContent = authMsg(er); } finally { go.disabled = false; }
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
    const msg = el('div', 'msg'), save = el('button', 'btn clay', 'حفظ'), out = el('button', 'btn glass-btn', 'تسجيل الخروج');
    wrap.append(pic, lName, name, lAv, av, msg, save);
    const pw = el('details', 'pwbox'), pws = el('summary', '', 'تغيير كلمة المرور'), np1 = el('input'), np2 = el('input'), pmsg = el('div', 'msg'), pgo = el('button', 'btn glass-btn', 'حفظ كلمة المرور الجديدة');
    [np1, np2].forEach((i) => { i.type = 'password'; i.dir = 'ltr'; i.autocomplete = 'new-password'; }); np1.placeholder = 'كلمة المرور الجديدة (6 حروف على الأقل)'; np2.placeholder = 'أعد كتابتها';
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
        if (av.files[0]) { const up = await uploadFile(av.files[0], 'avatars/' + u.id, { max: 400, q: 0.8 }); if (profUI.oldAvatar) removeFile(profUI.oldAvatar); patch.avatar_url = up.url; }
        await updateMyProfile(patch); av.value = ''; window.dispatchEvent(new Event('profile-changed'));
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
      const md = makeModal('🔴 خبر عاجل'); md.s.classList.add('urgent');
      md.s.append(el('p', 'urgent-txt', it.text));
      const row = el('div', 'urgent-btns');
      if (it.href) { const go = el('a', 'btn clay', 'اعرض الخبر'); go.href = it.href; go.onclick = () => { if (it.href.startsWith('posts.html') && /posts\.html$/.test(location.pathname)) { md.close(); } }; row.append(go); }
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
    const today = new Date().toISOString().slice(0, 10);
    const rows = (await list('announcements', (q) => q.eq('active', true).order('created_at', { ascending: false }))).filter((r) => r.text && (!r.ends_on || r.ends_on >= today));
    maybePopup(rows);
    if (!rows.length) return;
    const key = 'ann-' + rows.map((r) => r.id).join(',');
    try { if (sessionStorage.getItem(key)) return; } catch {}
    const bar = el('div', 'ann-bar'); bar.id = 'annBar'; bar.setAttribute('role', 'status');
    const icon = el('span', 'ann-ic', '📢'), txt = el('a', 'ann-txt'), x = el('button', 'ann-x', '✕'); x.setAttribute('aria-label', 'إغلاق');
    let i = 0;
    const paint = () => { const r = rows[i % rows.length]; txt.textContent = r.text; const lk = annLink(r); if (lk) { txt.href = lk; if (/^https?:/i.test(lk)) { txt.target = '_blank'; txt.rel = 'noopener'; } else { txt.removeAttribute('target'); } } else txt.removeAttribute('href'); };
    paint();
    if (rows.length > 1) setInterval(() => { i++; txt.classList.add('out'); setTimeout(() => { paint(); txt.classList.remove('out'); }, 250); }, 6000);
    x.onclick = () => { bar.remove(); try { sessionStorage.setItem(key, '1'); } catch {} };
    bar.append(icon, txt, x); document.body.prepend(bar);
  } catch (e) { /* الإعلان مش أساسي */ }
}

// ---------- معرض الصور (تكبير وتنقل) ----------
let lb = null;
export function openLightbox(items, start = 0) {
  if (!lb) {
    const root = el('div', 'lightbox'), img = el('img'), cap = el('p'), prev = el('button', 'nav-b prev', '›'), next = el('button', 'nav-b next', '‹'), cl = el('button', 'close', '✕');
    root.append(img, cap, prev, next, cl); document.body.append(root);
    lb = { root, img, cap, i: 0, items: [] };
    const show = (n) => { lb.i = (n + lb.items.length) % lb.items.length; const it = lb.items[lb.i]; img.src = it.url; cap.textContent = it.caption || ''; prev.hidden = next.hidden = lb.items.length < 2; };
    lb.show = show;
    prev.onclick = (e) => { e.stopPropagation(); show(lb.i - 1); }; next.onclick = (e) => { e.stopPropagation(); show(lb.i + 1); };
    const close = () => { root.classList.remove('on'); document.body.style.overflow = ''; };
    cl.onclick = close; root.onclick = (e) => { if (e.target === root) close(); };
    addEventListener('keydown', (e) => { if (!root.classList.contains('on')) return; if (e.key === 'Escape') close(); if (e.key === 'ArrowLeft') show(lb.i + 1); if (e.key === 'ArrowRight') show(lb.i - 1); });
    let sx = null;
    root.addEventListener('touchstart', (e) => (sx = e.touches[0].clientX), { passive: true });
    root.addEventListener('touchend', (e) => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 50) show(lb.i + (dx < 0 ? 1 : -1)); });
  }
  lb.items = items; lb.show(start); lb.root.classList.add('on'); document.body.style.overflow = 'hidden';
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
  const f = el('div', 'auth-form'), a = el('input'), b = el('input'), msg = el('div', 'msg'), go = el('button', 'btn clay', 'حفظ كلمة المرور');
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
