import { sb, list, insert, update, remove, profilesMap, currentUser, myProfile, onAuth, youtubeId } from './db.js?v=5';
import { $, el, icon, labeled, mountChrome, avatarEl, fmtTime, openLightbox, requireLogin, toast, makeModal, observeReveal } from './ui.js?v=10';
const pickerSet = new Set();
document.addEventListener('click', (e) => { pickerSet.forEach((p) => { if (!p.wrap.isConnected) pickerSet.delete(p); else if (!p.wrap.contains(e.target)) p.picker.classList.remove('on'); }); });
document.querySelector('.sb-ic')?.append(icon('search')); { const cq = document.getElementById('clearQ'); if (cq) { cq.textContent = ''; cq.append(icon('close')); } }

const PAGE = 10;
const RX = [['like', '👍', 'أعجبني'], ['love', '❤️', 'أحببته'], ['haha', '😂', 'هاهاها'], ['wow', '😮', 'واو'], ['sad', '😢', 'أحزنني'], ['angry', '😡', 'أغضبني']];
const RXMAP = Object.fromEntries(RX.map(([k, e, l]) => [k, { e, l }]));
const https = (u) => /^https:\/\//i.test(u || '');

let loadTok = 0;
let S, me = null, offset = 0, schoolName = '', term = '', cat = '', dFrom = '', dTo = '';
const CATS = [['news', 'أخبار المدرسة'], ['announcement', 'إعلانات'], ['activity', 'أنشطة'], ['contest', 'مسابقات'], ['alert', 'تنبيهات مهمة']];
const CATMAP = Object.fromEntries(CATS);
const POSTS = {};          // id -> {post, media, reactions, comments (null=لسه ما اتحملتش), ccount, author, refs}
const isEditor = () => !!me && (me.role === 'admin' || me.role === 'editor') && !me.banned;

async function loadMe() { me = await myProfile(); }

