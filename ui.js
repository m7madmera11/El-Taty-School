import {
  configured, getSettings, currentUser, myProfile, onAuth, signIn, signUp, signOut, updateMyProfile, uploadFile, removeFile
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
  ['gallery.html', 'المعرض'], ['works.html', 'معرض أعمال الطلاب'], ['index.html#contact', 'تواصل معنا']
];

export async function mountChrome(active) {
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
  w.append(p1);
  if (settings.designers.length) w.append(el('p', '', 'تصميم وتطوير: ' + settings.designers.join(' ، ')));
  f.append(w); document.body.append(f);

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

let authUI = null;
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
      form.append(lName, name, lMail, mail, lPw, pw, lAv, av, msg, go);
      M.s.append(tabs, form);
      authUI = { M, tIn, tUp, name, mail, pw, av, msg, go, lName, lAv, mode: 'in', done: null };
      const setMode = (m) => {
        authUI.mode = m; tIn.classList.toggle('on', m === 'in'); tUp.classList.toggle('on', m === 'up');
        [lName, name, lAv, av].forEach((x) => (x.hidden = m === 'in')); go.textContent = m === 'in' ? 'دخول' : 'إنشاء الحساب'; msg.textContent = '';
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
    authUI.setMode('in'); authUI.done = resolve; authUI.M.open();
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
    wrap.append(pic, lName, name, lAv, av, msg, save, out); M.s.append(wrap);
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
