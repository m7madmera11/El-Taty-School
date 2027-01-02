import { sb } from './db.js?v=5';
import { $, el, mountChrome, fmtDate } from './ui.js?v=10';
import { safeUrl } from './defaults.js?v=1';

const WHO = { s: 'الطالب', sf: 'الطالبة', p: 'ولي الأمر', t: 'الأستاذ', tf: 'الأستاذة' };
const norm = (x) => (x || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
(async () => {
  await mountChrome('');
  const out = $('#vRes'), inp = $('#vCodeIn');
  async function check(raw) {
    out.textContent = '';
    const code = norm(raw);
    if (code.length < 8) { out.append(el('div', 'empty glass', 'اكتب رقم الشهادة كاملًا (10 حروف وأرقام).')); return; }
    out.append(el('div', 'empty glass', 'جاري التحقق…'));
    const { data, error } = sb ? await sb.rpc('verify_certificate', { p_code: code }) : { data: null, error: { message: 'الموقع مش متصل بقاعدة البيانات' } };
    out.textContent = '';
    if (error) { out.append(el('div', 'empty glass', 'تعذّر التحقق الآن: ' + error.message)); return; }
    const c = Array.isArray(data) ? data[0] : data;
    if (!c) {
      const bad = el('div', 'glass pad'); bad.style.textAlign = 'center';
      bad.append(el('h2', '', '❌ لم يتم العثور على شهادة بهذا الرقم'), el('p', 'hint', 'اتأكد من كتابة الرقم صح. لو الرقم صح وما ظهرتش، الشهادة غالبًا غير صادرة من المدرسة.'));
      out.append(bad); return;
    }
    const ok = el('div', 'glass pad'); ok.style.textAlign = 'center';
    ok.append(el('h2', '', '✅ شهادة صحيحة صادرة من المدرسة'));
    const rows = [['نوع الشهادة', c.kind], [(WHO[c.who] || 'الاسم'), c.recipient_name], ['السبب', c.reason], ['التاريخ', c.issued_on ? fmtDate(c.issued_on) : ''],
      ['التوقيع', [c.sig1_title && c.sig1 ? c.sig1_title + ': ' + c.sig1 : c.sig1 || c.sig1_title, c.sig2_title && c.sig2 ? c.sig2_title + ': ' + c.sig2 : c.sig2 || c.sig2_title].filter(Boolean).join(' — ')],
      ['رقم الشهادة', c.code.slice(0, 5) + '-' + c.code.slice(5)]].filter((r) => r[1]);
    const dl = el('dl'); dl.style.textAlign = 'right';
    rows.forEach(([k, v]) => { const d = el('div'); d.style.cssText = 'padding:8px 0;border-bottom:1px solid rgba(128,128,128,.25)'; const b = el('b', '', k + ': '); d.append(b, document.createTextNode(v)); dl.append(d); });
    ok.append(dl);
    const pu = safeUrl(c.preview_url), pd = safeUrl(c.pdf_url);
    if (pu) { const im = el('img'); im.src = pu; im.alt = 'صورة الشهادة'; im.loading = 'lazy'; im.style.cssText = 'width:100%;border-radius:14px;margin-top:14px;border:1px solid rgba(128,128,128,.3)'; ok.append(im); }
    if (pd) { const a = el('a', 'btn clay', 'فتح / تحميل الشهادة PDF'); a.href = pd; a.target = '_blank'; a.rel = 'noopener'; a.style.cssText = 'display:block;margin-top:14px'; ok.append(a); }
    out.append(ok);
  }
  $('#vForm').onsubmit = (e) => { e.preventDefault(); history.replaceState(null, '', '?c=' + norm(inp.value)); check(inp.value); };
  const q = new URLSearchParams(location.search).get('c');
  if (q) { inp.value = q; check(q); }
})();
