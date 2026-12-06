// البيانات الافتراضية للموقع. بتظهر لحد ما الأدمن يعدّل، وكمان لو Firebase لسه مش مربوط.
export const DEFAULTS = {
  school: {
    name: 'مدرسة الشهيد إسماعيل أحمد الطنطي الثانوية',
    stage: 'المرحلة الثانوية',
    founded: '',
    district: 'إدارة أشمون التعليمية - سبك الأحد - المنوفية',
    slogan: 'معاً نتقدم.. مدرسة تصنع من طلابها قادة الغد',
    about1:
      'تقع مدرسة الشهيد إسماعيل أحمد الطنطي الثانوية في سبك الأحد التابعة لإدارة أشمون التعليمية بمحافظة المنوفية، وتحمل اسم أحد أبناء الوطن الذين قدموا أرواحهم فداءً له، لتبقى سيرته درساً حياً في الانتماء والتضحية أمام كل طالب يعبر بوابتها.',
    about2:
      'نؤمن أن التعليم الحقيقي يجمع بين المنهج والمهارة والقيم، لذلك نحرص على أن يتعلم طلابنا في بيئة منظمة تشجعهم على الفهم لا الحفظ، وتفتح لهم باب التكنولوجيا والبرمجة جنباً إلى جنب مع العلوم واللغات، بإشراف معلمين يتابعون كل طالب بنفسه.'
  },
  stats: { students: '', success: '', subjects: '', teachers: '' },
  aboutImage: '',
  teachers: [],
  management: [],
  formerManagers: [],
  talents: [
    { name: 'البرمجة وعلوم الحاسب', students: [] },
    { name: 'التربية الفنية', students: [] },
    { name: 'التربية الموسيقية', students: [] },
    { name: 'الصحافة المدرسية', students: [] },
    { name: 'مواهب أخرى', students: [] }
  ],
  library: { text: '', groups: [] },
  subjects: [
    'اللغة العربية',
    'اللغة الإنجليزية',
    'اللغة الفرنسية',
    'العلوم المتكاملة',
    'التاريخ المصري',
    'الرياضيات',
    'البرمجة وعلوم الحاسب',
    'الفلسفة'
  ],
  portalUrl: 'https://moe.gov.eg',
  news: [],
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
const url = (v) => (/^https?:\/\//i.test(str(v, 1000)) ? str(v, 1000) : '');
const img = (v) => {
  const s = typeof v === 'string' ? v : '';
  return /^data:image\/(jpeg|png|webp);base64,/i.test(s) || /^https:\/\//i.test(s) ? s : '';
};
const list = (v, n) => (Array.isArray(v) ? v.slice(0, n) : []);

// بيدمج اللي جاي من Firebase مع الافتراضي، وبيشيل أي حاجة غريبة أو روابط مش آمنة.
export function normalize(d) {
  d = d && typeof d === 'object' ? d : {};
  const D = DEFAULTS;
  const s = { ...D.school, ...(d.school || {}) };
  const st = { ...D.stats, ...(d.stats || {}) };
  const c = { ...D.contact, ...(d.contact || {}) };
  return {
    school: {
      name: str(s.name, 120) || D.school.name,
      stage: str(s.stage, 80),
      founded: str(s.founded, 40),
      district: str(s.district, 160),
      slogan: str(s.slogan, 200),
      about1: str(s.about1, 1500),
      about2: str(s.about2, 1500)
    },
    stats: { students: str(st.students, 12), success: str(st.success, 12), subjects: str(st.subjects, 12), teachers: str(st.teachers, 12) },
    aboutImage: img(d.aboutImage),
    teachers: list(d.teachers ?? D.teachers, 200)
      .map((t) => ({ name: str(t && t.name, 80), subject: str(t && t.subject, 80) }))
      .filter((t) => t.name),
    management: list(d.management ?? D.management, 30)
      .map((m) => ({ name: str(m && m.name, 80), role: str(m && m.role, 80), phone: str(m && m.phone, 30) }))
      .filter((m) => m.name),
    formerManagers: list(d.formerManagers ?? D.formerManagers, 60)
      .map((m) => ({ name: str(m && m.name, 80), period: str(m && m.period, 80) }))
      .filter((m) => m.name),
    talents: list(d.talents ?? D.talents, 30)
      .map((t) => ({
        name: str(t && t.name, 80),
        students: list(t && t.students, 300).map((x) => ({ name: str(x && x.name, 80), grade: str(x && x.grade, 60) })).filter((x) => x.name)
      }))
      .filter((t) => t.name),
    library: {
      text: str(d.library && d.library.text, 1500),
      groups: list(d.library && d.library.groups, 40)
        .map((g) => ({ id: str(g && g.id, 40).replace(/[^\w-]/g, ''), title: str(g && g.title, 120) }))
        .filter((g) => g.id)
    },
    subjects: list(d.subjects ?? D.subjects, 40).map((x) => str(x, 80)).filter(Boolean),
    portalUrl: url(d.portalUrl ?? D.portalUrl),
    news: list(d.news ?? D.news, 100)
      .map((n) => ({ date: str(n && n.date, 10), title: str(n && n.title, 160), body: str(n && n.body, 2000) }))
      .filter((n) => n.title || n.body),
    contact: {
      address: str(c.address, 200),
      phone: str(c.phone, 30),
      facebook: url(c.facebook),
      mapLink: url(c.mapLink),
      mapEmbed: url(c.mapEmbed),
      waParents: url(c.waParents),
      waBoys: url(c.waBoys),
      waGirls: url(c.waGirls)
    },
    designers: list(d.designers ?? D.designers, 20).map((x) => str(x, 60)).filter(Boolean)
  };
}
