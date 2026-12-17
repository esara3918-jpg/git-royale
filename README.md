# Git Royale

لعبة باتل رويال ثلاثية الأبعاد تعمل في المتصفح (Three.js)، وتُبنى كتطبيق iOS بصيغة `.ipa`.
الخريطة جزيرة بتضاريس وأشجار وصخور ومباني، ومعها حلقة عاصفة تضيق تدريجياً، و19 لاعباً آلياً.

## التشغيل محلياً

```bash
npm install
npm run serve        # ثم افتح http://localhost:8000
```

> يجب تشغيلها عبر خادم HTTP (وليس فتح الملف مباشرة) لأن الوحدات تُحمَّل كـ ES modules.

## الأدوات

| الإجراء | PC | الجوال |
|---|---|---|
| الحركة | WASD / الأسهم | عصا الحركة (يسار الشاشة) |
| النظر | الفأرة (بعد النقر لقفل المؤشر) | اسحب يمين الشاشة |
| إطلاق النار | زر الفأرة الأيسر | زر النار |
| القفز | Space | زر القفز |
| إعادة التعبئة | R | زر الذخيرة |

## النشر على GitHub Pages

الملف `.github/workflows/pages.yml` ينشر الموقع تلقائياً عند الدفع إلى `main`.
فعّل من الإعدادات: **Settings → Pages → Source: GitHub Actions**.

## بناء تطبيق iOS (.ipa)

الملف `.github/workflows/ios-ipa.yml` يبني نسخة iOS عبر Capacitor على macOS runner
ويرفع الملف `GitRoyale-unsigned.ipa` كـ artifact (من تبويب Actions).

- الحزمة **غير موقّعة**. لتثبيتها على جهاز حقيقي تحتاج إعادة توقيعها بحساب Apple
  (مثلاً عبر Sideloadly أو AltStore)، أو توقيعها بشهادة Apple Developer.
- لإنشاء ملف `.ipa` محلياً تحتاج macOS وXcode، ثم `npm run build:web && npx cap add ios && npx cap sync ios`.

## البنية

- `index.html`: كل منطق اللعبة والمشهد (ملف واحد).
- `vendor/three.module.min.js`: مكتبة Three.js r170.
- `www/`: ناتج `npm run build:web` الذي تستخدمه Capacitor.
