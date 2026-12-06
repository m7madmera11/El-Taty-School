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
  document.title = 'المديرون السابقون - ' + d.school.name;
  $('title').textContent = 'المديرون السابقون';
  $('sub').textContent = 'من تولّوا إدارة المدرسة ومدة إدارة كل منهم';
  const l = $('list');
  if (!d.formerManagers.length) l.append(el('div', 'empty', 'سيتم إضافة أسماء المديرين السابقين قريباً'));
  d.formerManagers.forEach((m) => l.append(person(m.name, m.period ? 'مدة الإدارة: ' + m.period : '')));
}
loadSite().then(({ data }) => render(data)).catch(() => render(normalize({})));
