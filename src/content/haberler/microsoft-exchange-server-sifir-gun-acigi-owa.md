---
title: "Microsoft Exchange Sunucularında Sıfır Gün Alarmı: Yöneticiler Dikkat"
description: "Outlook Web Access kullanıcılarını hedefleyen kritik Exchange açığı saldırılarda kullanıldı. Microsoft geçici önlem yayımladı."
date: 2026-12-29T12:00:00+03:00
category: "siber-guvenlik"
ekKategoriler: ["yazilim"]
tags: "exchange server açığı, owa güvenlik, CVE-2026-145693, microsoft sıfır gün, e-posta sunucusu güvenliği, sistem yöneticisi"
image: "https://images.unsplash.com/photo-1762163516269-3c143e04175c?q=80&w=1600&h=1000&auto=format&fit=crop"
imageAlt: "Microsoft Exchange Sunucularında Sıfır Gün Alarmı – Yeşil ışıklı sunucu kabini"
imageCaption: "Temsili görsel: Yeşil ışıklı sunucu kabini"
imageCredit: "Unsplash"
tur: haber
source: "BleepingComputer"
sourceUrl: "https://www.bleepingcomputer.com/news/security/microsoft-warns-of-exchange-server-zero-day-exploited-in-attacks/"
featured: true
dil: tr
---
Kendi e-posta sunucusunu işleten kurumların acilen kontrol etmesi gereken bir uyarı var. Microsoft, 6 Aralık’ta **Exchange Server**’daki kritik bir sıfır gün açığı için geçici koruma adımlarını paylaştı. Açık saldırılarda kullanılmış durumda.

## Sorun ne?

**CVE-2026-145693** koduyla izlenen zafiyet bir kimlik sahtekârlığı açığı olarak tanımlanıyor. Siteler arası betik çalıştırma (XSS) saldırılarıyla Outlook Web Access, yani tarayıcıdan e-posta kullanan kişiler hedef alınıyor.

Exchange Server Subscription Edition etkileniyor. Exchange 2016 ve 2019 da savunmasız, ancak bu sürümler artık desteklenmiyor ve güvenlik yaması almayacak.

## Ne yapılmalı?

Uyarının yayımlandığı tarihte kalıcı yama henüz yoktu:

- Exchange SE sunucularında Acil Azaltma Hizmeti (EEMS) korumayı otomatik uyguluyor. Açık olduğunu doğrulayın.
- EEMS kullanamayan veya internete kapalı sunucularda güncel EOMT aracıyla önlemi elle uygulayın.
- Desteklenmeyen sürümdeyseniz yükseltme planını öne alın.
- Microsoft’un güvenlik sayfasından kalıcı güncellemenin çıkıp çıkmadığını kontrol edin.

## DigitalHaber yorumu

E-posta sunucusu bir şirketin hafızasıdır. Teklifler, sözleşmeler, parola sıfırlama bağlantıları hep oradan geçer. Bu yüzden saldırganların gözdesi olması şaşırtıcı değil.

Bizi en çok düşündüren, desteği bitmiş sürümleri hâlâ kullanan kurumlar. “Çalışıyor, dokunmayalım” yaklaşımı bilişimde en pahalı tasarruflardan biri. Yama almayan bir sunucu her yeni açıkta biraz daha savunmasız kalıyor.

Küçük işletmelere önerimiz: Sunucuyu yönetecek ekibiniz yoksa bunu açıkça kabul edin. Yönetilen bir hizmete geçmek veya dış destek almak, sahipsiz kalmış bir sunucudan daha güvenlidir.

Çalışanlar için de basit bir uyarı: Beklenmedik bir e-posta açtığınızda tarayıcıda garip bir davranış görürseniz bilgi işlem ekibine hemen haber verin.
