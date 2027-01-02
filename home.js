import { list, profilesMap, sb } from './db.js?v=5';
import { $, el, icon, labeled, mountChrome, makeModal, avatarEl, fmtDate, COLORS, observeReveal } from './ui.js?v=10';

const ICONS = ['ع', 'E', 'F', '⚗', 'ت', '∑', '‹›', 'ف'];
const key = (s) => (s || '').replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, '').replace(/^ال/, '');

(async () => {
  const S = await mountChrome('index.html');
  const [mgmt, subjects, teachers, files, news, albums, posts] = await Promise.all([
    list('management', (q) => q.order('sort')), list('subjects', (q) => q.order('sort')), list('teachers', (q) => q.order('sort')),
    list('teacher_files', (q) => q.order('sort')), list('news', (q) => q.order('date', { ascending: false }).limit(6)),
    list('albums', (q) => q.eq('kind', 'library').order('sort')),
    list('posts', (q) => q.order('pinned', { ascending: false }).order('created_at', { ascending: false }).limit(3))
  ]);

  // ---- الهيرو
  const s = S.school;
  $('#district').textContent = s.district; $('#district').hidden = !s.district;
  const h = $('#heroTitle');
  const m = /^(مدرسة\s+الشهيد)\s+(.+?)\s+(الثانوية|الإعدادية|الابتدائية)$/.exec(s.name);
  if (m) h.append(m[1], el('br'), Object.assign(el('em'), { textContent: m[2] }), el('br'), m[3]); else h.textContent = s.name;
  $('#slogan').textContent = s.slogan;
  if (S.heroImage) $('#heroBg').style.backgroundImage = `url("${S.heroImage}")`;
  document.title = s.name;

  // ---- الإحصائيات المتحركة
  const st = $('#stats');
  [['students', 'طالب وطالبة', ''], ['teachers', 'معلم', ''], ['classes', 'فصل دراسي', ''], ['years', 'سنة خبرة', ''], ['success', 'نسبة النجاح', '%']].forEach(([k, label, suf]) => {
    const v = S.stats[k]; if (!v) return;
    const c = el('div', 'stat glass reveal'), b = el('b', '', v + suf); c.append(b, el('span', '', label)); st.append(c);
    const n = parseInt(v, 10);
    if (!isNaN(n) && String(n) === v.trim()) {
      b.textContent = '0' + suf;
      const io = new IntersectionObserver((es) => { if (!es[0].isIntersecting) return; io.disconnect(); const t0 = performance.now(); const tick = (t) => { const p = Math.min(1, (t - t0) / 1200); b.textContent = Math.round(n * (1 - Math.pow(1 - p, 3))) + suf; if (p < 1) requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
      io.observe(c);
    }
  });

  // ---- اختصارات
  const tiles = $('#tiles');
  [['news', 'المنشورات', 'posts.html'], ['star', 'لوحة الشرف', 'honor.html'], ['photo', 'المعرض', 'gallery.html'], ['spark', 'أعمال الطلاب', 'works.html'], ['cal', 'الجداول والتقويم', 'schedule.html'], ['cap', 'المواد والمعلمون', '#subjects'], ['help', 'أسئلة شائعة', 'faq.html'], ['user', 'الإدارة', '#management'], ['shelf', 'المكتبة', '#library'], ['phone', 'تواصل معنا', '#contact']].forEach(([ic, t, h2]) => {
    const a = el('a', 'tile glass reveal'); a.href = h2; const ib = el('i'); ib.append(icon(ic)); a.append(ib, el('span', '', t)); tiles.append(a);
  });

  // ---- أحدث المنشورات
  const lp = $('#latestPosts');
  const media = posts.length ? await list('post_media', (q) => q.in('post_id', posts.map((p) => p.id)).order('sort')) : [];
  if (!posts.length) lp.append(el('div', 'empty glass', 'لا توجد منشورات بعد'));
  posts.forEach((p) => {
    const a = el('a', 'album glass reveal'); a.href = 'posts.html#post-' + p.id;
    const img = media.find((x) => x.post_id === p.id && x.kind === 'image');
    const cover = el('div', 'cover'); if (img) { const i = el('img'); i.src = img.url; i.alt = ''; i.loading = 'lazy'; cover.append(i); } else cover.append(icon('news'));
    const info = el('div', 'info'); info.append(el('h3', '', p.title || 'منشور'), el('p', '', (p.body || '').slice(0, 110)), el('small', '', fmtDate(p.created_at)));
    a.append(cover, info); lp.append(a);
  });

  // ---- الأخبار
  const nl = $('#newsList');
  if (!news.length) nl.append(el('div', 'empty glass', 'لا توجد أخبار حالياً'));
  news.forEach((n) => { const c = el('article', 'news glass reveal'); c.append(el('time', '', fmtDate(n.date)), el('h3', '', n.title), el('p', '', n.body)); nl.append(c); });

  // ---- عن المدرسة
  $('#about1').textContent = s.about1; $('#about2').textContent = s.about2;
  if (s.founded) { $('#founded').hidden = false; $('#founded').textContent = 'تاريخ إنشاء المدرسة: ' + s.founded; }
  if (S.aboutImage) { $('#aboutPhoto').hidden = false; $('#aboutPhoto').firstElementChild.src = S.aboutImage; }

  // ---- الإدارة
  const pr = mgmt.find((x) => x.kind === 'principal');
  const pbox = $('#principal');
  if (pr && pr.name) {
    const c = el('div', 'principal glass reveal'), pic = el('div', 'pic');
    if (pr.photo_url) { const i = el('img'); i.src = pr.photo_url; i.alt = pr.name; pic.append(i); } else pic.textContent = pr.name.replace(/^(أ\.|أ\/|د\.)\s*/, '').charAt(0);
    const info = el('div'); info.append(el('span', 'chip', pr.role || 'مدير المدرسة'), el('h3', '', pr.name));
    if (pr.bio) info.append(el('p', '', pr.bio));
    if (pr.word) { info.append(Object.assign(el('h4', '', 'كلمة مدير المدرسة'), { style: 'margin-top:12px' }), el('blockquote', '', pr.word)); }
    if (pr.phone) { const t = labeled(el('a', 'btn glass-btn sm'), 'phone', pr.phone); t.href = 'tel:' + pr.phone.replace(/[^\d+]/g, ''); t.style.marginTop = '10px'; info.append(t); }
    c.append(pic, info); pbox.append(c);
  } else pbox.append(el('div', 'empty glass', 'سيتم إضافة بيانات مدير المدرسة قريباً'));
  const sl = $('#staffList');
  mgmt.filter((x) => x.kind === 'staff' && x.name).forEach((x) => {
    const c = el('div', 'person glass reveal'), b = el('div'); b.append(el('b', '', x.name));
    if (x.role) b.append(el('small', '', x.role)); if (x.bio) b.append(el('small', '', x.bio));
    if (x.phone) { const t = labeled(el('a', 'chip'), 'phone', x.phone); t.href = 'tel:' + x.phone.replace(/[^\d+]/g, ''); t.style.textDecoration = 'none'; b.append(t); }
    c.append(avatarEl(x.name, x.photo_url), b); sl.append(c);
  });

  // ---- المواد والمعلمون
  const sg = $('#subjectList');
  const modal = makeModal('', 'معلمو المادة');
  const tBox = el('div'); modal.s.append(tBox);
  subjects.forEach((sub, i) => {
    const b = el('button', 'subject glass reveal'), ic = el('i', '', ICONS[i % ICONS.length]); ic.style.background = COLORS[i % COLORS.length];
    b.append(ic, el('span', '', sub.name), el('em', '', '‹'));
    b.onclick = () => {
      modal.h.textContent = sub.name; tBox.textContent = '';
      const list_ = teachers.filter((t) => t.subject_id === sub.id && t.name);
      if (!list_.length) tBox.append(el('div', 'empty', 'لم يتم إضافة معلمي هذه المادة بعد'));
      list_.forEach((t, idx) => {
        const c = el('div', 't-card' + (idx === 0 ? ' first' : '')), top = el('div', 'top'), inf = el('div');
        inf.append(el('b', '', t.name)); if (idx === 0) inf.append(el('small', '', 'المعلم الأول للمادة')); if (t.grades) inf.append(el('small', '', 'يدرّس: ' + t.grades));
        top.append(avatarEl(t.name, t.photo_url), inf); c.append(top);
        if (t.bio) c.append(el('p', '', t.bio));
        const fs = files.filter((f) => f.teacher_id === t.id && f.url);
        if (fs.length) { const w = el('div', 'files'); fs.forEach((f) => { const a = el('a', '', (f.kind === 'pdf' ? '📄 ' : '🔗 ') + (f.title || 'ملف')); a.href = /^https?:\/\//i.test(f.url) ? f.url : '#'; a.target = '_blank'; a.rel = 'noopener noreferrer'; w.append(a); }); c.append(w); }
        tBox.append(c);
      });
      modal.open();
    };
    sg.append(b);
  });
  if (!subjects.length) sg.append(el('div', 'empty glass', 'سيتم إضافة المواد قريباً'));
  if (S.portalUrl) { $('#portal').hidden = false; $('#portalLink').href = S.portalUrl; }

  // ---- المكتبة
  $('#libText').hidden = !S.libraryText; $('#libText').textContent = S.libraryText;
  const la = $('#libAlbums');
  const [galAl, works] = await Promise.all([list('albums', (q) => q.eq('kind', 'gallery').order('sort').limit(6)), list('works', (q) => q.order('sort').limit(6))]);
  const galPh = galAl.length ? await list('album_photos', (q) => q.in('album_id', galAl.map((a) => a.id)).order('sort')) : [];
  const ga = $('#galAlbums');
  if (!galAl.length) ga.append(el('div', 'empty glass', 'سيتم إضافة صور المعرض قريباً'));
  galAl.forEach((al) => {
    const ph = galPh.filter((p) => p.album_id === al.id), cv = al.cover_url || (ph[0] && ph[0].url);
    const a = el('a', 'album glass reveal'); a.href = 'gallery.html?a=' + al.id;
    const cover = el('div', 'cover'); if (cv) { const i = el('img'); i.src = cv; i.alt = ''; i.loading = 'lazy'; cover.append(i); } else cover.append(icon('photo'));
    const info = el('div', 'info'); info.append(el('h3', '', al.title || 'ألبوم'), el('small', '', ph.length + ' صورة'));
    a.append(cover, info); ga.append(a);
  });
  const wl = $('#worksList');
  if (!works.length) wl.append(el('div', 'empty glass', 'سيتم عرض أعمال الطلاب قريباً'));
  works.forEach((w) => {
    const a = el('a', 'album glass reveal'); a.href = 'works.html';
    const cover = el('div', 'cover'); if (w.image_url) { const i = el('img'); i.src = w.image_url; i.alt = w.title || ''; i.loading = 'lazy'; cover.append(i); } else cover.append(icon('spark'));
    const info = el('div', 'info'); info.append(el('h3', '', w.title || 'عمل'), el('small', '', [w.student_name, w.grade].filter(Boolean).join(' - ')));
    a.append(cover, info); wl.append(a);
  });
  if (!albums.length) la.append(el('div', 'empty glass', 'سيتم إضافة صور المكتبة قريباً'));
  const lphotos = albums.length ? await list('album_photos', (q) => q.in('album_id', albums.map((a) => a.id)).order('sort')) : [];
  albums.forEach((al) => {
    const ph = lphotos.filter((p) => p.album_id === al.id), cv = al.cover_url || (ph[0] && ph[0].url);
    const a = el('a', 'album glass reveal'); a.href = 'gallery.html?a=' + al.id;
    const cover = el('div', 'cover'); if (cv) { const i = el('img'); i.src = cv; i.alt = ''; i.loading = 'lazy'; cover.append(i); } else cover.append(icon('book'));
    const info = el('div', 'info'); info.append(el('h3', '', al.title || 'ألبوم')); if (al.description) info.append(el('p', '', al.description)); info.append(el('small', '', ph.length + ' صورة'));
    a.append(cover, info); la.append(a);
  });

  // ---- التواصل
  const c = S.contact, cc = $('#ccards');
  const card = (t, node) => { const x = el('div', 'ccard glass reveal'); x.append(el('small', '', t), node); cc.append(x); };
  if (c.address) { const w = el('div'); w.append(el('div', '', c.address)); if (c.mapLink) { const a = el('a', '', 'عرض على الخريطة'); a.href = c.mapLink; a.target = '_blank'; a.rel = 'noopener'; a.style.color = 'var(--clay-2)'; w.append(a); } card('العنوان', w); }
  if (c.phone) { const a = el('a', 'num', c.phone); a.href = 'tel:' + c.phone.replace(/[^\d+]/g, ''); card('الهاتف', a); }
  if (c.facebook) { const a = el('a', '', 'زيارة صفحتنا على فيسبوك'); a.href = c.facebook; a.target = '_blank'; a.rel = 'noopener'; a.style.color = 'var(--clay-2)'; card('فيسبوك', a); }
  const wa = [['waParents', 'جروب أولياء الأمور'], ['waBoys', 'جروب الطلاب (بنين)'], ['waGirls', 'جروب الطالبات (بنات)']].filter(([k]) => c[k]);
  if (wa.length) { const w = el('div', 'wa'); wa.forEach(([k, l]) => { const a = el('a', '', l); a.href = c[k]; a.target = '_blank'; a.rel = 'noopener'; w.append(a); }); card('جروبات واتساب', w); }
  $('#mapBox').hidden = !c.mapEmbed; if (c.mapEmbed) $('#mapFrame').src = c.mapEmbed;

  // ---- نموذج التواصل
  const form = $('#cform');
  if (form) form.onsubmit = async (e) => {
    e.preventDefault();
    const st = $('#cfStatus'), btn = $('#cfSend'), name = $('#cfName').value.trim(), msg = $('#cfMsg').value.trim();
    st.className = 'msg';
    if ($('#cfHp').value) return; // سبام (بوت)
    if (!name || !msg) { st.textContent = 'اكتب اسمك والرسالة'; return; }
    let last = 0; try { last = +localStorage.getItem('cf-last') || 0; } catch {}
    if (Date.now() - last < 60000) { st.textContent = 'استنى دقيقة قبل ما تبعت رسالة تانية'; return; }
    if (!sb) { st.textContent = 'الموقع مش مربوط بقاعدة البيانات'; return; }
    btn.disabled = true; st.textContent = 'جاري الإرسال...';
    const { error } = await sb.from('contact_messages').insert({ name: name.slice(0, 80), contact: $('#cfContact').value.trim().slice(0, 120), message: msg.slice(0, 2000), kind: $('#cfKind').value });
    btn.disabled = false;
    if (error) { st.textContent = /too many/i.test(error.message) ? 'في ضغط على الرسائل دلوقتي، جرّب بعد شوية' : 'تعذّر الإرسال، جرّب تاني'; return; }
    try { localStorage.setItem('cf-last', String(Date.now())); } catch {}
    form.reset(); st.className = 'msg ok'; st.textContent = 'وصلت رسالتك، شكراً لك. هنرد عليك لو سبت وسيلة تواصل.';
  };

  observeReveal();
})();