(async () => {
  S = await mountChrome('posts.html'); schoolName = S.school.name;
  await loadMe();
  buildFilters();
  await loadPage();
  const wanted = (location.hash.match(/^#post-([\w-]+)/) || [])[1];
  if (wanted) setTimeout(() => showPost(wanted), 100);
  addEventListener('hashchange', () => { const w = (location.hash.match(/^#post-([\w-]+)/) || [])[1]; if (w) showPost(w); });
  $('#more').onclick = loadPage;
  const qi = $('#q'); let tm = null;
  const run = () => {
    const v = qi.value.trim().replace(/[,()*%\\"']/g, ' ').replace(/\s+/g, ' ').trim();
    if (v === term) return;
    term = v; $('#clearQ').hidden = !term; reload();
  };
  qi.oninput = () => { clearTimeout(tm); tm = setTimeout(run, 350); };
  qi.form.onsubmit = (e) => { e.preventDefault(); clearTimeout(tm); run(); };
  $('#clearQ').onclick = () => { qi.value = ''; run(); qi.focus(); };
  onAuth(async () => { await loadMe(); Object.values(POSTS).forEach((P) => { paintReactions(P); if (P.comments) paintComments(P); }); });
  observeReveal();
})();

function reload() {
  offset = 0; $('#feed').textContent = ''; $('#more').hidden = true;
  Object.keys(POSTS).forEach((k) => delete POSTS[k]); loadPage();
}
function buildFilters() {
  const box = $('#cats');
  [['', 'الكل'], ...CATS].forEach(([v, t]) => { const b = el('button', v === cat ? 'on' : '', t); b.type = 'button'; b.dataset.v = v; b.onclick = () => { cat = v; [...box.children].forEach((x) => x.classList.toggle('on', x.dataset.v === v)); reload(); }; box.append(b); });
  const sync = () => { $('#dClear').hidden = !(dFrom || dTo); reload(); };
  $('#dFrom').onchange = (e) => { dFrom = e.target.value; sync(); };
  $('#dTo').onchange = (e) => { dTo = e.target.value; sync(); };
  $('#dClear').onclick = () => { dFrom = dTo = ''; $('#dFrom').value = $('#dTo').value = ''; sync(); };
}
// بيعرض منشور معيّن (من رابط أو من المنشورات ذات الصلة) حتى لو مش في الصفحة الحالية
async function showPost(id) {
  if (!POSTS[id]) {
    const one = await list('posts', (q) => q.eq('id', id));
    if (!one[0]) { toast('المنشور غير موجود'); return; }
    const frag = await buildPosts(one); frag.forEach((n) => $('#feed').prepend(n));
  }
  if (POSTS[id]) POSTS[id].refs.root.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

async function loadPage() {
  const my = ++loadTok, t = term;
  const rows = await list('posts', (q) => { if (cat) q = q.eq('category', cat); if (dFrom) q = q.gte('created_at', dFrom + 'T00:00:00'); if (dTo) q = q.lte('created_at', dTo + 'T23:59:59'); if (t) q = q.or(['title', 'topic', 'body'].map((c) => c + '.ilike.*' + t + '*').join(',')); return q.order('pinned', { ascending: false }).order('created_at', { ascending: false }).range(offset, offset + PAGE - 1); });
  if (my !== loadTok) return;
  const first = offset === 0;
  offset += rows.length;
  const nodes = await buildPosts(rows);
  if (my !== loadTok) return;
  const feed = $('#feed');
  if (!rows.length && first) feed.append(el('div', 'empty glass', (t || cat || dFrom || dTo) ? 'لا توجد منشورات مطابقة' : 'لا توجد منشورات بعد'));
  nodes.forEach((n) => feed.append(n));
  $('#more').hidden = rows.length < PAGE;
  observeReveal(feed);
}

async function buildPosts(rows) {
  if (!rows.length) return [];
  const ids = rows.map((p) => p.id);
  const [media, reactions, comments, authors] = await Promise.all([
    list('post_media', (q) => q.in('post_id', ids).order('sort')),
    list('reactions', (q) => q.in('post_id', ids)),
    list('comments', (q) => q.in('post_id', ids)),
    profilesMap(rows.map((p) => p.author_id))
  ]);
  return rows.map((p) => {
    const P = POSTS[p.id] = { post: p, media: media.filter((m) => m.post_id === p.id), reactions: reactions.filter((r) => r.post_id === p.id), comments: null, ccount: comments.filter((c) => c.post_id === p.id).length, author: authors[p.author_id], refs: {} };
    return renderPost(P);
  });
}

// ---------- شكل المنشور ----------
function renderPost(P) {
  const p = P.post, R = P.refs;
  const root = el('article', 'post glass reveal'); root.id = 'post-' + p.id; R.root = root;

  const h = el('div', 'post-h');
  const av = P.author ? avatarEl(P.author.name, P.author.avatar_url) : (() => { const a = el('div', 'avatar'); const i = el('img'); i.onerror = () => { i.onerror = null; i.src = 'logo.png'; }; i.src = 'logo-256.png'; i.alt = ''; a.append(i); return a; })();
  const who = el('div'); who.append(el('b', '', (P.author && P.author.name) || schoolName), el('small', '', fmtTime(p.created_at)));
  if (p.updated_at && new Date(p.updated_at) - new Date(p.created_at) > 120000) who.append(el('small', 'upd', 'آخر تحديث: ' + fmtTime(p.updated_at)));
  h.append(av, who); if (p.pinned) h.append(labeled(el('span', 'pin'), 'pin', 'مثبّت'));
  root.append(h);

  const b = el('div', 'post-b');
  if (CATMAP[p.category]) b.append(el('span', 'chip cat cat-' + p.category, CATMAP[p.category]));
  if (p.topic) b.append(el('span', 'chip topic', p.topic));
  if (p.title) b.append(el('h3', '', p.title));
  if (p.body) b.append(el('p', '', p.body));
  root.append(b);

  const imgs = P.media.filter((m) => m.kind === 'image' && https(m.url));
  if (imgs.length) {
    const g = el('div', 'media m' + Math.min(imgs.length, 4)), items = imgs.map((m) => ({ url: m.url, caption: p.title }));
    imgs.slice(0, 4).forEach((m, i) => {
      const btn = el('button'), im = el('img'); im.src = m.url; im.alt = p.title || ''; im.loading = 'lazy'; btn.append(im);
      if (i === 3 && imgs.length > 4) btn.append(el('div', 'more', '+' + (imgs.length - 4)));
      btn.onclick = () => openLightbox(items, i); g.append(btn);
    });
    root.append(g);
  }
  P.media.filter((m) => m.kind !== 'image' && https(m.url)).forEach((m) => {
    const w = el('div', 'media m1'), v = el('div', 'vid');
    if (m.kind === 'youtube') { const id = youtubeId(m.url); if (!id) return; const f = el('iframe'); f.src = 'https://www.youtube-nocookie.com/embed/' + id; f.loading = 'lazy'; f.allowFullscreen = true; f.title = p.title || 'فيديو'; f.allow = 'accelerometer; encrypted-media; picture-in-picture'; v.append(f); }
    else { const vi = el('video'); vi.src = m.url; vi.controls = true; vi.preload = 'metadata'; vi.playsInline = true; v.append(vi); }
    w.append(v); root.append(w);
  });

  const counts = el('div', 'counts'), rx = el('button', 'rx'); rx.style.cssText = 'background:none;border:0;display:inline-flex;align-items:center;gap:10px;color:inherit';
  const cm = el('button', 'cm'); counts.append(rx, cm); root.append(counts);
  R.rx = rx; R.cm = cm;
  rx.onclick = () => showReactors(P);
  cm.onclick = () => toggleComments(P);

  const acts = el('div', 'actions'), wrap = el('div', 'react-wrap'), btn = el('button', 'act'), picker = el('div', 'picker glass');
  R.btn = btn; R.picker = picker;
  RX.forEach(([k, e, l]) => { const o = el('button', '', e); o.title = l; o.setAttribute('aria-label', l); o.onclick = (ev) => { ev.stopPropagation(); picker.classList.remove('on'); const mine = myReaction(P); react(P, mine && mine.type === k ? null : k); }; picker.append(o); });
  wrap.append(picker, btn);
  // نقرة واحدة = إعجاب / إلغاء، ضغطة مطولة أو تمرير الماوس = كل التفاعلات
  let lp = null, long = false, hov = null;
  btn.addEventListener('touchstart', () => { long = false; lp = setTimeout(() => { long = true; picker.classList.add('on'); }, 420); }, { passive: true });
  ['touchend', 'touchmove', 'touchcancel'].forEach((ev) => btn.addEventListener(ev, () => clearTimeout(lp), { passive: true }));
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
  btn.onclick = () => { if (long) { long = false; return; } const mine = myReaction(P); react(P, mine ? null : 'like'); };
  wrap.addEventListener('mouseenter', () => { if (matchMedia('(hover:hover)').matches) hov = setTimeout(() => picker.classList.add('on'), 350); });
  wrap.addEventListener('mouseleave', () => { clearTimeout(hov); picker.classList.remove('on'); });
  pickerSet.add({ wrap, picker });

  const cb = labeled(el('button', 'act'), 'chat', 'تعليق'); cb.onclick = () => toggleComments(P, true);
  const sh = labeled(el('button', 'act'), 'share', 'مشاركة'); sh.onclick = () => share(P);
  acts.append(wrap, cb, sh); root.append(acts);

  const box = el('div', 'comments'); box.hidden = true; R.box = box; root.append(box);
  paintReactions(P);
  const rel = el('details', 'related'); rel.append(el('summary', '', 'منشورات ذات صلة'));
  const relBox = el('div', 'rel-list'); rel.append(relBox); let relLoaded = false;
  rel.addEventListener('toggle', async () => {
    if (!rel.open || relLoaded) return; relLoaded = true; relBox.textContent = 'جاري التحميل...';
    const rows = await list('posts', (q) => q.eq('category', p.category || 'news').neq('id', p.id).order('created_at', { ascending: false }).limit(3));
    relBox.textContent = '';
    if (!rows.length) relBox.append(el('small', '', 'لا توجد منشورات ذات صلة'));
    rows.forEach((r) => { const a = el('a', '', r.title || r.topic || 'منشور'); a.href = 'posts.html#post-' + r.id; a.onclick = (e) => { e.preventDefault(); history.replaceState(null, '', '#post-' + r.id); showPost(r.id); }; relBox.append(a); });
  });
  root.append(rel);
  return root;
}

// ---------- التفاعلات ----------
const myReaction = (P) => (me ? P.reactions.find((r) => r.user_id === me.id) : null);

function paintReactions(P) {
  const R = P.refs, mine = myReaction(P), counts = {};
  P.reactions.forEach((r) => (counts[r.type] = (counts[r.type] || 0) + 1));
  R.rx.textContent = '';
  const top = RX.filter(([k]) => counts[k]).sort((a, b) => counts[b[0]] - counts[a[0]]).slice(0, 3);
  if (top.length) {
    const g = el('span', 'rx'); top.forEach(([, e]) => g.append(el('span', '', e)));
    R.rx.append(g, el('span', '', String(P.reactions.length)));
    R.rx.title = RX.filter(([k]) => counts[k]).map(([k, e]) => e + ' ' + counts[k]).join('  ·  ');
  }
  R.rx.hidden = !top.length;
  R.cm.textContent = P.ccount ? P.ccount + ' تعليق' : '';
  R.btn.className = 'act' + (mine ? ' mine r-' + mine.type : '');
  if (mine) R.btn.textContent = RXMAP[mine.type].e + ' ' + RXMAP[mine.type].l; else labeled(R.btn, 'like', 'إعجاب');
}

async function react(P, type) {
  const u = await requireLogin('سجّل دخولك عشان تتفاعل مع المنشور');
  if (!u) return;
  if (!me || me.id !== u.id) await loadMe();
  const before = P.reactions.slice(), mine = myReaction(P);
  P.reactions = P.reactions.filter((r) => r.user_id !== u.id);
  if (type) P.reactions.push({ post_id: P.post.id, user_id: u.id, type });
  paintReactions(P);
  try {
    if (type) { const { error } = await sb.from('reactions').upsert({ post_id: P.post.id, user_id: u.id, type }, { onConflict: 'post_id,user_id' }); if (error) throw error; }
    else if (mine) { const { error } = await sb.from('reactions').delete().eq('post_id', P.post.id).eq('user_id', u.id); if (error) throw error; }
  } catch (e) { P.reactions = before; paintReactions(P); toast(me && me.banned ? 'حسابك محظور من التفاعل' : 'تعذّر حفظ التفاعل'); }
}

async function showReactors(P) {
  const M = makeModal('التفاعلات');
  const box = el('div'); M.s.append(box); M.open(); M.m.addEventListener('closed', () => M.m.remove());
  const names = await profilesMap(P.reactions.map((r) => r.user_id));
  RX.forEach(([k, e, l]) => {
    const rows = P.reactions.filter((r) => r.type === k); if (!rows.length) return;
    const sec = el('div', 't-card'); sec.append(el('b', '', `${e} ${l} (${rows.length})`));
    const ul = el('p', '', rows.map((r) => (names[r.user_id] && names[r.user_id].name) || 'مستخدم').join('، ')); sec.append(ul); box.append(sec);
  });
  if (!P.reactions.length) box.append(el('div', 'empty', 'لا توجد تفاعلات بعد'));
}

async function share(P) {
  const url = location.origin + location.pathname + '#post-' + P.post.id;
  try { if (navigator.share) { await navigator.share({ title: P.post.title || schoolName, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); toast('تم نسخ رابط المنشور'); } catch { prompt('انسخ الرابط:', url); }
}

// ---------- التعليقات ----------
async function toggleComments(P, forceOpen) {
  const R = P.refs;
  if (!R.box.hidden && !forceOpen) { R.box.hidden = true; return; }
  R.box.hidden = false;
  if (!P.comments) {
    R.box.textContent = 'جاري التحميل...';
    P.comments = await list('comments', (q) => q.eq('post_id', P.post.id).order('created_at'));
    P.profiles = await profilesMap(P.comments.map((c) => c.user_id));
    P.creact = P.comments.length ? await list('comment_reactions', (q) => q.in('comment_id', P.comments.map((c) => c.id))) : [];
  }
  paintComments(P);
}

function paintComments(P) {
  const R = P.refs, box = R.box; box.textContent = '';
  const roots = P.comments.filter((c) => !c.parent_id), kids = (id) => P.comments.filter((c) => c.parent_id === id);
  const tree = el('div');
  const node = (c, isReply) => {
    const pr = P.profiles[c.user_id] || { name: 'مستخدم' }, w = el('div'), row = el('div', 'cm-item');
    const bub = el('div', 'cm-bubble'); bub.append(el('b', '', pr.name), el('p', '', c.body));
    if (c.edited_at) bub.append(el('small', '', '(معدّل)'));
    const col = el('div'); col.style.minWidth = 0; col.append(bub);
    const tools = el('div', 'cm-tools'); tools.append(el('span', '', fmtTime(c.created_at)));
    const own = me && me.id === c.user_id;
    tools.append(commentReact(P, c));
    const rep = el('button', '', 'رد'); rep.onclick = () => replyForm(P, c.parent_id || c.id, w, pr.name); tools.append(rep);
    if (own) { const ed = el('button', '', 'تعديل'); ed.onclick = () => editComment(P, c, bub); tools.append(ed); }
    if (own || isEditor()) { const de = el('button', '', 'حذف'); de.onclick = () => delComment(P, c); tools.append(de); }
    if (!own) { const rp = el('button', '', 'إبلاغ'); rp.onclick = () => report(c); tools.append(rp); }
    col.append(tools); row.append(avatarEl(pr.name, pr.avatar_url), col); w.append(row);
    if (!isReply) { const rs = el('div', 'replies'); kids(c.id).forEach((k) => rs.append(node(k, true))); w.append(rs); }
    return w;
  };
  roots.forEach((c) => tree.append(node(c, false)));
  box.append(tree);
  const form = el('div', 'cm-form'), ta = el('textarea'); ta.placeholder = 'اكتب تعليقاً...'; ta.maxLength = 1000; ta.rows = 1;
  const send = el('button', 'btn clay sm', 'نشر');
  const go = async () => { const v = ta.value.trim(); if (!v) return; send.disabled = true; if (await addComment(P, v, null)) ta.value = ''; send.disabled = false; };
  send.onclick = go; ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) go(); });
  ta.addEventListener('focus', async () => { if (!me) { ta.blur(); const u = await requireLogin('سجّل دخولك عشان تكتب تعليق'); if (u) { await loadMe(); paintComments(P); setTimeout(() => R.box.querySelector('.cm-form textarea') && R.box.querySelector('.cm-form textarea').focus(), 50); } } });
  form.append(ta, send); box.append(form);
}

function replyForm(P, parentId, anchor, name) {
  const old = anchor.querySelector(':scope > .cm-form'); if (old) { old.remove(); return; }
  const form = el('div', 'cm-form'), ta = el('textarea'); ta.placeholder = 'الرد على ' + name; ta.maxLength = 1000; ta.rows = 1; form.style.marginInlineStart = '36px';
  const send = el('button', 'btn clay sm', 'رد');
  send.onclick = async () => { const v = ta.value.trim(); if (!v) return; send.disabled = true; await addComment(P, v, parentId); send.disabled = false; };
  form.append(ta, send); anchor.append(form); ta.focus();
}

async function addComment(P, body, parentId) {
  const u = await requireLogin('سجّل دخولك عشان تكتب تعليق');
  if (!u) return false;
  await loadMe();
  try {
    const row = await insert('comments', { post_id: P.post.id, user_id: u.id, parent_id: parentId, body: body.slice(0, 1000) });
    P.comments.push(row); P.profiles[u.id] = me || { name: 'أنا' }; P.ccount++;
    paintComments(P); paintReactions(P); return true;
  } catch (e) { toast(me && me.banned ? 'حسابك محظور من التعليق' : /too many/i.test((e && e.message) || '') ? 'بتعلّق بسرعة. استنى شوية وجرّب تاني' : /duplicate/i.test((e && e.message) || '') ? 'كتبت نفس التعليق قبل كده' : 'تعذّر نشر التعليق'); return false; }
}

function editComment(P, c, bub) {
  bub.textContent = '';
  const ta = el('textarea', 'field'); ta.value = c.body; ta.maxLength = 1000; ta.rows = 2;
  const save = el('button', 'btn clay sm', 'حفظ'), cancel = el('button', 'btn glass-btn sm', 'إلغاء'); const row = el('div'); row.style.cssText = 'display:flex;gap:6px;margin:6px 0'; row.append(save, cancel);
  bub.append(ta, row);
  cancel.onclick = () => paintComments(P);
  save.onclick = async () => {
    const v = ta.value.trim(); if (!v) return;
    try { const at = new Date().toISOString(); await update('comments', c.id, { body: v, edited_at: at }); c.body = v; c.edited_at = at; paintComments(P); } catch { toast('تعذّر التعديل'); }
  };
}

async function delComment(P, c) {
  if (!confirm('تحذف التعليق؟')) return;
  try {
    await remove('comments', c.id);
    const gone = new Set([c.id]); P.comments.forEach((x) => { if (x.parent_id === c.id) gone.add(x.id); });
    P.comments = P.comments.filter((x) => !gone.has(x.id)); P.ccount = Math.max(0, P.ccount - gone.size);
    paintComments(P); paintReactions(P);
  } catch { toast('تعذّر الحذف'); }
}

async function report(c) {
  const u = await requireLogin('سجّل دخولك عشان تبلّغ عن تعليق'); if (!u) return;
  const reason = prompt('سبب الإبلاغ؟ (اختياري)', ''); if (reason === null) return;
  try { await insert('reports', { comment_id: c.id, user_id: u.id, reason: reason.slice(0, 300) }); toast('وصلنا بلاغك، شكراً'); }
  catch (e) { toast(/duplicate|unique/i.test(e.message || '') ? 'أنت بلّغت عن التعليق ده قبل كده' : 'تعذّر إرسال البلاغ'); }
}

// ---------- تفاعلات التعليقات ----------
function commentReact(P, c) {
  const list_ = (P.creact || []).filter((r) => r.comment_id === c.id);
  const mine = me ? list_.find((r) => r.user_id === me.id) : null;
  const wrap = el('span', 'cm-react'), picker = el('div', 'picker glass'), btn = el('button', mine ? 'mine' : '', mine ? RXMAP[mine.type].e + ' ' + RXMAP[mine.type].l : 'أعجبني');
  RX.forEach(([k, e, l]) => { const o = el('button', '', e); o.title = l; o.onclick = (ev) => { ev.stopPropagation(); picker.classList.remove('on'); setCReact(P, c, mine && mine.type === k ? null : k); }; picker.append(o); });
  let lp = null, long = false, hov = null;
  btn.onclick = () => { if (long) { long = false; return; } setCReact(P, c, mine ? null : 'like'); };
  btn.addEventListener('touchstart', () => { long = false; lp = setTimeout(() => { long = true; picker.classList.add('on'); }, 420); }, { passive: true });
  ['touchend', 'touchmove', 'touchcancel'].forEach((ev) => btn.addEventListener(ev, () => clearTimeout(lp), { passive: true }));
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
  wrap.addEventListener('mouseenter', () => { if (matchMedia('(hover:hover)').matches) hov = setTimeout(() => picker.classList.add('on'), 350); });
  wrap.addEventListener('mouseleave', () => { clearTimeout(hov); picker.classList.remove('on'); });
  wrap.append(picker, btn);
  if (list_.length) {
    const cnt = {}; list_.forEach((r) => (cnt[r.type] = (cnt[r.type] || 0) + 1));
    const top = RX.filter(([k]) => cnt[k]).sort((a, b) => cnt[b[0]] - cnt[a[0]]).slice(0, 3).map(([, e]) => e).join('');
    const badge = el('span', 'cm-count', top + ' ' + list_.length); badge.title = RX.filter(([k]) => cnt[k]).map(([k, e]) => e + ' ' + cnt[k]).join('  ·  '); wrap.append(badge);
  }
  return wrap;
}

async function setCReact(P, c, type) {
  const u = await requireLogin('سجّل دخولك عشان تتفاعل مع التعليق');
  if (!u) return;
  if (!me || me.id !== u.id) await loadMe();
  const before = (P.creact || []).slice();
  P.creact = (P.creact || []).filter((r) => !(r.comment_id === c.id && r.user_id === u.id));
  if (type) P.creact.push({ comment_id: c.id, user_id: u.id, type });
  paintComments(P);
  try {
    if (type) { const { error } = await sb.from('comment_reactions').upsert({ comment_id: c.id, user_id: u.id, type }, { onConflict: 'comment_id,user_id' }); if (error) throw error; }
    else { const { error } = await sb.from('comment_reactions').delete().eq('comment_id', c.id).eq('user_id', u.id); if (error) throw error; }
  } catch (e) { P.creact = before; paintComments(P); toast(me && me.banned ? 'حسابك محظور من التفاعل' : 'تعذّر حفظ التفاعل (هل شغّلت update-2.sql؟)'); }
}
