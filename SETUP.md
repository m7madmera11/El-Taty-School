# تشغيل موقع المدرسة (Supabase + GitHub Pages)

## 1) إنشاء مشروع Supabase
1. ادخل supabase.com وسجّل بحساب جيميل (مجاني).
2. New project → اكتب اسم (مثلاً el-tanty) وكلمة سر قوية للقاعدة (احفظها) واختر أقرب منطقة → Create.
3. استنى دقيقتين لحد ما يجهز.

## 2) إيقاف تأكيد الإيميل (مهم)
Authentication ← Sign In / Providers ← Email ← اقفل **Confirm email** ← Save.
(من غيرها الزائر مش هيقدر يسجّل ويكمل على طول.)

## 3) إنشاء الجداول
1. من القايمة: **SQL Editor** ← New query.
2. افتح ملف `supabase.sql`، انسخ كل اللي فيه، الصقه واضغط **Run**. لازم تظهر Success.

## 4) ربط الموقع
1. Project Settings ← **API**.
2. انسخ **Project URL** و **anon public key**.
3. افتح `config.js` على GitHub (القلم) وبدّل `PASTE_PROJECT_URL` و `PASTE_ANON_KEY` بالقيم، وSave.

## 5) تحديد الموقع (عشان الدخول)
Authentication ← URL Configuration ← **Site URL** = رابط موقعك على GitHub Pages (مثال https://m7madmera11.github.io/El-Taty-School/) ← Save.

## 6) رفع الملفات على GitHub
1. امسح ملفات النسخة القديمة (Firebase): firebase.js, firebase-config.js, firestore.rules, data.js, site.js, talent.html, talent.js (افتح الملف ← أيقونة سلة المهملات ← Commit).
2. ارفع كل ملفات النسخة الجديدة (Add file ← Upload files) بنفس أسمائها، وCommit. استنى علامة ✓ في Actions.
3. افتح الموقع من نافذة خفية (Incognito).

## 7) تفعيل حساب المدير
1. افتح الموقع، اضغط زر الحساب، **إنشاء حساب** بإيميل m7madmera11@gmail.com.
2. في Supabase ← SQL Editor ← شغّل:
```
update public.profiles set role='admin' where id=(select id from auth.users where email='m7madmera11@gmail.com');
```
3. افتح `admin.html` وسجّل دخول بنفس الإيميل والباسورد.

## ملاحظات
- أي حد تديله صلاحية "محرر" من تبويب المستخدمين يقدر يدير المحتوى والمنشورات.
- الفيديو المرفوع حد أقصى 50 ميجا؛ الأكبر ارفعه يوتيوب وحط الرابط.
- البيانات اللي كانت في Firebase القديم مش بتتنقل تلقائي؛ هتتكتب من لوحة التحكم الجديدة.
