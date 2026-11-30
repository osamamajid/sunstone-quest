# نشر Sunstone Quest على Google Play

المشروع جاهز للبناء: `applicationId = com.osamamajid.sunstonequest`، و`targetSdk = 36` (المطلوب من Google Play منذ 31 أغسطس 2026)، و`versionCode 1` / `versionName 1.0.0`.

## 1) تشغيل اللعبة على جهازك أولاً
```bash
npm install
npm run dev        # تجربة في المتصفح
npm run build      # يبني dist/index.html
npx cap sync android
```

## 2) بناء ملف AAB موقّع (Android Studio)
1. افتح مجلد `android/` في Android Studio، وانتظر انتهاء Gradle Sync.
2. جرّبها على هاتف حقيقي: Run ▶.
3. اذهب إلى **Build → Generate Signed App Bundle / APK → Android App Bundle**.
4. اختر **Create new...** لإنشاء مفتاح رفع (upload key). احفظ ملف `.jks` وكلمات المرور في مكان آمن، لأنك تحتاجها لكل تحديث قادم.
5. اختر `release`. سيكون الناتج في: `android/app/release/app-release.aab`.

## 3) Google Play Console
1. أنشئ حساب مطوّر على https://play.google.com/console (رسوم لمرة واحدة، مع التحقق من الهوية).
2. **Create app**: الاسم `Sunstone Quest: Jungle Relics`، النوع Game، مجاني (Free).
3. املأ **App content**:
   - رابط سياسة الخصوصية: انشر الملف `store/privacy-policy.html` على أي رابط عام (مثل GitHub Pages)، ثم ضع الرابط.
   - Ads: لا يوجد.
   - Data safety: اللعبة لا تجمع أي بيانات ولا تشاركها، والتقدّم يُحفظ على الجهاز فقط.
   - Content rating: أجب عن الاستبيان. يوجد عنف كرتوني خفيف (عصا تُبعد مخلوقات كرتونية)، والمتوقع تصنيف Everyone أو PEGI 7.
   - Target audience: إذا اخترت أعماراً أقل من 13 سنة، تنطبق عليك سياسة Families، وهي متطلبات إضافية.
4. **Store listing**: انسخ النصوص من `store/store-listing.md`، وارفع:
   - الأيقونة `store/play-icon-512.png`
   - صورة الغلاف `store/feature-graphic-1024x500.png`
   - لقطات الشاشة `store/shot-*.png` (بحجم 1080×1920)
5. **Testing → Closed testing**: أنشئ إصداراً وارفع ملف `app-release.aab`.

## 4) شرط الحسابات الشخصية الجديدة (مهم)
الحسابات الشخصية التي أُنشئت بعد 13 نوفمبر 2023 تحتاج **اختباراً مغلقاً (Closed test) بمشاركة 12 مختبراً على الأقل، يبقون مشتركين 14 يوماً متواصلة**. بعدها فقط يمكنك طلب الوصول إلى Production. حسابات المؤسسات معفاة من هذا الشرط.

## 5) التحديثات لاحقاً
زِد `versionCode` في `android/app/build.gradle` بمقدار 1 مع كل إصدار جديد، ثم نفّذ `npm run build && npx cap sync android`، وابنِ AAB موقّعاً بالمفتاح نفسه.
