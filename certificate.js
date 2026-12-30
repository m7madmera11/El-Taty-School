import { list, myProfile, getSettings, configured, sb, insert } from './db.js?v=2';
import { qrCanvas } from './qr.js?v=1';
import { $, el, mountChrome, fmtDate } from './ui.js?v=6';


// ---- رسم الشهادة على canvas وتحويلها لملف PDF حقيقي (من غير مكتبات خارجية) ----
const WHO = {
  s: { line: 'تمنح هذه الشهادة إلى الطالب', name: 'اسم الطالب', reason: 'تقديراً لجهوده وتفوقه', student: true },
  sf: { line: 'تمنح هذه الشهادة إلى الطالبة', name: 'اسم الطالبة', reason: 'تقديراً لجهودها وتفوقها', student: true },
  p: { line: 'تمنح هذه الشهادة إلى ولي الأمر الفاضل', name: 'اسم ولي الأمر', reason: 'تقديراً لتعاونه ودعمه المستمر للمدرسة' },
  t: { line: 'تمنح هذه الشهادة إلى الأستاذ الفاضل', name: 'اسم المعلم', reason: 'تقديراً لجهوده وعطائه المتميز' },
  tf: { line: 'تمنح هذه الشهادة إلى الأستاذة الفاضلة', name: 'اسم المعلمة', reason: 'تقديراً لجهودها وعطائها المتميز' },
};
const W0 = 1056, H0 = 748;
let photoSrc = '', moeSrc = 'moe-logo.png';
// ---- رقم الشهادة والـ QR ----
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => { const a = new Uint8Array(10); crypto.getRandomValues(a); return Array.from(a, (x) => ALPHA[x % 32]).join(''); };
const showCode = (c) => c.slice(0, 5) + '-' + c.slice(5);
const verifyUrl = (c) => new URL('verify.html', location.href).href + '?c=' + c;
let code = newCode(), issuedFp = '', qrFor = '', qrCv = null;
function qrNow() { if (qrFor !== code) { qrCv = qrCanvas(verifyUrl(code), 300); qrFor = code; } return qrCv; }
const fingerprint = () => ['cWho', 'cKind', 'cName', 'cReason', 'cDate', 'cSig1', 'cSig1T', 'cSig2', 'cSig2T'].map((i) => document.getElementById(i).value.trim()).join('|') + '|' + photoSrc + '|' + ['cMoeOn', 'cMedalOn'].map((i) => (document.getElementById(i).checked ? 1 : 0)).join('') + '|' + moeSrc;
function wrapText(ctx, text, maxW) {
  const words = text.split(/\s+/).filter(Boolean), lines = []; let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur); return lines;
}
async function drawCert() {
  const S = 2339 / W0, cv = document.createElement('canvas'); cv.width = 2339; cv.height = Math.round(H0 * S);
  const ctx = cv.getContext('2d'); ctx.scale(S, S); ctx.direction = 'rtl'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  try { await Promise.all(['800 40px Cairo', '700 20px Cairo', '700 20px Tajawal'].map((f) => document.fonts.load(f, 'ابجد'))); } catch (e) { /* خط احتياطي */ }
  const F = (w, px) => w + ' ' + px + 'px Cairo, Tajawal, sans-serif';
  const txt = (id) => (document.getElementById(id).textContent || '').trim();
  ctx.fillStyle = '#fffdf7'; ctx.fillRect(0, 0, W0, H0);
  ctx.strokeStyle = '#b8862b'; ctx.lineWidth = 10; ctx.strokeRect(5, 5, W0 - 10, H0 - 10);
  ctx.strokeStyle = '#10343a'; ctx.lineWidth = 3; ctx.strokeRect(20.5, 20.5, W0 - 41, H0 - 41);
  ctx.strokeStyle = '#b8862b'; ctx.lineWidth = 2; ctx.strokeRect(33, 33, W0 - 66, H0 - 66);
  const photo = photoSrc ? await new Promise((res) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = () => res(null); i.src = photoSrc; }) : null;
  const logo = await new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = 'logo.png'; });
  const cx = W0 / 2;
  const moe = $('#cMoeOn').checked ? await new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = moeSrc; }) : null;
  if (moe) { const k = Math.min(440 / moe.width, 440 / moe.height), w = moe.width * k, h = moe.height * k; ctx.save(); ctx.globalAlpha = 0.1; ctx.drawImage(moe, W0 / 2 - w / 2, 374 - h / 2, w, h); ctx.restore(); }
  if ($('#cMedalOn').checked) {
    const mx = 34 + 84 + 52, my = 200 + 52 * 0.96 + 0, u = 1.04, X = (x) => mx + (x - 50) * u, Y = (y) => 200 + y * u;
    const poly = (c, p) => { ctx.fillStyle = c; ctx.beginPath(); p.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](X(x), Y(y))); ctx.closePath(); ctx.fill(); };
    poly('#c4532f', [[32, 66], [54, 72], [40, 126], [32, 112], [18, 118]]); poly('#10343a', [[68, 66], [46, 72], [60, 126], [68, 112], [82, 118]]);
    const pt = (r, ri) => { ctx.beginPath(); for (let i = 0; i < 16; i++) { const a = Math.PI * i / 8 - Math.PI / 2, rr = i % 2 ? ri : r; ctx[i ? 'lineTo' : 'moveTo'](X(50) + rr * u * Math.cos(a), Y(50) + rr * u * Math.sin(a)); } ctx.closePath(); };
    ctx.fillStyle = '#b8862b'; pt(48, 33); ctx.fill();
    ctx.fillStyle = '#10343a'; ctx.beginPath(); ctx.arc(X(50), Y(50), 26 * u, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fffdf7'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(X(50), Y(50), 22 * u, 0, 7); ctx.stroke();
    ctx.fillStyle = '#e3b54a'; pt(16, 8.5); ctx.fill();
  }
  if (photo) {
    if (logo) ctx.drawImage(logo, W0 - 74 - 34 - 96, 34 + 28, 96, 96);
    const pr = 52, px = 34 + 70 + pr, py = 34 + 24 + pr;
    ctx.save(); ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.clip();
    const k = Math.max(2 * pr / photo.width, 2 * pr / photo.height), w = photo.width * k, h = photo.height * k;
    ctx.fillStyle = '#fff'; ctx.fillRect(px - pr, py - pr, 2 * pr, 2 * pr); ctx.drawImage(photo, px - w / 2, py - h / 2, w, h); ctx.restore();
    ctx.strokeStyle = '#b8862b'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.stroke();
  } else if (logo) ctx.drawImage(logo, W0 / 2 - 46, 58, 92, 92);
  ctx.fillStyle = '#10343a'; ctx.font = F(800, 26); ctx.fillText(txt('vSchool'), cx, photo ? 112 : 178, photo ? 600 : 900);
  ctx.fillStyle = '#c4532f'; ctx.font = F(800, 54); ctx.fillText(txt('vKind'), cx, 250, 900);
  ctx.fillStyle = '#10343a'; ctx.font = F(500, 20); ctx.fillText(txt('vLine'), cx, 318);
  ctx.font = F(800, 44); const nm = txt('vName'), nw = Math.min(880, Math.max(W0 * 0.5, ctx.measureText(nm).width + 80));
  ctx.fillText(nm, cx, 380, 840);
  ctx.fillStyle = '#b8862b'; ctx.fillRect(cx - nw / 2, 411, nw, 3);
  ctx.fillStyle = '#10343a'; ctx.font = F(500, 24);
  { const ls = wrapText(ctx, txt('vReason'), 700); if (ls.length > 2) ls[1] = ls[1].replace(/\s*\S*$/, '') + '…'; ls.slice(0, 2).forEach((l, i) => ctx.fillText(l, cx, 470 + i * 44)); }
  ctx.drawImage(qrNow(), cx - 45, 542, 90, 90);
  ctx.save(); ctx.direction = 'ltr'; ctx.fillStyle = '#10343a'; ctx.font = '700 11px monospace'; ctx.fillText(showCode(code), cx, 640); ctx.restore();
  const fy = 640, sig = (id, tid, x) => { const t = txt(id), j = txt(tid); if (!t && !j) return; ctx.fillStyle = '#10343a'; ctx.fillRect(x - 115, fy, 230, 2); if (j) { ctx.fillStyle = '#c4532f'; ctx.font = F(800, 17); ctx.fillText(j, x, fy - 18, 226); } ctx.fillStyle = '#10343a'; ctx.font = F(700, 20); ctx.fillText(t, x, fy + 28, 226); };
  sig('vSig1', 'vT1', W0 - 34 - 50 - 115); sig('vSig2', 'vT2', 34 + 50 + 115);
  ctx.fillStyle = '#10343a'; ctx.font = F(700, 20); ctx.fillText(txt('vDate'), cx, fy + 28);
  return cv;
}
function jpegToPdf(jpeg, pw, ph) {
  const enc = new TextEncoder(), parts = []; let len = 0; const offs = [];
  const add = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; };
  const obj = (n, body) => { offs[n] = len; add(n + ' 0 obj\n'); add(body); add('\nendobj\n'); };
  add('%PDF-1.4\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  obj(3, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 841.89 595.28] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>');
  offs[4] = len; add('4 0 obj\n<< /Type /XObject /Subtype /Image /Width ' + pw + ' /Height ' + ph + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpeg.length + ' >>\nstream\n'); add(jpeg); add('\nendstream\nendobj\n');
  const c = 'q 841.89 0 0 595.28 0 0 cm /Im0 Do Q';
  obj(5, '<< /Length ' + c.length + ' >>\nstream\n' + c + '\nendstream');
  const xr = len; add('xref\n0 6\n0000000000 65535 f \n');
  for (let i = 1; i <= 5; i++) add(String(offs[i]).padStart(10, '0') + ' 00000 n \n');
  add('trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + xr + '\n%%EOF');
  const out = new Uint8Array(len); let o = 0; parts.forEach((b) => { out.set(b, o); o += b.length; });
  return new Blob([out], { type: 'application/pdf' });
}
async function archive(pdf, cv) {
  const small = document.createElement('canvas'); small.width = 1000; small.height = Math.round(cv.height * 1000 / cv.width);
  small.getContext('2d').drawImage(cv, 0, 0, small.width, small.height);
  const prev = await new Promise((res) => small.toBlob(res, 'image/jpeg', 0.8));
  const bucket = sb.storage.from('media'), pp = 'certs/' + code + '.pdf', ip = 'certs/' + code + '.jpg';
  try {
  let r = await bucket.upload(pp, pdf, { contentType: 'application/pdf', cacheControl: '31536000' }); if (r.error) throw r.error;
  r = await bucket.upload(ip, prev, { contentType: 'image/jpeg', cacheControl: '31536000' }); if (r.error) throw r.error;
  const g = (id) => document.getElementById(id).value.trim();
  await insert('certificates', { code, recipient_name: g('cName') || 'بدون اسم', who: g('cWho'), kind: g('cKind'), reason: g('cReason'), issued_on: g('cDate') || null,
    sig1: g('cSig1'), sig1_title: g('cSig1T'), sig2: g('cSig2'), sig2_title: g('cSig2T'),
    pdf_url: bucket.getPublicUrl(pp).data.publicUrl, preview_url: bucket.getPublicUrl(ip).data.publicUrl });
  } catch (e) { await bucket.remove([pp, ip]).catch(() => {}); throw e; } // تنظيف الملفات اليتيمة لو أي خطوة فشلت
}
let issuing = false;
async function downloadPdf() {
  if (issuing) return; issuing = true;
  try { await downloadPdfInner(); } finally { issuing = false; }
}
async function downloadPdfInner() {
  const fp = fingerprint();
  if (issuedFp && issuedFp !== fp) { code = newCode(); document.getElementById('cName').dispatchEvent(new Event('input')); } // شهادة جديدة = رقم جديد
  const cv = await drawCert();
  const blob = await new Promise((res) => cv.toBlob(res, 'image/jpeg', 0.92));
  const jpeg = new Uint8Array(await blob.arrayBuffer());
  const pdf = jpegToPdf(jpeg, cv.width, cv.height);
  let saved = true, why = '';
  if (issuedFp !== fp) {
    try { if (!sb) throw new Error('الموقع مش متصل بقاعدة البيانات'); await archive(pdf, cv); issuedFp = fp; } catch (e) { saved = false; why = (e && e.message) || ''; }
  }
  const nm = (document.getElementById('cName').value || 'شهادة').trim().replace(/[^\p{L}\p{N} ._-]/gu, '').slice(0, 40) || 'شهادة';
  const a = document.createElement('a'); a.href = URL.createObjectURL(pdf); a.download = 'شهادة ' + nm + '.pdf';
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 20000);
  if (!saved) alert('نزلت الشهادة، بس ما اتحفظتش في أرشيف الموقع، فالـ QR اللي عليها مش هيفتح صفحة التحقق.\nالسبب: ' + why + '\nتأكد إنك شغّلت update-7.sql وإنك داخل بحساب مدير أو محرر.');
}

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
    const W = WHO[$('#cWho').value] || WHO.s;
    $('#vLine').textContent = W.line; $('#lName').textContent = W.name; $('#cName').placeholder = W.name; $('#cReason').placeholder = W.reason;
    $('#cStudentBox').hidden = !W.student;
    $('#vName').textContent = $('#cName').value.trim() || W.name;
    $('#vReason').textContent = $('#cReason').value.trim() || W.reason;
    $('#vDate').textContent = $('#cDate').value ? fmtDate($('#cDate').value) : '';
    $('#vSig1').textContent = $('#cSig1').value.trim(); $('#vSig2').textContent = $('#cSig2').value.trim();
    $('#vT1').textContent = $('#cSig1T').value.trim(); $('#vT2').textContent = $('#cSig2T').value.trim();
    $('#vSig2').parentElement.style.visibility = ($('#cSig2').value.trim() || $('#cSig2T').value.trim()) ? 'visible' : 'hidden';
    $('#vSig1').parentElement.style.visibility = ($('#cSig1').value.trim() || $('#cSig1T').value.trim()) ? 'visible' : 'hidden';
    $('#vQr').src = qrNow().toDataURL(); $('#vCode').textContent = showCode(code);
    const ph = $('#vPhoto'); if (photoSrc) { ph.crossOrigin = 'anonymous'; ph.src = photoSrc; } else ph.removeAttribute('src');
    const mo = $('#vMoe'); if (mo.getAttribute('src') !== moeSrc) { mo.hidden = false; delete mo.dataset.bad; mo.src = moeSrc; }
    mo.hidden = !$('#cMoeOn').checked || !!mo.dataset.bad; $('#vMedal').hidden = !$('#cMedalOn').checked;
    $('#certIn').classList.toggle('has-photo', !!photoSrc); $('#cPhotoClear').hidden = !photoSrc;
  };
  $('#cWho').onchange = () => { if (!(WHO[$('#cWho').value] || {}).student) { sel.value = ''; } paint(); };
  sel.onchange = () => {
    const s = students.find((x) => x.id === sel.value); if (!s) return;
    $('#cName').value = s.name; photoSrc = s.photo_url || ''; $('#cPhoto').value = '';
    $('#cReason').value = s.achievement_type ? 'تقديراً لتفوقه وإنجازه: ' + s.achievement_type : (s.achievements ? s.achievements.slice(0, 140) : 'تقديراً لجهوده وتفوقه');
    paint();
  };
  $('#cMoeFile').onchange = (e) => { const f = e.target.files[0]; moeSrc = f ? URL.createObjectURL(f) : 'moe-logo.png'; if (f) $('#cMoeOn').checked = true; paint(); };
  ['cMoeOn', 'cMedalOn'].forEach((id) => ($('#' + id).onchange = paint));
  $('#vMoe').addEventListener('load', paint); $('#vMoe').addEventListener('error', paint);
  $('#cPhoto').onchange = (e) => { const f = e.target.files[0]; photoSrc = f ? URL.createObjectURL(f) : ''; paint(); };
  $('#cPhotoClear').onclick = () => { photoSrc = ''; $('#cPhoto').value = ''; paint(); };
  ['cWho', 'cKind', 'cName', 'cReason', 'cDate', 'cSig1', 'cSig2', 'cSig1T', 'cSig2T'].forEach((id) => ($('#' + id).oninput = paint));
  const busy = (b, on) => { b.disabled = on; b.dataset.t = b.dataset.t || b.textContent; b.textContent = on ? 'جاري تجهيز الملف…' : b.dataset.t; };
  $('#cPrint').onclick = async (e) => {
    const b = e.currentTarget; busy(b, true);
    try { await downloadPdf(); setTimeout(() => window.print(), 400); }
    catch (err) { alert('تعذّر تجهيز ملف PDF، هتفتح شاشة الطباعة بدله.'); window.print(); }
    busy(b, false);
  };
  $('#cPdf').onclick = async (e) => {
    const b = e.currentTarget; busy(b, true);
    try { await downloadPdf(); } catch (err) { alert('تعذّر تجهيز ملف PDF، جرّب زر الطباعة.'); }
    busy(b, false);
  };
  const fit = () => { const wr = document.querySelector('.cert-wrap'), box = $('#certBox'), c = $('#cert'); const k = Math.min(1, (wr.clientWidth || 1056) / 1056); box.style.width = Math.floor(1056 * k) + 'px'; box.style.height = Math.ceil(748 * k) + 'px'; c.style.transform = k < 1 ? 'scale(' + k + ')' : ''; };
  addEventListener('resize', fit); paint(); fit();
})();
