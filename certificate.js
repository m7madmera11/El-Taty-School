import { list, myProfile, getSettings, configured } from './db.js?v=1';
import { $, el, mountChrome, fmtDate } from './ui.js?v=1';

(async () => {
  await mountChrome('');
  const p = configured ? await myProfile().catch(() => null) : null;
  if (!p || !['admin', 'editor'].includes(p.role)) { $('#denied').hidden = false; return; }
  $('#tool').hidden = false;
  const S = await getSettings().catch(() => null);
  const students = (await list('honor_students', (q) => q.order('sort'))).filter((s) => s.name);
  const sel = $('#cStudent'); sel.append(Object.assign(el('option', '', '— اكتب الاسم يدوي —'), { value: '' }));
  students.forEach((s) => sel.append(Object.assign(el('option', '', s.name + (s.school_year ? ' — ' + s.school_year : '')), { value: s.id })));
  $('#cDate').value = new Date().toISOString().slice(0, 10);
  const paint = () => {
    $('#vSchool').textContent = (S && S.school && S.school.name) || 'مدرسة الشهيد إسماعيل أحمد الطنطي الثانوية';
    $('#vKind').textContent = $('#cKind').value;
    $('#vName').textContent = $('#cName').value.trim() || 'اسم الطالب';
    $('#vReason').textContent = $('#cReason').value.trim() || 'تقديراً لجهوده وتفوقه';
    $('#vDate').textContent = $('#cDate').value ? fmtDate($('#cDate').value) : '';
    $('#vSig1').textContent = $('#cSig1').value.trim(); $('#vSig2').textContent = $('#cSig2').value.trim();
    $('#vSig2').parentElement.style.visibility = $('#cSig2').value.trim() ? 'visible' : 'hidden';
    $('#vSig1').parentElement.style.visibility = $('#cSig1').value.trim() ? 'visible' : 'hidden';
  };
  sel.onchange = () => {
    const s = students.find((x) => x.id === sel.value); if (!s) return;
    $('#cName').value = s.name;
    $('#cReason').value = s.achievement_type ? 'تقديراً لتفوقه وإنجازه: ' + s.achievement_type : (s.achievements ? s.achievements.slice(0, 140) : 'تقديراً لجهوده وتفوقه');
    paint();
  };
  ['cKind', 'cName', 'cReason', 'cDate', 'cSig1', 'cSig2'].forEach((id) => ($('#' + id).oninput = paint));
  $('#cPrint').onclick = () => window.print();
  const fit = () => { const wr = document.querySelector('.cert-wrap'), box = $('#certBox'), c = $('#cert'); const k = Math.min(1, (wr.clientWidth || 1056) / 1056); box.style.width = Math.floor(1056 * k) + 'px'; box.style.height = Math.ceil(748 * k) + 'px'; c.style.transform = k < 1 ? 'scale(' + k + ')' : ''; };
  addEventListener('resize', fit); paint(); fit();
})();
