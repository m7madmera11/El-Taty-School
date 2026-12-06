import { loadSite } from './firebase.js';
import { normalize } from './data.js';
const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const person = (name, tag) => {
  const c = el('div', 'teacher'), a = el('div', 'avatar', name.replace(/^(أ\.|أ\/|د\.|م\.)\s*/, '').charAt(0)), b = el('div');
  b.append(el('b', '', name)); if (tag) b.append(el('span', 'per', tag));
  c.append(a, b); return c;
};
function frame(d) {
  $('brandName').textContent = d.school.name;
  $('footName').textContent = d.school.name;
  $('year').textContent = new Date().getFullYear();
}

function render(d) {
  frame(d);
  const i = parseInt(new URLSearchParams(location.search).get('i'), 10);
  const t = d.talents[i];
  const l = $('list');
  if (!t) {
    $('title').textContent = 'الموهبة غير موجودة';
    l.append(el('div', 'empty', 'ارجع للصفحة الرئيسية واختر موهبة من قسم المواهب'));
    return;
  }
  document.title = t.name + ' - ' + d.school.name;
  $('title').textContent = t.name;
  $('sub').textContent = 'موهوبو المدرسة في هذا التخصص';
  if (!t.students.length) l.append(el('div', 'empty', 'سيتم إضافة أسماء الموهوبين قريباً'));
  t.students.forEach((s) => l.append(person(s.name, s.grade)));
}
loadSite().then(({ data }) => render(data)).catch(() => render(normalize({})));
