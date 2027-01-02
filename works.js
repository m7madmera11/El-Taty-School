import { list, listStrict, sb, currentUser, uploadFile, uploadPrivate, removeImageRef, showUrl, imagesOf } from './db.js?v=6';
import { $, el, icon, labeled, mountChrome, makeModal, observeReveal, requireLogin, toast } from './ui.js?v=10';

export const CATS = [['tech', 'البرمجة والتكنولوجيا'], ['art', 'الرسم والفنون'], ['science', 'الأبحاث العلمية'], ['innovation', 'الابتكارات'], ['literature', 'الأعمال الأدبية']];
const CATMAP = Object.fromEntries(CATS);

const PAGE = 12;
(async () => {
  await mountChrome('works.html');
  if (!sb) { const b0 = $('#works'); if (b0) b0.append(el('div', 'empty glass', 'سيتم عرض أعمال الطلاب قريباً')); return; }
  // عدّاد الإعجابات: من الداتابيز مباشرة (RPC). لو مش متاح نرجع للطريقة القديمة
  const count = {};
  const loadCounts = async () => {
    try { const { data, error } = await sb.rpc('work_like_counts'); if (!error && Array.isArray(data)) { data.forEach((r) => { count[r.work_id] = Number(r.likes) || 0; }); return; } } catch (e) { /* نكمل */ }
    (await list('work_likes', (q) => q)).forEach((l) => { count[l.work_id] = (count[l.work_id] || 0) + 1; });
  };
  let cat = '', year = '', q = '', works = [], done = false, gen = 0, inflight = null;
  const [, yearRows] = await Promise.all([loadCounts(), sb.from('works').select('school_year')]);
  const years = [...new Set(((yearRows && yearRows.data) || []).map((w) => w.school_year).filter(Boolean))].sort().reverse();
  const norm = (x) => (x || '').toString().toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');
  const box = $('#works');
  const more = el('button', 'btn glass-btn', 'عرض المزيد'); more.type = 'button'; more.hidden = true;
  box.after(more);

  // gen: بيتزوّد مع كل reset عشان أي طلب قديم يتجاهل نتيجته. fetchPage بترجّع true لو نجح الطلب وما اتلغاش
  const fetchPage = () => {
    if (done) return Promise.resolve(true);
    if (inflight) return inflight;
    const my = gen; more.disabled = true;
    const p = (async () => {
      const from = works.length;
      const { rows, error } = await listStrict('works', (qq) => { qq = qq.order('created_at', { ascending: false }).order('id'); if (cat) qq = qq.eq('category', cat); if (year) qq = qq.eq('school_year', year); return qq.range(from, from + PAGE - 1); });
      if (my !== gen) return false;
      if (error) { toast('تعذّر التحميل، حاول تاني'); return false; }
      works = works.concat(rows); if (rows.length < PAGE) done = true;
      return true;
    })().finally(() => { if (inflight === p) inflight = null; if (my === gen) more.disabled = false; });
    inflight = p;
    return p;
  };
  const loadAll = async () => {
    const my = gen; let guard = 0;
    while (!done && guard++ < 40) { const ok = await fetchPage(); if (my !== gen || !ok) return false; }
    return true;
  };
  const reset = async () => {
    const my = ++gen; works = []; done = false; inflight = null; more.disabled = false;
    await fetchPage(); if (my !== gen) return;
    if (q) { await loadAll(); if (my !== gen) return; }
    draw();
  };

  const draw = () => {
    box.textContent = '';
    const rows = works.filter((w) => !q || norm([w.title, w.description, w.show_name ? w.student_name : '', w.grade].join(' ')).includes(norm(q)));
    if (!rows.length) box.append(el('div', 'empty glass', works.length || cat || year || q ? 'لا توجد أعمال مطابقة' : 'سيتم عرض أعمال الطلاب قريباً'));
    rows.forEach((w) => {
      const c = el('a', 'work glass reveal'); c.href = 'work.html?id=' + encodeURIComponent(w.id);
      const img = el('div', 'img'), imgs = imagesOf(w);
      if (imgs[0]) { const i = el('img'); i.alt = w.title || ''; i.loading = 'lazy'; img.append(i); showUrl(imgs[0]).then((u) => { if (u) i.src = u; else i.remove(); }); }
      if (imgs.length > 1) img.append(labeled(el('span', 'multi'), 'photo', String(imgs.length)));
      const info = el('div', 'info'); info.append(el('h3', '', w.title || 'عمل'));
      const who = [w.show_name ? w.student_name : '', w.grade].filter(Boolean).join(' - ');
      if (who) info.append(el('small', '', who));
      const meta = el('div', 'wmeta');
      meta.append(el('span', 'chip', CATMAP[w.category] || ''), labeled(el('span', 'wlikes'), 'heart', String(count[w.id] || 0)));
      if (w.status === 'pending') meta.append(el('span', 'chip warn', 'بانتظار المراجعة'));
      if (w.status === 'rejected') meta.append(el('span', 'chip warn', 'مرفوض'));
      info.append(meta); c.append(img, info); box.append(c);
    });
    more.hidden = done;
    observeReveal(box);
  };
  more.onclick = async () => { const my = gen; await fetchPage(); if (my === gen) draw(); };

  const cats = $('#wcats');
  [['', 'كل المجالات'], ...CATS].forEach(([v, t]) => { const b = el('button', v === cat ? 'on' : '', t); b.type = 'button'; b.dataset.v = v; b.onclick = () => { cat = v; [...cats.children].forEach((x) => x.classList.toggle('on', x.dataset.v === v)); reset(); }; cats.append(b); });
  if (years.length) { const ys = $('#wYear'); ys.hidden = false; [['', 'كل السنوات'], ...years.map((y) => [y, y])].forEach(([v, t]) => { const o = el('option', '', t); o.value = v; ys.append(o); }); ys.onchange = () => { year = ys.value; reset(); }; }
  let tm; $('#wq').oninput = (e) => { clearTimeout(tm); tm = setTimeout(async () => { q = e.target.value.trim(); const my = gen; if (q) await loadAll(); if (my === gen) draw(); }, 250); };
  await reset();

  // ---- إرسال عمل (يظهر بعد موافقة الإدارة)
  $('#submitWork').onclick = async () => {
    const u = await requireLogin('سجّل دخولك عشان تشارك عملك');
    if (!u) return;
    document.querySelectorAll('.modal.submit-work').forEach((n) => n.remove());
    const M = makeModal('شارك عملك', 'هيتراجع من إدارة المدرسة قبل ما يظهر في الموقع.');
    M.m.classList.add('submit-work'); M.m.addEventListener('closed', () => M.m.remove());
    const f = el('div', 'sform');
    const mk = (label, node) => { const w = el('div'); w.append(el('label', '', label), node); f.append(w); return node; };
    const title = mk('عنوان العمل', Object.assign(el('input', 'field'), { maxLength: 120 }));
    const name = mk('اسم الطالب أو الفريق', Object.assign(el('input', 'field'), { maxLength: 80, value: (u.user_metadata && u.user_metadata.name) || '' }));
    const grade = mk('الصف', Object.assign(el('input', 'field'), { maxLength: 60 }));
    const year = mk('السنة الدراسية', Object.assign(el('input', 'field'), { maxLength: 20, placeholder: 'مثال: 2025/2026' }));
    const catSel = mk('المجال', el('select', 'field')); CATS.forEach(([v, t]) => { const o = el('option', '', t); o.value = v; catSel.append(o); });
    const desc = mk('وصف العمل', Object.assign(el('textarea', 'field'), { maxLength: 2000 }));
    const file = mk('صور العمل (لحد ٥ صور)', Object.assign(el('input'), { type: 'file', accept: 'image/jpeg,image/png,image/webp', multiple: true }));
    const cl = el('label', 'chk'), consent = el('input'); consent.type = 'checkbox'; cl.append(consent, 'أوافق على نشر اسمي مع العمل'); f.append(cl);
    const st = el('div', 'msg'), send = el('button', 'btn clay', 'إرسال للمراجعة'); f.append(st, send); M.s.append(f); M.open();
    send.onclick = async () => {
      st.className = 'msg';
      if (!title.value.trim() || !name.value.trim()) { st.textContent = 'اكتب عنوان العمل واسمك'; return; }
      const files = [...file.files];
      if (!files.length) { st.textContent = 'اختار صورة واحدة على الأقل'; return; }
      if (files.length > 5) { st.textContent = 'أقصى عدد ٥ صور'; return; }
      send.disabled = true; st.textContent = 'جاري الرفع...';
      const refs = [];
      try {
        let row = { title: title.value.trim(), student_name: name.value.trim(), grade: grade.value.trim(), school_year: year.value.trim(), category: catSel.value, description: desc.value.trim(), show_name: consent.checked, status: 'pending', submitter_id: u.id };
        try {
          for (let n = 0; n < files.length; n++) { st.textContent = `جاري رفع الصورة ${n + 1} من ${files.length}...`; refs.push(await uploadPrivate(files[n], 'submissions/' + u.id, { max: 1600 })); }
          row = { ...row, image_url: '', images: refs };
        } catch (e) {
          // لو التخزين الخاص لسه مش متفعّل (update-9 ما اتشغلش): نرجع للطريقة القديمة بصورة واحدة
          if (!/bucket not found/i.test((e && e.message) || '')) throw e;
          await Promise.all(refs.map((r) => removeImageRef(r))); refs.length = 0;
          const up = await uploadFile(files[0], 'submissions/' + u.id, { max: 1600 }); refs.push(up.url);
          row = { ...row, image_url: up.url };
        }
        const { error } = await sb.from('works').insert(row);
        if (error) throw error;
        st.className = 'msg ok'; st.textContent = 'وصل عملك وهيظهر بعد مراجعة الإدارة. شكراً لك!'; toast('تم إرسال العمل للمراجعة');
        setTimeout(() => location.reload(), 2500);
      } catch (e) { await Promise.all(refs.map((r) => removeImageRef(r))); st.textContent = 'تعذّر الإرسال: ' + ((e && e.message) || 'حاول تاني'); send.disabled = false; }
    };
  };
})();
