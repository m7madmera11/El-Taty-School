import { list, sb, currentUser, uploadFile } from './db.js?v=2';
import { $, el, icon, labeled, mountChrome, makeModal, observeReveal, requireLogin, toast } from './ui.js?v=6';

export const CATS = [['tech', 'البرمجة والتكنولوجيا'], ['art', 'الرسم والفنون'], ['science', 'الأبحاث العلمية'], ['innovation', 'الابتكارات'], ['literature', 'الأعمال الأدبية']];
const CATMAP = Object.fromEntries(CATS);

(async () => {
  await mountChrome('works.html');
  const [works, likes, me] = await Promise.all([
    list('works', (q) => q.order('created_at', { ascending: false })),
    list('work_likes', (q) => q), currentUser().catch(() => null)
  ]);
  const count = {}, mine = new Set();
  likes.forEach((l) => { count[l.work_id] = (count[l.work_id] || 0) + 1; if (me && l.user_id === me.id) mine.add(l.work_id); });
  const years = [...new Set(works.map((w) => w.school_year).filter(Boolean))].sort().reverse();
  let cat = '', year = '', q = '';
  const norm = (x) => (x || '').toString().toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');
  const box = $('#works');

  const draw = () => {
    box.textContent = '';
    const rows = works.filter((w) => (!cat || w.category === cat) && (!year || w.school_year === year) &&
      (!q || norm([w.title, w.description, w.show_name ? w.student_name : '', w.grade].join(' ')).includes(norm(q))));
    if (!rows.length) box.append(el('div', 'empty glass', works.length ? 'لا توجد أعمال مطابقة' : 'سيتم عرض أعمال الطلاب قريباً'));
    rows.forEach((w) => {
      const c = el('a', 'work glass reveal'); c.href = 'work.html?id=' + w.id;
      const img = el('div', 'img');
      if (w.image_url) { const i = el('img'); i.src = w.image_url; i.alt = w.title; i.loading = 'lazy'; img.append(i); }
      const info = el('div', 'info'); info.append(el('h3', '', w.title || 'عمل'));
      const who = [w.show_name ? w.student_name : '', w.grade].filter(Boolean).join(' - ');
      if (who) info.append(el('small', '', who));
      const meta = el('div', 'wmeta');
      meta.append(el('span', 'chip', CATMAP[w.category] || ''), labeled(el('span', 'wlikes'), 'heart', String(count[w.id] || 0)));
      if (w.status === 'pending') meta.append(el('span', 'chip warn', 'بانتظار المراجعة'));
      if (w.status === 'rejected') meta.append(el('span', 'chip warn', 'مرفوض'));
      info.append(meta); c.append(img, info); box.append(c);
    });
    observeReveal(box);
  };

  const cats = $('#wcats');
  [['', 'كل المجالات'], ...CATS].forEach(([v, t]) => { const b = el('button', v === cat ? 'on' : '', t); b.type = 'button'; b.dataset.v = v; b.onclick = () => { cat = v; [...cats.children].forEach((x) => x.classList.toggle('on', x.dataset.v === v)); draw(); }; cats.append(b); });
  if (years.length) { const ys = $('#wYear'); ys.hidden = false; [['', 'كل السنوات'], ...years.map((y) => [y, y])].forEach(([v, t]) => { const o = el('option', '', t); o.value = v; ys.append(o); }); ys.onchange = () => { year = ys.value; draw(); }; }
  let tm; $('#wq').oninput = (e) => { clearTimeout(tm); tm = setTimeout(() => { q = e.target.value.trim(); draw(); }, 200); };
  draw();

  // ---- إرسال عمل (يظهر بعد موافقة الإدارة)
  $('#submitWork').onclick = async () => {
    const u = await requireLogin('سجّل دخولك عشان تشارك عملك');
    if (!u) return;
    const M = makeModal('شارك عملك', 'هيتراجع من إدارة المدرسة قبل ما يظهر في الموقع.');
    const f = el('div', 'sform');
    const mk = (label, node) => { const w = el('div'); w.append(el('label', '', label), node); f.append(w); return node; };
    const title = mk('عنوان العمل', Object.assign(el('input', 'field'), { maxLength: 120 }));
    const name = mk('اسم الطالب أو الفريق', Object.assign(el('input', 'field'), { maxLength: 80, value: (u.user_metadata && u.user_metadata.name) || '' }));
    const grade = mk('الصف', Object.assign(el('input', 'field'), { maxLength: 60 }));
    const year = mk('السنة الدراسية', Object.assign(el('input', 'field'), { maxLength: 20, placeholder: 'مثال: 2025/2026' }));
    const catSel = mk('المجال', el('select', 'field')); CATS.forEach(([v, t]) => { const o = el('option', '', t); o.value = v; catSel.append(o); });
    const desc = mk('وصف العمل', Object.assign(el('textarea', 'field'), { maxLength: 2000 }));
    const file = mk('صورة العمل', Object.assign(el('input'), { type: 'file', accept: 'image/*' }));
    const cl = el('label', 'chk'), consent = el('input'); consent.type = 'checkbox'; cl.append(consent, 'أوافق على نشر اسمي مع العمل'); f.append(cl);
    const st = el('div', 'msg'), send = el('button', 'btn clay', 'إرسال للمراجعة'); f.append(st, send); M.s.append(f); M.open();
    send.onclick = async () => {
      st.className = 'msg';
      if (!title.value.trim() || !name.value.trim()) { st.textContent = 'اكتب عنوان العمل واسمك'; return; }
      if (!file.files[0]) { st.textContent = 'اختار صورة للعمل'; return; }
      send.disabled = true; st.textContent = 'جاري الرفع...';
      try {
        const up = await uploadFile(file.files[0], 'submissions/' + u.id, { max: 1600 });
        const { error } = await sb.from('works').insert({ title: title.value.trim(), student_name: name.value.trim(), grade: grade.value.trim(), school_year: year.value.trim(), category: catSel.value, description: desc.value.trim(), image_url: up.url, show_name: consent.checked, status: 'pending', submitter_id: u.id });
        if (error) throw error;
        st.className = 'msg ok'; st.textContent = 'وصل عملك وهيظهر بعد مراجعة الإدارة. شكراً لك!'; toast('تم إرسال العمل للمراجعة');
        setTimeout(() => location.reload(), 2500);
      } catch (e) { st.textContent = 'تعذّر الإرسال: ' + ((e && e.message) || 'حاول تاني'); send.disabled = false; }
    };
  };
})();
