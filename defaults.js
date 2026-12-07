// الإعدادات الافتراضية للموقع. بتظهر لحد ما الأدمن يحفظ بياناته من لوحة التحكم.
export const DEFAULT_SETTINGS = {
  school: {
    name: 'مدرسة الشهيد إسماعيل أحمد الطنطي الثانوية',
    founded: '',
    district: 'إدارة أشمون التعليمية - سبك الأحد - المنوفية',
    slogan: 'معاً نتقدم.. مدرسة تصنع من طلابها قادة الغد',
    about1: 'تقع مدرسة الشهيد إسماعيل أحمد الطنطي الثانوية في سبك الأحد التابعة لإدارة أشمون التعليمية بمحافظة المنوفية، وتحمل اسم أحد أبناء الوطن الذين قدموا أرواحهم فداءً له، لتبقى سيرته درساً حياً في الانتماء والتضحية أمام كل طالب يعبر بوابتها.',
    about2: 'نؤمن أن التعليم الحقيقي يجمع بين المنهج والمهارة والقيم، لذلك نحرص على أن يتعلم طلابنا في بيئة منظمة تشجعهم على الفهم لا الحفظ، وتفتح لهم باب التكنولوجيا والبرمجة جنباً إلى جنب مع العلوم واللغات، بإشراف معلمين يتابعون كل طالب بنفسه.'
  },
  stats: { students: '', teachers: '', classes: '', years: '', success: '' },
  heroImage: '',
  aboutImage: '',
  libraryText: '',
  portalUrl: 'https://moe.gov.eg',
  contact: {
    address: 'سبك الأحد - أشمون - المنوفية',
    phone: '',
    facebook: 'https://www.facebook.com/share/g/1MB7ceqFpp/',
    mapLink: 'https://maps.app.goo.gl/dH6U8TP6MY87TwPr9',
    mapEmbed: 'https://maps.google.com/maps?q=826J%2B59W%20Ashmoun%20Menofia&hl=ar&z=17&output=embed',
    waParents: '',
    waBoys: '',
    waGirls: ''
  },
  designers: ['محمد عمار', 'مالك أحمد', 'عبدالله مبارك', 'أنس مصطفى', 'عبدالرحمن محمد', 'أحمد سامي']
};

const str = (v, max = 500) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
export const safeUrl = (v) => (/^https?:\/\//i.test(str(v, 1500)) ? str(v, 1500) : '');

// بيدمج اللي في قاعدة البيانات مع الافتراضي وبيشيل أي حاجة غريبة أو روابط مش آمنة.
export function normalizeSettings(d) {
  d = d && typeof d === 'object' ? d : {};
  const D = DEFAULT_SETTINGS;
  const s = { ...D.school, ...(d.school || {}) };
  const st = { ...D.stats, ...(d.stats || {}) };
  const c = { ...D.contact, ...(d.contact || {}) };
  return {
    school: { name: str(s.name, 120) || D.school.name, founded: str(s.founded, 40), district: str(s.district, 160), slogan: str(s.slogan, 200), about1: str(s.about1, 1500), about2: str(s.about2, 1500) },
    stats: { students: str(st.students, 12), teachers: str(st.teachers, 12), classes: str(st.classes, 12), years: str(st.years, 12), success: str(st.success, 12) },
    heroImage: safeUrl(d.heroImage),
    aboutImage: safeUrl(d.aboutImage),
    libraryText: str(d.libraryText, 1500),
    portalUrl: safeUrl(d.portalUrl ?? D.portalUrl),
    contact: { address: str(c.address, 200), phone: str(c.phone, 30), facebook: safeUrl(c.facebook), mapLink: safeUrl(c.mapLink), mapEmbed: safeUrl(c.mapEmbed), waParents: safeUrl(c.waParents), waBoys: safeUrl(c.waBoys), waGirls: safeUrl(c.waGirls) },
    designers: (Array.isArray(d.designers) ? d.designers : D.designers).slice(0, 20).map((x) => str(x, 60)).filter(Boolean)
  };
}
