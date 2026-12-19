/* Zarlı Futbol – oyun motoru v2: senaryo tabloları (arayüzden bağımsız, saf JS).
   Her atışta iki zar atılır: kırmızı zar olayın türünü, beyaz zar nasıl geliştiğini seçer (36 senaryo).
   Senaryonun sonucunu çoğu zaman yıldız kontrolü belirler: g = yıldız farkı (±2 ile sınırlı) + bonus.
   Android'e taşırken bu dosya olduğu gibi kullanılabilir (Capacitor/WebView) ya da Kotlin'e çevrilebilir. */
(function (root) {
  'use strict';
  // Maç içindeki bütün şans buradan geçer. Online maçta iki telefon aynı tohumla aynı zarları üretir.
  let RNG = Math.random;
  let DRAWS = 0;
  const rand = () => { DRAWS++; return RNG(); };
  const d6 = () => 1 + Math.floor(rand() * 6);
  const seedRng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

  // ---- Senaryolar: [başlık, kontrol, başarılıysa, başarısızsa]
  // Kontrol: '' = otomatik; sayı n = g ≥ n; 'E3' = hattaki diğer futbolcun 3★+; 'K3'/'K4' = kalecin n★+;
  //          'F0' = en iyi forvetin ★ ≥ rakibin en iyi defansı ★
  // Sonuç: A1-A3 = topla o bölgeye (±bonus); L1-L3 = rakip kendi o bölgesinde başlar; KAL = top bölgede kalır;
  //        SHOT = şut (forvet çeker), USHOT = taşıyan kendisi uzaktan şut, FK = frikik, PEN = penaltı, KOR = korner;
  //        şut tablosunda GOL, TUT (rakip savunmada), TUTH (hızlı oyun, rakip orta sahada), AUT, DIREK (top hücumda kalır)
  //        '|SARI' = markaj yapan rakibe sarı kart, '|KSARI' = topu taşıyana sarı kart
  const ZONES = {
    1: { name: 'Savunma', cats: ['Uzun top', 'Baskı altında', 'Top sürme', 'Kaleci oyunu', 'Faul ve ikili mücadele', 'Kısa pas'], t: [
      ['Uzun top auta gitti', '', 'L1'], ['Uzun top, rakip defans kafayla uzaklaştırdı', '', 'L2'], ['Uzun top hücuma', 0, 'A3', 'L2'],
      ['Uzun top forvete', 'F0', 'A3', 'L1'], ['Defans arkasına uzun top', 2, 'A3+1', 'L1'], ['Kontra atağı!', -1, 'A3+1', 'A2'],
      ['Geri pasta kaleciyle anlaşmazlık', '', 'L3+1'], ['Forvet baskısı', 1, 'KAL', 'L3+1'], ['Pres altında kısa pas', -1, 'A2', 'L3'],
      ['Rakip forvet topa uzandı', 1, 'KAL', 'L3'], ['Taç çizgisine sıkıştı', -2, 'KAL', 'L3'], ['Pres kırıldı!', 1, 'A2+1', 'KAL'],
      ['Top sürerken ayağından açıldı', 2, 'KAL', 'L3+1'], ['Top sürdü', 0, 'A2', 'L3'], ['Çalımla presi kırdı', 3, 'A2+1', 'L3'],
      ['Faul yaptırdı', '', 'A2'], ['Topu sürüp orta sahaya çıktı', -2, 'A2', 'KAL'], ['Çizgiye kadar sürdü', 3, 'A3', 'KAL'],
      ['Kaleciye geri pas', 'K3', 'KAL', 'L3'], ['Kaleci oyunu kurdu', 'K3', 'A2', 'KAL'], ['Kaleci uzun vurdu', 'K4', 'A3', 'L2'],
      ['Kaleciye geri pas, forvet üstüne geldi', -1, 'KAL', 'L3'], ['Kaleci elle oyuna soktu', '', 'A2'], ['Kaleci hızlı oyun başlattı', 'K4', 'A2+1', 'A2'],
      ['Rakip forvetle kafa topu', 1, 'KAL', 'L2'], ['Rakip forvet faul yaptı', '', 'A2|SARI'], ['Orta sahaya havadan top', -3, 'A2', 'L2'],
      ['Forvetten topu temiz aldı', '', 'KAL'], ['İkili mücadeleden çıktı', 0, 'A2+1', 'L2'], ['Kusursuz kontra', '', 'A3+1'],
      ['Yana pas', '', 'KAL'], ['Stoper ile stoper paslaştı', '', 'KAL'], ['Orta sahaya kısa pas', -2, 'A2', 'L3'],
      ['Orta sahaya pas', 0, 'A2', 'KAL'], ['Bek bindirdi', 1, 'A2', 'KAL'], ['Çapraz pas', 2, 'A2+1', 'L3'],
    ] },
    2: { name: 'Orta saha', cats: ['Kısa pas', 'Çalım', 'Sert mücadele', 'Ara pası', 'Kanat', 'İkili mücadele'], t: [
      ['Pas hatası, kontra yedi', '', 'L2+1'], ['Kısa pas, rakip araya girdi', 0, 'KAL', 'L2'], ['Paslaşarak ilerledi', -1, 'A3', 'KAL'],
      ['Duvar pası', 'E3', 'A3+1', 'KAL'], ['Geri pas, oyunu yeniden kurdu', '', 'KAL'], ['Tek dokunuşla hücuma', 2, 'A3', 'L2'],
      ['Çalım denemesi', 3, 'A3', 'L2+1'], ['Rakibi ters ayağa yatırdı', 0, 'A3+1', 'L2'], ['Çalımladı, rakip faulle durdurdu', '', 'A3'],
      ['Topu saklayarak döndü', -2, 'KAL', 'L2'], ['Çalım attı', 1, 'A3', 'L2'], ['İki kişiyi geçti', 2, 'SHOT', 'L2'],
      ['Omuz omuza, top onda kaldı', '', 'KAL'], ['Sert girdi, topu kaptırdı', '', 'L2'], ['Uzak mesafeden frikik kazandı', '', 'FK'],
      ['Mücadeleden sıyrılıp ilerledi', '', 'A3'], ['Top taça çıktı', -1, 'KAL', 'L2'], ['Taktik faul yedi', '', 'A3|SARI'],
      ['Ara pası ofsayta takıldı', '', 'L1'], ['Ara pası, defans kesti', 1, 'SHOT', 'L1'], ['Ara pası forvete', 'F0', 'SHOT', 'L1'],
      ['Mükemmel ara pası', '', 'SHOT+1'], ['Ara pası çok uzun kaldı', '', 'L1'], ['Ara pası, forvet yetişti', 1, 'SHOT', 'KAL'],
      ['Kanattan orta', 1, 'SHOT', 'L1'], ['Kanada açtı', -2, 'A3', 'KAL'], ['Ceza sahası dışında boş kaldı', '', 'USHOT-2'],
      ['Kanat hücumu', 0, 'A3+1', 'L2'], ['Kanat oyuncusu çizgiye indi', '', 'A3+1'], ['Kanada atılan top taça çıktı', -2, 'KAL', 'L2'],
      ['İkili mücadele, top sekti', -1, 'KAL', 'L2+1'], ['İkili mücadele', 0, 'A3', 'L2'], ['Hava topu', -3, 'KAL', 'L2'],
      ['Rakip presi', 0, 'KAL', 'L2'], ['Topu kazanıp hızlı çıktı', 1, 'A3+1', 'KAL'], ['Pres kırıldı, önü boş', '', 'SHOT'],
    ] },
    3: { name: 'Hücum', cats: ['Ceza sahası', 'Çalım', 'Orta', 'Olay', 'Pas oyunu', 'Uzaktan'], t: [
      ['Ceza sahasında yere düştü', 2, 'PEN', 'L1|KSARI'], ['Ceza sahasında boş kaldı', '', 'SHOT+1'], ['Defans son anda kesti', 0, 'SHOT', 'KOR'],
      ['Topu kontrol edemedi', '', 'L1'], ['Kaleciyle karşı karşıya', 1, 'SHOT+3', 'SHOT'], ['Defans topu uzaklaştırdı', -1, 'KOR', 'L2'],
      ['Çalım, defans topu aldı', 2, 'SHOT+1', 'L1'], ['Rakibi yerde bıraktı', '', 'SHOT+2'], ['Çalım denemesi', 0, 'SHOT', 'L1'],
      ['Çalım, kayarak müdahale', 2, 'SHOT', 'KOR'], ['Topu sürdü, şut açısı buldu', -2, 'SHOT', 'L1'], ['Çalım, sert müdahale', '', 'FK|SARI'],
      ['Orta, defans kafayla uzaklaştırdı', 1, 'SHOT', 'L2'], ['Orta, kaleci yakaladı', '', 'L1'], ['Arka direğe orta', '', 'SHOT+1'],
      ['Kanattan içeri kat etti', -1, 'SHOT', 'KAL'], ['Orta kafaya', 1, 'SHOT+1', 'KOR'], ['Çizgiden geri pas', -1, 'SHOT', 'L1'],
      ['Ofsayt', '', 'L1'], ['Tehlikeli bölgede faul', '', 'FK|SARI'], ['Defans hatası', '', 'SHOT+2'],
      ['Ofsayt değil, devam!', '', 'SHOT+1'], ['Forvet sıkıştı, top ayağında', '', 'KAL'], ['Defansın pas hatası', -3, 'SHOT', 'L1'],
      ['Topu orta sahaya geri verdi', '', 'A2'], ['Diğer forvete pas', 'E3', 'SHOT', 'KAL'], ['Pas arası', 0, 'KAL', 'L1'],
      ['Topuk pası', 3, 'SHOT+1', 'L1'], ['Tiki-taka, net pozisyon', '', 'SHOT+1'], ['Duvar pası', 'E3', 'SHOT+1', 'L1'],
      ['Uzaktan şut', '', 'SHOT-2'], ['Uzaktan şut, defans bloke etti', '', 'KOR'], ['Sıkıştı, uzaktan denedi', 1, 'SHOT-1', 'L1'],
      ['Çok yakın markaj', 1, 'SHOT', 'L1'], ['Ceza sahası dışından vole', '', 'SHOT-1'], ['Defans topu kaptı, uzun vurdu', '', 'L2'],
    ] },
    4: { name: 'Şut', cats: ['Plase', 'Sert vuruş', 'Kafa', 'Karşı karşıya', 'Seken top', 'Kaleci'], t: [
      ['Plase, kaleci uzandı', 1, 'GOL', 'TUT'], ['Uzak köşeye plase', 2, 'GOL', 'AUT'], ['Yakın direğe plase', 0, 'GOL', 'KOR'],
      ['Kaleci yanlış tarafa attı', -2, 'GOL', 'KOR'], ['Plase direkten döndü', '', 'DIREK'], ['Zayıf plase', 3, 'GOL', 'TUT'],
      ['Sert vuruş auta', '', 'AUT'], ['Füze gibi şut', 1, 'GOL', 'KOR'], ['Sert şut kalecinin üstüne', 4, 'GOL', 'TUT'],
      ['Üst direk', '', 'DIREK'], ['Sert şut, defans araya girdi', '', 'KOR'], ['Ağları deldi', -1, 'GOL', 'KOR'],
      ['Kafa vuruşu auta', '', 'AUT'], ['Kafa, kaleci kontrol etti', 3, 'GOL', 'TUT'], ['Kafayla gol vuruşu', 1, 'GOL', 'KOR'],
      ['Orta, kaleci çıktı', 2, 'GOL', 'TUTH'], ['Kafa üst direkte', '', 'DIREK'], ['Arka direkte tamamlama', -1, 'GOL', 'AUT'],
      ['Kaleci açıyı kapattı', 2, 'GOL', 'TUTH'], ['Kaleciyi çalımladı', 0, 'GOL', 'KOR'], ['Aşırtma', 1, 'GOL', 'AUT'],
      ['Kaleci çıktı, topu kornere çeldi', '', 'KOR'], ['Aceleci vuruş', 0, 'GOL', 'TUT'], ['Son anda müdahale', '', 'KOR'],
      ['Sekti, kendi kalesine!', '', 'GOL'], ['Top sekip auta çıktı', '', 'KOR'], ['Kalabalıkta kaybolan top', '', 'TUT'],
      ['Dönen topa vurdu', 1, 'GOL', 'TUT'], ['Ofsayt!', '', 'TUT'], ['Kaleci ters köşede kaldı', -2, 'GOL', 'KOR'],
      ['Kaleci uçtu, müthiş kurtarış', '', 'TUTH'], ['Kaleci yumrukladı', '', 'KOR'], ['Kaleci topu elinden kaçırdı', -1, 'GOL', 'KOR'],
      ['Kaleci topu kucakladı', 4, 'GOL', 'TUT'], ['Kaleci çıktı ama yetişemedi', 2, 'GOL', 'TUTH'], ['Kalecinin büyük hatası', '', 'GOL'],
    ] },
  };
  // ---- Korner: kendi 36 senaryosu. Topu forvet karşılar, karşısında rakip defans; kontrol ve sonuç kodları sahadaki gibi.
  //  Kafacı forvet kornerde topu o karşılar ve kontrollerine +1 alır. Kornerde hakem zarı atılmaz.
  const CORNER = { name: 'Korner', cats: ['Ön direk', 'Arka direk', 'Penaltı noktası', 'Kısa korner', 'Kaleci', 'Kargaşa'], t: [
    ['Ön direkte kafa', 0, 'SHOT+1', 'L1'], ['Ön direkte arka direğe uzattı', 0, 'SHOT', 'L2'], ['Ön direkte top sekti', -1, 'SHOT', 'L2'],
    ['Ön direkte rövaşata!', 3, 'SHOT+2', 'KAL'], ['Ön direğe sert orta', -1, 'SHOT', 'KOR'], ['Ön direkte kafa, yine korner', '', 'KOR'],
    ['Arka direkte boş kaldı', '', 'SHOT+2'], ['Arka direğe yüksek orta', 0, 'SHOT+1', 'L1'], ['Arka direkte kafa, kaleci kontrol etti', '', 'TUT'],
    ['Orta uzun kaldı, öbür taça çıktı', '', 'L2'], ['Arka direkte ikili mücadele', -1, 'SHOT+1', 'L1'], ['Arka direkte geri kafa', 2, 'SHOT+1', 'KAL'],
    ['Penaltı noktasında yükseldi', 0, 'SHOT+1', 'L1'], ['Kafa top direğe', '', 'DIREK'], ['Kalabalıkta itiş kakış', 0, 'SHOT', 'L1'],
    ['Ceza sahasında formasından çekildi', 3, 'PEN', 'L1'], ['Seken top önüne düştü', -1, 'SHOT+1', 'L2'], ['Defans kafayla uzaklaştırmaya çalıştı', 0, 'KOR', 'L2'],
    ['Kısa korner, ortaya döndü', 0, 'SHOT', 'KAL'], ['Kısa korner, ceza sahasına daldı', 1, 'SHOT', 'L2'], ['Kısa korner, geri pas', '', 'KAL'],
    ['Kısa korner, uzaktan şut', '', 'USHOT-2'], ['Kısa korner, top kaptırıldı', -1, 'KAL', 'L2+1'], ['Kısa korner, çizgiye indi', 0, 'SHOT', 'KOR'],
    ['Kaleci çıktı, topu yakaladı', '', 'TUT'], ['Kaleci yumrukladı', 0, 'KAL', 'L2'], ['Kaleci çıktı ama topa yetişemedi', '', 'SHOT+2'],
    ['Kaleci topu yine kornere çeldi', '', 'KOR'], ['Kaleciye faul', '', 'L1'], ['Kaleci tereddüt etti', 1, 'SHOT+1', 'TUT'],
    ['Olimpik gol denemesi', 4, 'GOL', 'TUT'], ['Ceza sahasında kargaşa', -1, 'SHOT', 'L1'], ['Seken top, kendi kalesine!', 3, 'GOL', 'KOR'],
    ['Kontra atağa yakalandı', '', 'L3+1'], ['Topu kaptılar, hızlı çıktılar', '', 'L2+1'], ['Uzaklaşan topa vole', 1, 'USHOT-1', 'L2'],
  ] };
  // ---- Duran top tabloları (faulden sonra serbest vuruş ve frikik şutu). 'U' kodu bulunulan bölgeye göredir:
  //  U1 = bir bölge ileri, U2 = iki bölge ileri (en fazla hücum bölgesi). Duran topta hakem zarı atılmaz.
  const FK_BACK = { name: 'Serbest vuruş', cats: ['Kısa pas', 'Uzun top', 'Kanada pas', 'Ara pası', 'Çabuk kullanım', 'Kaleciye geri pas'], t: [
    ['Kısa pasla oyunu kurdu', '', 'KAL'], ['Kısa pas, paslaşarak ilerledi', -1, 'U1', 'KAL'], ['Kısa pas, araya girdiler', -2, 'KAL', 'L2'],
    ['Kısa pas, rakip pres yaptı', 0, 'KAL', 'L2'], ['Kısa pas, boş alana döndü', '', 'U1'], ['Duvar pasıyla çıktı', 1, 'U1+1', 'KAL'],
    ['Uzun top forvete', 1, 'U2', 'L1'], ['Uzun top, defans kafayla uzaklaştırdı', '', 'L2'], ['Uzun top, forvet indirdi', 0, 'U2', 'L1'],
    ['Uzun top çok uzun, auta gitti', '', 'L1'], ['Uzun top, seken topu kaptı', -1, 'U1+1', 'L2'], ['Uzun top, forvet arkaya sarktı', 2, 'U2+1', 'L1'],
    ['Kanada açtı, kanat oyuncusu ilerledi', -1, 'U1', 'KAL'], ['Kanada pas taça çıktı', '', 'L2'], ['Kanada pas, bek bindirdi', 0, 'U1+1', 'KAL'],
    ['Kanat oyuncusu çizgiye kadar gitti', 1, 'U2', 'L2'], ['Kanada pas, rakip kesti', '', 'L2'], ['Kanatta topu sakladı', '', 'KAL'],
    ['Derine ara pası, forvet kaçtı', 2, 'U2+1', 'L1'], ['Ara pası, defans kesti', '', 'L1'], ['Ara pası, forvet yetişti', 1, 'U2', 'L1'],
    ['Ara pası ofsayta takıldı', '', 'L1'], ['Ara pası orta sahaya', -1, 'U1', 'L2'], ['Boşluğa ara pası', 0, 'U2', 'KAL'],
    ['Rakip dizilmeden çabuk kullandı', '', 'U1+1'], ['Çabuk kullandı, hakem tekrarlattı', '', 'KAL'], ['Çabuk kullandı, pas hatası', '', 'L2+1'],
    ['Çabuk kullanım, kontrayı başlattı', 1, 'U2', 'KAL'], ['Çabuk kullandı, topu kaptırdı', -1, 'KAL', 'L2'], ['Çabuk kullandı, boştaki adama', 0, 'U1+1', 'L2'],
    ['Kaleciye geri pas, oyunu yeniden kurdu', '', 'KAL'], ['Kaleci uzun vurdu', 0, 'U1', 'L2'], ['Geri pas, kaleci baskı altında', 'K3', 'KAL', 'L3'],
    ['Kaleci kısa kullandı, sakin çıkış', '', 'KAL'], ['Kaleciyle oyunu kurdu, rakip yerleşti', '', 'KAL'], ['Kaleci boştaki beki buldu', -1, 'U1', 'KAL'],
  ] };
  const FK_FWD = { name: 'Serbest vuruş', cats: ['Ceza sahasına orta', 'Arka direğe orta', 'Kanada pas', 'Kısa pas', 'Çabuk kullanım', 'Uzaktan şut'], t: [
    ['Ortaya kafa vuruşu', 0, 'SHOT+1', 'L1'], ['Orta, defans uzaklaştırdı', '', 'L2'], ['Orta, kaleci çıkıp aldı', '', 'L1'],
    ['Orta, seken top', -1, 'SHOT', 'KAL'], ['Orta, ceza sahasında kargaşa', 0, 'SHOT', 'KOR'], ['Orta kornere sekti', '', 'KOR'],
    ['Arka direkte boş kaldı', 1, 'SHOT+2', 'L1'], ['Arka direkte geri kafa', 0, 'SHOT+1', 'L1'], ['Orta uzun kaldı, auta gitti', '', 'L1'],
    ['Arka direkte ikili mücadele', -1, 'SHOT', 'L2'], ['Arka direkte kafa, kaleci kontrol etti', '', 'L1'], ['Arka direğe orta kornere çelindi', '', 'KOR'],
    ['Kanada pas, orta açtı', 0, 'SHOT', 'L2'], ['Kanat oyuncusu çizgiye indi', '', 'KAL'], ['Kanada pas, korner kazandı', '', 'KOR'],
    ['Kanada pas, topu kaptırdı', -1, 'KAL', 'L2'], ['Kanattan içe kat etti', 1, 'SHOT', 'KAL'], ['Kanada pas taça çıktı', '', 'L2'],
    ['Kısa pas, duvarın yanından şut', 1, 'USHOT', 'L2'], ['Kısa pasla topu sakladı', '', 'KAL'], ['Kısa pas, paslaşarak ceza sahasına', 1, 'SHOT', 'KAL'],
    ['Kısa pas, araya girdiler', -1, 'KAL', 'L2+1'], ['Kısa pas, geri döndü', '', 'KAL'], ['Kısa pas, boştaki adam', 0, 'SHOT', 'KAL'],
    ['Çabuk kullandı, defans dağınık', '', 'SHOT+1'], ['Çabuk kullandı, hakem tekrarlattı', '', 'KAL'], ['Çabuk kullandı, topu kaptırdı', '', 'L2+1'],
    ['Çabuk kullanıp forvete verdi', 1, 'SHOT+1', 'L1'], ['Çabuk kullandı, korner kazandı', '', 'KOR'], ['Çabuk kullandı, ofsayt', '', 'L1'],
    ['Uzaktan şut duvara çarptı', '', 'KOR'], ['Uzaktan şut', 0, 'USHOT', 'L1'], ['Uzaktan sert vuruş', 1, 'USHOT+1', 'L1'],
    ['Uzaktan şut auta gitti', '', 'L1'], ['Uzaktan şut, kaleci kontrol etti', '', 'L1'], ['Uzaktan plase', 2, 'USHOT+1', 'L1'],
  ] };
  const FRIKIK = { name: 'Frikik', cats: ['Duvarın üstünden', 'Kaleci köşesine', 'Duvarın altından', 'Kısa kullanım', 'Ceza sahasına orta', 'Sert vuruş'], t: [
    ['Duvarın üstünden ağlara!', 1, 'GOL', 'TUT'], ['Duvarın üstünden, üst direk', '', 'DIREK'], ['Duvar yükseldi, top sekti', '', 'KOR'],
    ['Top üstten auta gitti', '', 'AUT'], ['Kaleci uçtu, kornere çeldi', '', 'KOR'], ['Köşeye kıvrıldı', 0, 'GOL', 'TUT'],
    ['Kaleci köşesine plase', 0, 'GOL', 'TUT'], ['Kaleci yerinde', '', 'TUT'], ['Kaleci köşesine sert', 1, 'GOL', 'KOR'],
    ['Kaleci ters köşede kaldı', -1, 'GOL', 'TUT'], ['Yan direk!', '', 'DIREK'], ['Kaleci yumrukladı', '', 'KOR'],
    ['Duvar zıpladı, top altından geçti!', 0, 'GOL', 'TUT'], ['Yerden şut duvara çarptı', '', 'KOR'], ['Yerden şut, kaleci tuttu', '', 'TUT'],
    ['Altından sürpriz şut', 1, 'GOL', 'AUT'], ['Duvar topu kesti, kontra', '', 'L2+1'], ['Yerden şut auta gitti', '', 'AUT'],
    ['Kısa kullanım, boştaki adam vurdu', 0, 'SHOT', 'TUT'], ['Kısa kullanım, duvarı geçti', 1, 'SHOT+1', 'L2'], ['Kısa kullanım, topu kaptırdı', '', 'L2+1'],
    ['Kısa kullanım, ceza sahasına pas', 1, 'SHOT+1', 'KOR'], ['Kısa kullanım, uzaktan vurdu', '', 'SHOT-1'], ['Kısa kullanım, rakip araya girdi', -1, 'KOR', 'L2'],
    ['Ortaya kafa, gol!', 2, 'GOL', 'TUT'], ['Orta, kafa vuruşu', 0, 'SHOT+1', 'L1'], ['Orta, kaleci çıkıp aldı', '', 'TUT'],
    ['Orta kornere sekti', '', 'KOR'], ['Orta, defans uzaklaştırdı', '', 'L2'], ['Orta, arka direkte boş', 1, 'SHOT+2', 'AUT'],
    ['Füze gibi frikik!', 1, 'GOL', 'KOR'], ['Sert vuruş duvara çarptı', '', 'KOR'], ['Sert vuruş üstten auta', '', 'AUT'],
    ['Sert vuruş, kaleci çeldi', '', 'KOR'], ['Sert vuruş, kaleci tutamadı', 0, 'GOL', 'TUTH'], ['Sert vuruş üst direkte', '', 'DIREK'],
  ] };
  const OUT_TR = {
    A1: 'Savunmada kaldı', A2: 'Orta sahaya çıktı', A3: 'Hücuma çıktı', KAL: 'Top bölgede kaldı', L1: 'Top rakibe geçti (rakip savunmada)',
    L2: 'Top rakibe geçti (orta sahada)', L3: 'Top rakibe geçti (rakip hücumda!)', SHOT: 'Şut pozisyonu', USHOT: 'Uzaktan şutu kendisi çekecek',
    FK: 'Frikik', PEN: 'Penaltı!', KOR: 'Korner', GOL: 'GOL!', TUT: 'Kaleci tuttu', TUTH: 'Kaleci tuttu, hızlı oyun', AUT: 'Aut', DIREK: 'Direk! Top hücumda kaldı',
  };

  // ---- Yetenekler
  // Her yetenek maçta 2 kez kullanılır (Uçan kaleci 1 kez). Zarlar görüldükten sonra, sonucu değiştirecekse sahibine sorulur.
  const SKILLS = {
    GK: { 'Uçan kaleci': 'Gol olacak şutta kurtarışa +1', 'Hızlı çıkış': 'Tuttuğu topla oyunu orta sahadan +1 ile başlatır', 'Penaltı avcısı': 'Penaltıda doğru köşedeyse kurtarışa +2' },
    DEF: { 'Kayarak müdahale': 'Rakibin şut pozisyonunu yeniden attırır', 'Temiz top': 'Savunmadaki top kaybını "top bende kaldı"ya çevirir', 'Hava hakimi': 'Rakibin korner zarını yeniden attırır' },
    MID: { Maestro: 'Zarlardan birini 1 artırır ya da azaltır', Motor: '"Top bölgede kaldı"yı hücuma çıkışa çevirir', Pres: 'Rakibin "bölgede kaldı"sını top kaybına çevirir' },
    FWD: { Bitirici: 'Şut kontrolüne +1 (penaltıda da)', 'Hızlı': 'Hücumdaki top kaybını yeniden attırır', 'Kafacı': 'Kornerde topu o karşılar, kontrolüne +2' },
  };
  // ---- Uzmanlık: oyuncunun iyi olduğu satırlar (kırmızı zarın seçtiği olay türü). Taşıyan uzmansa o satırda güç farkına
  //  8★ ve üstü +1, altı +½ eklenir. Mücadeleci savunmacı ikili mücadele satırlarında rakibinden aynı kadar düşürür.
  const SPECS = {
    'Pasör': { d: 'Pas satırlarında (kısa pas, ara pası, kanat, uzun top, orta, paslaş) güç farkına +½, 8★ ve üstüyse +1',
      cats: ['Kısa pas', 'Ara pası', 'Kanat', 'Uzun top', 'Orta', 'Pas oyunu', 'Kanada pas', 'Ceza sahasına orta', 'Arka direğe orta'] },
    'Mücadeleci': { d: 'Mücadele satırlarında (sert mücadele, ikili mücadele, baskı altında) +½, 8★ ve üstüyse +1; savunurken rakibe aynı kadar eksi',
      cats: ['Sert mücadele', 'İkili mücadele', 'Faul ve ikili mücadele', 'Baskı altında'] },
    'Çalımcı': { d: 'Çalım, top sürme ve ceza sahasına dalmada +½, 8★ ve üstüyse +1', cats: ['Çalım', 'Top sürme', 'Ceza sahası'] },
  };
  const SPEC_W = { DEF: [['Mücadeleci', 5], ['Pasör', 4], ['Çalımcı', 1]], MID: [['Pasör', 5], ['Mücadeleci', 3], ['Çalımcı', 2]], FWD: [['Çalımcı', 5], ['Pasör', 3], ['Mücadeleci', 2]] };
  const pickSpec = (pos, r) => { const w = SPEC_W[pos]; if (!w || r() < 0.4) return null; let x = r() * w.reduce((t, q) => t + q[1], 0); for (const [k, v] of w) { if ((x -= v) < 0) return k; } return w[0][0]; };
  // Listedeki futbolcuların uzmanlığı oyun tarzına göre (listede olmayan: uzmanlık yok)
  const SPEC_OF = {
    'Alpay Özalan': 'Mücadeleci', 'Bülent Korkmaz': 'Mücadeleci', 'Merih Demiral': 'Mücadeleci', 'Abdülkerim Bardakcı': 'Mücadeleci', 'Gökhan Gönül': 'Mücadeleci', 'Servet Çetin': 'Mücadeleci', 'Emre Aşık': 'Mücadeleci', 'Ozan Kabak': 'Mücadeleci', 'Ümit Davala': 'Mücadeleci', 'Tayfur Havutçu': 'Mücadeleci', 'İsmail Yüksek': 'Mücadeleci', 'Mehmet Topal': 'Mücadeleci', 'Salih Özcan': 'Mücadeleci', 'Berkan Kutlu': 'Mücadeleci', 'Burak Yılmaz': 'Mücadeleci', 'Barış Alper Yılmaz': 'Mücadeleci', 'Cenk Tosun': 'Mücadeleci',
    'Ogün Temizkanoğlu': 'Pasör', 'Fatih Akyel': 'Pasör', 'Zeki Çelik': 'Pasör', 'Hakan Balta': 'Pasör', 'Hasan Ali Kaldırım': 'Pasör', 'Caner Erkin': 'Pasör', 'Hakan Çalhanoğlu': 'Pasör', 'Emre Belözoğlu': 'Pasör', 'Tugay Kerimoğlu': 'Pasör', 'Orkun Kökçü': 'Pasör', 'Okan Buruk': 'Pasör', 'Selçuk İnan': 'Pasör', 'İrfan Can Kahveci': 'Pasör', 'Oğuzhan Özyakup': 'Pasör', 'Enes Ünal': 'Pasör',
    'Ferdi Kadıoğlu': 'Çalımcı', 'Arda Güler': 'Çalımcı', 'Arda Turan': 'Çalımcı', 'Sergen Yalçın': 'Çalımcı', 'Kenan Yıldız': 'Çalımcı', 'Yıldıray Baştürk': 'Çalımcı', 'Kerem Aktürkoğlu': 'Çalımcı', 'Gökdeniz Karadeniz': 'Çalımcı', 'Nihat Kahveci': 'Çalımcı', 'Hami Mandıralı': 'Çalımcı', 'Hasan Şaş': 'Çalımcı', 'Semih Kılıçsoy': 'Çalımcı', 'Cengiz Ünder': 'Çalımcı',
  };
  const specVal = (p) => (R(p) >= 8 ? 1 : 0.5);
  const specOn = (p, cat) => !!(p && p.spec && SPECS[p.spec] && SPECS[p.spec].cats.includes(cat));
  const LIMIT = {}; Object.values(SKILLS).forEach((g) => Object.keys(g).forEach((k) => (LIMIT[k] = 2)));
  LIMIT['Uçan kaleci'] = 1; // kaleci her şutta oyunda: 2 hakla tek başına bir yıldızdan fazla değer katıyordu (sim)
  // Eski kayıtlardaki (sezon, online) yetenek adlarını yenilere çevirir
  const OLD_SKILL = { Refleks: 'Penaltı avcısı', Kedi: 'Uçan kaleci', Libero: 'Hızlı çıkış', Lider: 'Uçan kaleci', 'Soğukkanlı': 'Temiz top', Kayarak: 'Kayarak müdahale',
    Stoper: 'Hava hakimi', Kesici: 'Kayarak müdahale', Dinamo: 'Motor', 'Frikikçi': 'Maestro', Uzaktan: 'Motor', 'Fırsatçı': 'Bitirici' };
  function fixSkills(ps) {
    (ps || []).forEach((p) => { if (!p || !Array.isArray(p.skills) || !SKILLS[p.pos]) return;
      const out = []; p.skills.forEach((k) => { const n = SKILLS[p.pos][k] ? k : OLD_SKILL[k]; if (n && SKILLS[p.pos][n] && !out.includes(n)) out.push(n); }); p.skills = out; });
    return ps;
  }
  const POS = ['GK', 'DEF', 'MID', 'FWD'];
  const POS_TR = { GK: 'Kaleci', DEF: 'Defans', MID: 'Orta saha', FWD: 'Forvet' };
  const NEED = { GK: 1, DEF: 2, MID: 2, FWD: 2 };
  const SIZE = { GK: 4, DEF: 6, MID: 6, FWD: 6 };
  let PRICE = { GK: [0, 2, 4, 9, 16, 20], DEF: [0, 3, 5, 7, 9, 13], MID: [0, 3, 6, 9, 15, 23], FWD: [0, 3, 5, 9, 15, 21] }; // senaryo motoruyla yeniden ayarlandı
  const BUDGET = 60;
  let STAR_CAP = 2, SHOT_CAP = 1; // şutta yıldız etkisi ±1 (kaleci ve forvet tek başına oyunu belirlemesin)

  const FIRST = ['Emre', 'Kaan', 'Burak', 'Mert', 'Arda', 'Can', 'Onur', 'Deniz', 'Ozan', 'Tolga', 'Barış', 'Cem', 'Umut', 'Serdar', 'Yusuf', 'Kerem', 'Eren', 'Alper', 'Batu', 'Efe', 'Doruk', 'Tuna', 'Selim', 'Koray', 'Volkan', 'Sinan', 'Taylan', 'Ege', 'Berk', 'Furkan'];
  const LAST = ['Kaya', 'Demir', 'Çelik', 'Yıldız', 'Aydın', 'Öztürk', 'Arslan', 'Doğan', 'Kılıç', 'Aslan', 'Şahin', 'Koç', 'Kurt', 'Özkan', 'Polat', 'Erdem', 'Tekin', 'Ateş', 'Bulut', 'Güneş', 'Karaca', 'Tunç', 'Duman', 'Sezer', 'Uysal', 'Toprak', 'Ekinci', 'Bozkurt', 'Akın', 'Yalçın'];
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const weighted = () => { const r = Math.random() * 100; return r < 15 ? 1 : r < 40 ? 2 : r < 70 ? 3 : r < 90 ? 4 : 5; };
  // Deneme havuzu: gerçek futbolcu isimleri (yalnızca test için; mağaza sürümünde lisans ya da uydurma isim)
  const NAMES = {
    GK: [[], ['Volkan Babacan', 'Ertuğrul Taşkıran', 'Erce Kardeşler', 'Doğan Alemdar'], ['Muhammed Şengezer', 'Ersin Destanoğlu', 'Günay Güvenç', 'Okan Kocuk'],
      ['Fernando Muslera', 'Altay Bayındır', 'Dominik Livaković', 'Berke Özer'], ['Uğurcan Çakır', 'Mert Günok', 'Jan Oblak', 'Mike Maignan'], ['Alisson', 'Thibaut Courtois', 'Gianluigi Donnarumma', 'Marc-André ter Stegen']],
    DEF: [[], ['Serdar Aziz', 'Caner Erkin', 'Gökhan Gönül', 'Hasan Ali Kaldırım', 'Ömer Bayram'], ['Mert Müldür', 'Kaan Ayhan', 'Ahmetcan Kaplan', 'Onur Bulut', 'Rıdvan Yılmaz'],
      ['Zeki Çelik', 'Ozan Kabak', 'Samet Akaydin', 'Davinson Sánchez', 'Eren Elmalı'], ['Merih Demiral', 'Ferdi Kadıoğlu', 'Abdülkerim Bardakcı', 'Çağlar Söyüncü', 'Milan Škriniar'],
      ['Virgil van Dijk', 'Rúben Dias', 'William Saliba', 'Achraf Hakimi', 'Antonio Rüdiger']],
    MID: [[], ['Mehmet Topal', 'Oğuzhan Özyakup', 'Selçuk İnan', 'Gökhan İnler', 'Emre Belözoğlu'], ['Yusuf Yazıcı', 'Berkan Kutlu', 'Mahmut Tekdemir', 'Efecan Karaca', 'İrfan Can Kahveci'],
      ['İsmail Yüksek', 'Salih Özcan', 'Kerem Aktürkoğlu', 'Fred', 'Sebastian Szymański'], ['Hakan Çalhanoğlu', 'Arda Güler', 'Orkun Kökçü', 'Kenan Yıldız', 'Lucas Torreira'],
      ['Jude Bellingham', 'Kevin De Bruyne', 'Rodri', 'Pedri', 'Florian Wirtz']],
    FWD: [[], ['Burak Yılmaz', 'Mustafa Pektemek', 'Umut Nayir', 'Bafétimbi Gomis', 'Vedat Muriqi'], ['Enes Ünal', 'Halil Dervişoğlu', 'Umut Bozok', 'Ahmed Kutucu', 'Cengiz Ünder'],
      ['Cenk Tosun', 'Mauro Icardi', 'Dušan Tadić', 'Ciro Immobile', 'Semih Kılıçsoy'], ['Victor Osimhen', 'Lautaro Martínez', 'Vinícius Júnior', 'Edin Džeko', 'Barış Alper Yılmaz'],
      ['Kylian Mbappé', 'Erling Haaland', 'Harry Kane', 'Mohamed Salah', 'Lamine Yamal']],
  };
  let taken = new Set(); // başka takımlarda oynayan isimler; havuz bunları vermez
  function setTaken(list) { taken = new Set(list); }
  function realName(pos, star, used) {
    for (const d of [0, 1, -1, 2, -2, 3, -3, 4, -4]) {
      const free = (NAMES[pos][star + d] || []).filter((n) => !used.has(n));
      if (free.length) return pick(free);
    }
    let n; do n = pick(FIRST) + ' ' + pick(LAST); while (used.has(n));
    return n;
  }
  let uid = 0;
  function makePlayer(pos, star, skills, used) {
    const n = star <= 2 ? 0 : star <= 4 ? 1 : 2;
    const pool = Object.keys(SKILLS[pos]);
    const sk = skills ? skills.slice() : [];
    while (!skills && sk.length < n && pool.length) sk.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    return { id: 'p' + (++uid).toString(36) + Math.random().toString(36).slice(2, 7), pos, star, skills: sk, spec: pickSpec(pos, Math.random), price: PRICE[pos][star], name: realName(pos, star, used || taken) };
  }
  const cheapest = (pool) => POS.reduce((t, p) => t + pool.filter((x) => x.pos === p).map((x) => x.price).sort((a, b) => a - b).slice(0, NEED[p]).reduce((a, b) => a + b, 0), 0);
  function makePool() {
    for (;;) {
      const pool = [], used = new Set(taken);
      POS.forEach((p) => { for (let i = 0; i < SIZE[p]; i++) { const x = makePlayer(p, weighted(), null, used); used.add(x.name); pool.push(x); } });
      pool.sort((a, b) => POS.indexOf(a.pos) - POS.indexOf(b.pos) || b.star - a.star);
      if (cheapest(pool) <= BUDGET) return pool;
    }
  }
  const STRATS = [
    ['Dengeli', ['GK', 'MID', 'FWD', 'DEF'], 3], ['Yıldız forvet', ['FWD', 'MID', 'GK', 'DEF']], ['Kaleci + defans', ['GK', 'DEF', 'MID', 'FWD']],
    ['Orta saha', ['MID', 'FWD', 'GK', 'DEF']], ['Kaleci + forvet', ['GK', 'FWD', 'MID', 'DEF']],
  ];
  function aiDraft(pool, strat) {
    const [name, order, target] = strat || pick(STRATS);
    const avail = {}; POS.forEach((p) => (avail[p] = pool.filter((x) => x.pos === p)));
    const slots = []; order.forEach((p) => { for (let i = 0; i < NEED[p]; i++) slots.push(p); });
    let money = BUDGET; const tm = [];
    slots.forEach((p, i) => {
      const rest = {}; slots.slice(i + 1).forEach((q) => (rest[q] = (rest[q] || 0) + 1));
      const reserve = Object.keys(rest).reduce((t, q) => t + avail[q].map((x) => x.price).sort((x, y) => x - y).slice(q === p ? 1 : 0, (q === p ? 1 : 0) + rest[q]).reduce((u, v) => u + v, 0), 0);
      const opts = avail[p].filter((x) => x.price <= money - reserve);
      if (target) opts.sort((a, b) => Math.abs(a.star - target) - Math.abs(b.star - target) || b.star - a.star);
      else opts.sort((a, b) => b.star - a.star);
      const x = opts[0] || avail[p].slice().sort((a, b) => a.price - b.price)[0];
      avail[p] = avail[p].filter((y) => y !== x); tm.push(x); money -= x.price;
    });
    return { name, players: tm.map((x) => ({ ...x, id: x.id + 'b' + Math.random().toString(36).slice(2, 5) })) }; // fantezi lig gibi: aynı kart birden fazla takımda olabilir; id ayrı kalsın
  }

  // ---- Türkiye listesi: herkesin seçtiği sabit oyuncu listesi (deneme için gerçek isimler)
  const TR_LIST = { // güç 1–10 (10 yıldız)
    GK: [['Rüştü Reçber', 10], ['Uğurcan Çakır', 9], ['Volkan Demirel', 8], ['Mert Günok', 8], ['Altay Bayındır', 7], ['Ömer Çatkıç', 6], ['Engin İpekoğlu', 6], ['Hayrettin Demirbaş', 6],
      ['Volkan Babacan', 5], ['Onur Recep Kıvrak', 5], ['Ersin Destanoğlu', 4], ['Günay Güvenç', 4], ['Ertuğrul Taşkıran', 3]],
    DEF: [['Alpay Özalan', 9], ['Bülent Korkmaz', 9], ['Merih Demiral', 9], ['Ferdi Kadıoğlu', 8], ['Ogün Temizkanoğlu', 8], ['Fatih Akyel', 7], ['Abdülkerim Bardakcı', 7], ['Gökhan Gönül', 7], ['Zeki Çelik', 7],
      ['Hakan Balta', 6], ['Servet Çetin', 6], ['Emre Aşık', 6], ['Ozan Kabak', 6], ['Serdar Aziz', 5], ['Hasan Ali Kaldırım', 5], ['Mert Müldür', 5], ['Caner Erkin', 5], ['Ömer Bayram', 4], ['Samet Akaydin', 4]],
    MID: [['Hakan Çalhanoğlu', 10], ['Arda Güler', 9], ['Arda Turan', 9], ['Emre Belözoğlu', 9], ['Tugay Kerimoğlu', 8], ['Sergen Yalçın', 8], ['Orkun Kökçü', 8], ['Kenan Yıldız', 8],
      ['Okan Buruk', 7], ['Selçuk İnan', 7], ['Ümit Davala', 7], ['Yıldıray Baştürk', 7], ['Kerem Aktürkoğlu', 7], ['Tayfur Havutçu', 6], ['İsmail Yüksek', 6], ['Mehmet Topal', 6], ['Gökdeniz Karadeniz', 6], ['İrfan Can Kahveci', 6],
      ['Oğuzhan Özyakup', 5], ['Yusuf Yazıcı', 5], ['Salih Özcan', 5], ['Berkan Kutlu', 4], ['Mahmut Tekdemir', 3]],
    FWD: [['Metin Oktay', 10], ['Tanju Çolak', 9], ['Burak Yılmaz', 9], ['Nihat Kahveci', 8], ['Barış Alper Yılmaz', 8], ['Hami Mandıralı', 7], ['Cenk Tosun', 7], ['Hasan Şaş', 7],
      ['Umut Bulut', 6], ['Okan Yılmaz', 6], ['Semih Şentürk', 6], ['Semih Kılıçsoy', 6], ['Enes Ünal', 6], ['Cengiz Ünder', 6], ['Halil Dervişoğlu', 5], ['Mustafa Pektemek', 4], ['Umut Nayir', 4], ['Ahmed Kutucu', 3]],
  };
  // 10'luk güç: iç hesapta yıldız = güç / 2 (yarım yıldızlar). Tek sayılar iki fiyatın ortası.
  const R = (p) => p.r || p.star * 2;
  const ADJ10 = { 6: 1, 7: 1, 9: -3, 10: -4 }; // sabit listede tek strateji baskın olmasın diye (sim: stratejiler %37–59)
  const price10 = (pos, r) => Math.max(1, base10(pos, r) + (ADJ10[r] || 0));
  const base10 = (pos, r) => r % 2 === 0 ? PRICE[pos][r / 2] : r === 1 ? Math.max(1, PRICE[pos][1] - 1) : Math.round((PRICE[pos][(r - 1) / 2] + PRICE[pos][(r + 1) / 2]) / 2);
  const seeded = (str) => { let h = 2166136261; for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; };
  function makeList() { // her çağrıda aynı kartlar: yıldız ve özellik isme bağlı, hiç değişmez
    const out = [];
    POS.forEach((pos) => TR_LIST[pos].forEach(([name, g], i) => {
      const r = seeded(name), n = g <= 4 ? 0 : g <= 8 ? 1 : 2, opts = Object.keys(SKILLS[pos]), sk = [];
      while (sk.length < n && opts.length) sk.push(opts.splice(Math.floor(r() * opts.length), 1)[0]);
      out.push({ id: 'c' + pos + i, pos, r: g, star: g / 2, skills: sk, spec: SPEC_OF[name] || null, price: price10(pos, g), name });
    }));
    return out.sort((a, b) => POS.indexOf(a.pos) - POS.indexOf(b.pos) || b.star - a.star || b.price - a.price);
  }
  const stratByName = (n) => STRATS.find((s) => s[0] === n) || STRATS[0];

  // ---- Maç durumu
  const LINE = { 1: 'DEF', 2: 'MID', 3: 'FWD' };
  const MARK = { 1: 'FWD', 2: 'MID', 3: 'DEF' };
  const TICKS = 40;
  function newMatch(teamA, teamB) {
    const kick = rand() < 0.5 ? 0 : 1;
    const m = { teams: [teamA, teamB], g: [0, 0], tick: 0, pos: kick, z: 2, bonus: 0, shooter: null, kick, pen: false,
      last: [null, null], uses: {}, cards: {}, off: {}, log: [], over: false, pending: null, last_roll: null,
      stats: [{ shots: 0, cards: 0 }, { shots: 0, cards: 0 }], scorers: [] };
    say(m, `Yazı-tura: ${kick === 0 ? 'top sende' : 'top bilgisayarda'}. Maç orta sahadan başlıyor.`);
    return m;
  }
  const say = (m, t, cls) => m.log.unshift({ t, cls, tick: m.tick });
  const onPitch = (m, t) => m.teams[t].filter((p) => !m.off[p.id]);
  function line(m, t, pos) {
    const ps = onPitch(m, t).filter((p) => p.pos === pos);
    if (ps.length) return ps;
    return onPitch(m, t).filter((p) => p.pos !== 'GK').sort((a, b) => b.star - a.star).slice(0, 1);
  }
  const gk = (m, t) => m.teams[t].find((p) => p.pos === 'GK');
  const has = (p, k) => !!p && p.skills.includes(k);
  const left = (m, p, k) => (LIMIT[k] || 99) - (m.uses[p.id + k] || 0);
  const can = (m, p, k) => has(p, k) && left(m, p, k) > 0;
  const use = (m, p, k) => (m.uses[p.id + k] = (m.uses[p.id + k] || 0) + 1);
  const best = (ps) => ps.slice().sort((a, b) => b.star - a.star)[0];

  function carriers(m) {
    if (m.z === 4) return m.shooter ? [m.shooter] : line(m, m.pos, 'FWD');
    const ps = line(m, m.pos, LINE[m.z]);
    if (m.z === 3 && m.corner) { const kf = ps.find((p) => has(p, 'Kafacı')); if (kf) return [kf]; }
    const ok = ps.filter((p) => p.id !== m.last[m.pos]);
    return ok.length ? ok : ps;
  }
  function markers(m) {
    if (m.z === 4) return [gk(m, 1 - m.pos)];
    const ps = line(m, 1 - m.pos, MARK[m.z]);
    if (m.z === 3 && m.corner) { const hv = ps.find((p) => has(p, 'Hava hakimi')); if (hv) return [hv]; } // kornerde hava topunu o karşılar
    return ps;
  }

  // ---- Bir senaryoyu çözer (aktif yetenekler hariç)
  function parse(code) {
    const [main, card] = code.split('|');
    const mm = main.match(/^([A-Z]+?)(\d?)([+-]\d)?$/);
    return { k: mm[1], n: mm[2] ? +mm[2] : 0, b: mm[3] ? +mm[3] : 0, card: card || null, code };
  }
  // Hangi tablo: korner, frikik şutu, serbest vuruş (faulden sonra) ya da bölgenin kendi tablosu
  const tableOf = (m) => (m.z === 3 && m.corner ? CORNER : m.z === 4 && m.fkShot && !m.pen ? FRIKIK : m.sp && m.z < 4 ? (m.z === 3 ? FK_FWD : FK_BACK) : ZONES[m.z]);
  const rel = (o, z) => { if (o.k !== 'U') return o; const n = Math.min(3, z + o.n); return n === z && !o.b ? parse('KAL') : parse('A' + n + (o.b ? (o.b > 0 ? '+' : '') + o.b : '')); };
  function evaluate(m, c, mk, red, white, adj) {
    const z = m.z, me = m.pos, op = 1 - me, kor = z === 3 && !!m.corner, TB = tableOf(m), sc = TB.t[(red - 1) * 6 + (white - 1)];
    const [title, chk, okc, failc] = sc;
    const cap = z === 4 ? SHOT_CAP : STAR_CAP, starG = Math.max(-cap, Math.min(cap, (R(c) - R(mk)) / 2));
    const man = z === 4 ? 0 : Math.max(-2, Math.min(2, onPitch(m, me).length - onPitch(m, op).length)); // kırmızı kart: eksik oyuncu başına ±1
    const cat = TB.cats[red - 1], sA = z < 4 && specOn(c, cat) ? specVal(c) : 0, sD = z < 4 && mk.spec === 'Mücadeleci' && specOn(mk, cat) ? specVal(mk) : 0, spc = sA - sD; // uzmanlık
    const g = starG + m.bonus + adj + man + spc;
    let pass = null, chkTxt = '';
    if (chk === '') pass = true;
    else if (typeof chk === 'number') {
      const half = g === chk - 0.5; // yarım eksik: beyaz zar çiftse geçer
      pass = g >= chk || (half && white % 2 === 0);
      const sg = (v) => (v >= 0 ? '+' : '−') + (Math.floor(Math.abs(v)) || (Math.abs(v) % 1 ? '' : '0')) + (Math.abs(v) % 1 ? '½' : ''), parts = [`güç ${R(c)}−${R(mk)} = ${sg(starG)}${starG !== (R(c) - R(mk)) / 2 ? ` (en fazla ±${cap})` : ''}`];
      if (m.bonus) parts.push(`bonus ${sg(m.bonus)}`);
      if (man) parts.push(`${man > 0 ? 'sayı üstünlüğü' : 'eksik oyuncu'} ${sg(man)}`);
      if (adj) parts.push(`yetenek ${sg(adj)}`);
      if (sA) parts.push(`${c.spec} ${sg(sA)}`);
      if (sD) parts.push(`rakip ${mk.spec} ${sg(-sD)}`);
      chkTxt = `fark ${sg(g)} [${parts.join(', ')}], gereken ${sg(chk)}${half ? ` · yarım eksik: beyaz zar ${white % 2 === 0 ? 'çift, geçti' : 'tek, olmadı'}` : ''}`;
    }
    else if (chk === 'E3') { const o = line(m, me, c.pos).find((p) => p !== c); pass = !!o && R(o) >= 6; chkTxt = `takım arkadaşı ${o ? R(o) + '★' : 'yok'}, gereken 6★`; }
    else if (chk[0] === 'K') { const k = gk(m, me), n = +chk[1]; pass = R(k) >= 2 * n; chkTxt = `kalecin ${R(k)}★, gereken ${2 * n}★`; }
    else if (chk === 'F0') { const f = best(line(m, me, 'FWD')), d = best(line(m, op, 'DEF')); pass = R(f) >= R(d); chkTxt = `forvetin ${R(f)}★, rakip defans ${R(d)}★`; }
    const out = rel(parse(pass ? okc : failc), z), note = '', uses = [];
    return { dice: [red, white], title, cat, spc, chk, pass, chkTxt, out, note, uses, adj, g, corner: kor, tb: TB, sp: TB === FK_BACK || TB === FK_FWD || TB === FRIKIK ? TB.name : null };
  }

  // ---- Taktik: iki kırmızı zar atılır, saldıran birini seçer (penaltı ve korner hariç; çift gelirse seçim yok)
  const TAC = { on: true, shot: true };
  const tacOk = (m) => TAC.on && !m.over && !(m.z === 4 && (m.pen || !TAC.shot)) && !(m.z === 3 && m.corner);
  function offer(m, allow) { // allow: yalnızca bu satırlar (serbest vuruşta açık oyun satırları gelmez)
    const one = () => { let v = d6(); if (allow && allow.length) while (!allow.includes(v)) v = d6(); return v; };
    const a = one(), b = one(); return a === b ? [a] : [a, b]; }
  function rowEV(m, c, mk, red) { let s = 0; for (let w = 1; w <= 6; w++) s += value(evaluate(m, c, mk, red, w, 0).out, m.z); return s / 6; }
  function aiRed(m, c, mk, reds) { let b = reds[0], bv = rowEV(m, c, mk, b); for (const r of reds.slice(1)) { const v = rowEV(m, c, mk, r); if (v > bv + 1e-9) { b = r; bv = v; } } return b; }

  function roll(m, c, mk, dirs, red) {
    if (m.over) return;
    const pen = m.z === 4 && m.pen;
    if (pen && !dirs) dirs = { a: aiPenDir(), k: aiPenDir() }; // bilgisayar-bilgisayar maçı
    const r = pen ? penEval(m, c, mk, d6(), d6(), dirs) : evaluate(m, c, mk, red || d6(), d6(), 0); // red: taktik kartıyla seçilen kırmızı zar
    m.touch = m.touch || {}; [c, mk].forEach((p) => p && (m.touch[p.id] = (m.touch[p.id] || 0) + 1));
    m.pending = { c, mk, r, phase: 'att', field: m.z < 4, dirs: pen ? dirs : null };
    m.last_roll = { c, mk, r, z: m.z, pen: m.pen };
    return m.pending;
  }
  function rerollBoth(m) { const P = m.pending; P.r = P.dirs ? penEval(m, P.c, P.mk, d6(), d6(), P.dirs, P.r.adj) : evaluate(m, P.c, P.mk, d6(), d6(), P.r.adj); }

  // ---- Penaltı: atan ve kaleci, birbirinin seçimini görmeden aynı anda köşe seçer (sol, orta, sağ). Sonra iki zar atılır.
  //  Farklı yer: kaleci ters köşede kaldı. Kırmızı zar 1 gelirse top auta gider, yoksa gol.
  //  Aynı yer: kaleci doğru tahmin etti. Kırmızı zar + fark 4 ya da üstüyse yine gol, değilse kurtarış
  //    (beyaz zar çiftse kaleci tutar, tekse çeler ve rakip hızlı çıkar). Yarım eksikte beyaz zar çiftse geçer.
  //  Fark = güç farkı (en fazla ±1). Bitirici kullanılırsa +1, Penaltı avcısı kullanılırsa −2.
  //  İki taraf da rastgele seçerse gol oranı yaklaşık %72 (eşit güçte).
  const PEN_DIRS = ['sol', 'orta', 'sag'];
  const PEN_CATS = ['Kötü vuruş', 'Zayıf vuruş', 'Ortalama vuruş', 'İyi vuruş', 'Sert vuruş', 'Köşeye füze'];
  const SHOT_TO = { sol: 'sola', orta: 'ortaya', sag: 'sağa' }, DIVE_TO = { sol: 'sola atladı', orta: 'ortada bekledi', sag: 'sağa atladı' };
  const aiPenDir = () => PEN_DIRS[Math.floor(Math.random() * 3)]; // en iyi strateji: tahmin edilemez olmak
  const penText = (d) => `${SHOT_TO[d.a] || '?'} vurdu, kaleci ${DIVE_TO[d.k] || '?'}`;
  function penEval(m, c, mk, red, white, dirs, adj) {
    adj = adj || 0;
    const same = dirs.a === dirs.k, starG = Math.max(-SHOT_CAP, Math.min(SHOT_CAP, (R(c) - R(mk)) / 2));
    const g = starG + adj, need = 4 - g;
    const sg = (v) => (v >= 0 ? '+' : '−') + (Math.floor(Math.abs(v)) || (Math.abs(v) % 1 ? '' : '0')) + (Math.abs(v) % 1 ? '½' : '');
    let title, code, pass, chkTxt;
    if (!same) {
      pass = red !== 1;
      title = pass ? (dirs.a === 'orta' ? 'Ortaya vurdu, kaleci yere yattı' : 'Kaleci ters köşede kaldı') : 'Kaleci ters köşede ama top auta gitti';
      code = pass ? 'GOL' : 'AUT';
      chkTxt = `${penText(dirs)} · farklı yer: kırmızı zar 1 değilse gol`;
    } else {
      const half = need % 1 !== 0 && red === need - 0.5;
      pass = red >= need || (half && white % 2 === 0);
      title = pass ? (dirs.a === 'orta' ? 'Ortadan sert vurdu, kaleci kıpırdayamadı' : 'Kaleci köşeyi bildi ama yetişemedi')
        : dirs.a === 'orta' ? 'Ortaya vurdu, kaleci yerinde bekliyordu' : white % 2 === 0 ? 'Kaleci köşeyi bildi, topu kucakladı' : 'Kaleci köşeyi bildi, müthiş kurtarış';
      code = pass ? 'GOL' : white % 2 === 0 || dirs.a === 'orta' ? 'TUT' : 'TUTH';
      const parts = [`güç ${R(c)}−${R(mk)} = ${sg(starG)}`];
      if (adj) parts.push(`yetenek ${sg(adj)}`);
      chkTxt = `${penText(dirs)} · aynı yer: kırmızı zar ${red} + fark ${sg(g)} [${parts.join(', ')}], gol için 4 gerekir${half ? ` · yarım eksik: beyaz zar ${white % 2 === 0 ? 'çift, geçti' : 'tek, olmadı'}` : ''}`;
    }
    return { dice: [red, white], title, cat: PEN_CATS[red - 1], chk: 'PEN', pass, chkTxt, out: parse(code), note: '', uses: [], adj, g, dirs, pen: true };
  }
  // Penaltıda gol olasılığı: köşeler belliyse kesin hesap, değilse kalecinin rastgele seçtiği varsayılır
  function penGoal(m, c, mk, dirs) {
    let s = 0, n = 0;
    const ks = dirs && dirs.k ? [dirs.k] : PEN_DIRS;
    for (const k of ks) for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) { n++; if (penEval(m, c, mk, a, b, { a: dirs && dirs.a ? dirs.a : 'sol', k }).out.k === 'GOL') s++; }
    return s / n;
  }

  // ---- Yetenek kartları: zarlar görüldükten sonra, sonucu değiştirecekse sorulur. Önce saldıran, sonra savunan karar verir.
  const hak = (m, p, k) => `${left(m, p, k)} hak`;
  const reEval = (m, P, dice, adj) => (P.dirs ? penEval(m, P.c, P.mk, dice[0], dice[1], P.dirs, adj) : evaluate(m, P.c, P.mk, dice[0], dice[1], adj));
  const GOODK = ['GOL', 'SHOT', 'USHOT', 'FK', 'PEN', 'KOR', 'DIREK'];
  function attOptions(m) {
    const P = m.pending, { c, r } = P, z = m.z, o = r.out, opts = [], v0 = value(o, z);
    const plus = (k, id, n, txt) => { // kontrole +n: yalnızca sonucu iyileştiriyorsa
      if (!can(m, c, k) || r.chk === '' || (typeof r.chk !== 'number' && r.chk !== 'PEN')) return;
      const r2 = reEval(m, P, r.dice, r.adj + n);
      if (r2.out.code !== o.code && value(r2.out, z) > v0) opts.push({ id, label: `${txt} → ${r2.title} (${outText(r2.out)}) · ${hak(m, c, k)}`, always: true });
    };
    if (z === 1 && o.k === 'L' && can(m, c, 'Temiz top')) opts.push({ id: 'temiz', label: `Temiz top: topu kaptırma, sende kalsın · ${hak(m, c, 'Temiz top')}`, always: true });
    if (z === 2 && o.k === 'KAL' && can(m, c, 'Motor')) opts.push({ id: 'motor', label: `Motor: bölgede kalma, hücuma çık · ${hak(m, c, 'Motor')}`, always: true });
    if (z === 3 && o.k === 'L' && can(m, c, 'Hızlı')) opts.push({ id: 'hizli', label: `Hızlı: top kaybını yeniden at · ${hak(m, c, 'Hızlı')}`, always: true });
    if (z === 3 && m.corner) plus('Kafacı', 'kafaci', 2, 'Kafacı +2');
    if (z === 4) plus('Bitirici', 'bitirici', 1, 'Bitirici +1');
    if (z < 4 && can(m, c, 'Maestro')) {
      [[0, 1], [0, -1], [1, 1], [1, -1]].forEach(([i, d]) => {
        const dc = r.dice.slice(); dc[i] += d; if (dc[i] < 1 || dc[i] > 6) return;
        const r2 = evaluate(m, c, P.mk, dc[0], dc[1], r.adj);
        if (r2.out.code !== o.code) opts.push({ id: `maestro${i}${d > 0 ? '+' : '-'}`, label: `Maestro: ${i ? 'beyaz' : 'kırmızı'} zar ${dc[i]} → ${r2.title} (${outText(r2.out)}) · ${hak(m, c, 'Maestro')}`, val: value(r2.out, z) });
      });
    }
    return opts;
  }
  function defOptions(m) {
    const P = m.pending, { mk, r } = P, z = m.z, o = r.out, opts = [];
    if (z === 2 && o.k === 'KAL' && can(m, mk, 'Pres')) opts.push({ id: 'pres', label: `Pres: topu kap · ${hak(m, mk, 'Pres')}`, always: true });
    if (z === 3 && ['SHOT', 'USHOT', 'FK', 'PEN'].includes(o.k) && can(m, mk, 'Kayarak müdahale')) opts.push({ id: 'kayarak', label: `Kayarak müdahale: şut pozisyonunu yeniden attır · ${hak(m, mk, 'Kayarak müdahale')}`, always: true });
    if (z === 3 && m.corner && GOODK.includes(o.k) && can(m, mk, 'Hava hakimi')) opts.push({ id: 'hava', label: `Hava hakimi: korner zarını yeniden attır · ${hak(m, mk, 'Hava hakimi')}`, always: true });
    if (z === 4 && o.k === 'GOL' && can(m, mk, 'Uçan kaleci') && (typeof r.chk === 'number' || r.chk === 'PEN')) {
      const r2 = reEval(m, P, r.dice, r.adj - 1);
      if (r2.out.k !== 'GOL') opts.push({ id: 'ucan', label: `Uçan kaleci −1 → ${r2.title} (${outText(r2.out)}) · ${hak(m, mk, 'Uçan kaleci')}`, always: true });
    }
    if (z === 4 && P.dirs && o.k === 'GOL' && can(m, mk, 'Penaltı avcısı')) {
      const r2 = reEval(m, P, r.dice, r.adj - 2);
      if (r2.out.k !== 'GOL') opts.push({ id: 'avci', label: `Penaltı avcısı −2 → ${r2.title} · ${hak(m, mk, 'Penaltı avcısı')}`, always: true });
    }
    if (z === 4 && ['TUT', 'TUTH'].includes(o.k) && !P.fast && can(m, mk, 'Hızlı çıkış')) opts.push({ id: 'cikis', label: `Hızlı çıkış: oyunu orta sahadan +1 ile başlat · ${hak(m, mk, 'Hızlı çıkış')}`, always: true });
    return opts;
  }
  function applyOption(m, id) {
    const P = m.pending, { c, mk } = P, r = P.r;
    const swap = (code, note) => { P.r = Object.assign({}, r, { out: parse(code), note }); };
    if (id === 'temiz') { use(m, c, 'Temiz top'); swap('KAL', 'Temiz top: hata yok, top bizde kaldı'); }
    if (id === 'motor') { use(m, c, 'Motor'); swap('A3', 'Motor: durmadı, hücuma çıktı'); }
    if (id === 'hizli') { use(m, c, 'Hızlı'); rerollBoth(m); P.r.note = 'Hızlı: yeniden atıldı'; }
    if (id === 'kafaci') { use(m, c, 'Kafacı'); P.r = reEval(m, P, r.dice, r.adj + 2); P.r.note = 'Kafacı +2'; }
    if (id === 'bitirici') { use(m, c, 'Bitirici'); P.r = reEval(m, P, r.dice, r.adj + 1); P.r.note = 'Bitirici +1'; }
    if (id.startsWith('maestro')) {
      use(m, c, 'Maestro'); const i = +id[7], d = id[8] === '+' ? 1 : -1, dc = r.dice.slice(); dc[i] += d;
      P.r = evaluate(m, c, mk, dc[0], dc[1], r.adj); P.r.note = 'Maestro zarı değiştirdi';
    }
    if (id === 'pres') { use(m, mk, 'Pres'); swap('L2', 'Pres: rakip topu kaptı'); }
    if (id === 'kayarak') { use(m, mk, 'Kayarak müdahale'); rerollBoth(m); P.r.note = 'Kayarak müdahale: yeniden atıldı'; }
    if (id === 'hava') { use(m, mk, 'Hava hakimi'); rerollBoth(m); P.r.note = 'Hava hakimi: korner yeniden atıldı'; }
    if (id === 'ucan') { use(m, mk, 'Uçan kaleci'); P.r = reEval(m, P, r.dice, r.adj - 1); P.r.note = 'Uçan kaleci −1'; }
    if (id === 'avci') { use(m, mk, 'Penaltı avcısı'); P.r = reEval(m, P, r.dice, r.adj - 2); P.r.note = 'Penaltı avcısı −2'; }
    if (id === 'cikis') { use(m, mk, 'Hızlı çıkış'); P.fast = true; P.r = Object.assign({}, r, { note: 'Hızlı çıkış: kaleci oyunu orta sahadan +1 ile başlatacak' }); }
    m.last_roll = { c, mk, r: P.r, z: m.z, pen: m.pen };
    return P.r;
  }
  // Sonucun saldıran için değeri (yapay zekâ kararları için)
  function value(o, z) {
    switch (o.k) {
      case 'GOL': return 10; case 'A': return o.n + 0.3 * o.b; case 'KAL': return z;
      case 'L': return -o.n - 0.3 * o.b; case 'SHOT': case 'USHOT': return 4 + 0.3 * o.b; case 'FK': return 3.8; case 'PEN': return 6;
      case 'KOR': return 3.5; case 'DIREK': return 3; case 'TUT': case 'AUT': return -1; case 'TUTH': return -2;
    }
    return 0;
  }
  function aiChoose(m, opts) {
    const r = m.pending.r; let pickO = null, bv = value(r.out, m.z);
    for (const o of opts) {
      if (o.always) return o.id;
      if (o.val !== undefined && o.val > bv + 0.5) { bv = o.val; pickO = o.id; }
    }
    return pickO;
  }
  const kediAvailable = () => false; // eski arayüz: kaleci yetenekleri artık defOptions içinde
  function useKedi() {}

  function outText(o) {
    let t = OUT_TR[o.k + (o.n || '')] || OUT_TR[o.k] || o.k;
    if (o.b) t += ` (${o.b > 0 ? '+' : ''}${o.b})`;
    return t;
  }
  function card(m, p) {
    if (!p || p.pos === 'GK') return '';
    m.cards[p.id] = (m.cards[p.id] || 0) + 1;
    m.stats[m.teams[0].includes(p) ? 0 : 1].cards++;
    if (m.cards[p.id] >= 2) { m.off[p.id] = true; return ` · ${p.name} ikinci sarıdan KIRMIZI kart!`; }
    return ` · ${p.name} sarı kart gördü`;
  }

  // Sonucu uygular (saha ve şut aynı yoldan)

  // ---- Hakem: belli durumlarda sarı "hakem zarı" atılır
  //  Ofsayt: ara pası ya da uzun topla hücuma çıkarken veya şut pozisyonu bulunurken → 1 gelirse ofsayt (top rakip kalecide).
  //  Faul: güçler denkse (en fazla 1 puan fark) ikili mücadelede → 1 savunma faulü, 6 hücum faulü.
  //  Kart: faulden sonra ikinci zar → 5 sarı, 6 sarı (ceza sahasında gol fırsatını önleyen faulde direkt kırmızı).
  //  Ceza sahasında savunma faulü ancak ikinci zar 4+ ise penaltı olur.
  //  Kırmızı kart: eksik kalan takım sahadaki her kontrolde −1 (rakip +1).
  const OFF_CATS = new Set(['Uzun top', 'Ara pası']); // hakem ofsayta yalnızca ileri ara pasında ve uzun topta bakar
  const DUEL_CATS = new Set(['Faul ve ikili mücadele', 'İkili mücadele', 'Ceza sahası', 'Olay']);
  const REF = { offside: 1, foulDef: 1, foulAtt: 6, card: 5, var: 1 };
  const refDie = d6;
  // Hakem iki zarla karar verir ve ikinci zar birinciyle hiç çelişmez:
  //  1. Hakem zarı (yd) NE olduğuna karar verir.
  //     Ofsayt şüphesi (ara pası / uzun topla hücuma çıkış ya da şut pozisyonu): 1 ofsayt, 2–6 devam.
  //     Faul şüphesi (güçler denk ikili mücadele): 1 savunma faulü, 6 hücum faulü, 2–5 temiz.
  //       Savunma faulü: ceza sahasında penaltı; atak zaten iyi gidiyorsa avantaj; değilse serbest vuruş.
  //  2. Kart zarı (kd) yalnızca faulden sonra atılır ve YALNIZCA kartı belirler:
  //     savunma faulü 5–6 sarı (penaltıda 6 direkt kırmızı), hücum faulü 6 sarı.
  // VAR: yalnızca karambol/kafa/kaleciyle temas gollerinde incelenir. Hakem zarı 1 → gol iptal, 2–6 → gol geçerli.
  const VAR_ROWS = { 'Kafayla gol vuruşu': 'ofsayt', 'Arka direkte tamamlama': 'ofsayt', 'Dönen topa vurdu': 'ofsayt',
    'Orta, kaleci çıktı': 'kaleciye faul', 'Kaleci topu elinden kaçırdı': 'kaleciye faul' };
  function refCall(m) { // yd'ye göre karar ve yeni sonuç (sonucu değiştirmez)
    const { c, mk, r, yd } = m.pending, z = m.z, o = r.out;
    if (z === 4 && o.k === 'GOL' && !m.pen && VAR_ROWS[r.title] && REF.var) {
      const why = VAR_ROWS[r.title];
      if (yd === undefined) return { need: 'yd', kind: 'var', why };
      return yd <= REF.var ? { d: yd, call: 'var_iptal', out: 'L1', why } : { d: yd, call: 'var_gol', why };
    }
    if (z === 4 || m.corner || m.sp || o.card || ['FK', 'PEN', 'GOL'].includes(o.k)) return null; // duran topta hakem zarı yok
    if (/faul|ofsayt|avantaj|frikik|penaltı|kart|müdahale|temiz/i.test(r.title)) return null; // senaryoda hakem kararı zaten var
    const fwdPass = OFF_CATS.has(r.cat) && ((o.k === 'A' && o.n === 3 && z < 3) || (o.k === 'SHOT' && z >= 2));
    if (fwdPass) {
      if (yd === undefined) return { need: 'yd', kind: 'ofsayt' };
      return yd === REF.offside ? { d: yd, call: 'ofsayt', out: 'L1' } : { d: yd, call: 'devam', kind: 'ofsayt' };
    }
    if (DUEL_CATS.has(r.cat) && Math.abs(R(c) - R(mk)) <= 1) {
      const box = z === 3 && (r.cat === 'Ceza sahası' || r.cat === 'Olay');
      if (yd === undefined) return { need: 'yd', kind: box ? 'faul_box' : 'faul' };
      if (yd === REF.foulDef) {
        const good = value(o, z) > z || o.k === 'SHOT' || o.k === 'USHOT';
        if (box) return { d: yd, call: 'penalti', out: 'PEN', on: mk, box };
        if (good) return { d: yd, call: 'avantaj', on: mk };
        return { d: yd, call: 'faul', out: z === 3 ? 'FK' : z === 2 ? 'A3' : 'A2', on: mk };
      }
      if (yd === REF.foulAtt) return { d: yd, call: 'hucum_faulu', out: 'L' + (4 - z), on: c };
      return { d: yd, call: 'devam', kind: 'faul' };
    }
    return null;
  }
  function referee(m) {
    const P = m.pending, f = refCall(m);
    if (!f || f.need || ['devam', 'ofsayt', 'var_gol', 'var_iptal'].includes(f.call)) { if (f && f.out) P.r.out = parse(f.out); return f; }
    if (P.kd === undefined) return Object.assign({}, f, { need: 'kd', kind: f.call }); // karar belli, kart zarı bekleniyor
    const k = P.kd, def = f.call !== 'hucum_faulu';
    const card = def ? (k >= REF.card ? (k === 6 && f.box ? 'KIRMIZI' : 'SARI') : null) : (k === 6 ? 'SARI' : null);
    if (f.out) P.r.out = parse(f.out);
    return Object.assign(f, { k, card });
  }
  function judge(m, v) {
    const P = m.pending; if (!P) return null;
    if (P.judged) return P.r.ref;
    if (P.before === undefined) P.before = P.r.out;
    if (v !== undefined) { if (P.yd === undefined) P.yd = v; else P.kd = v; }
    const ref = referee(m);
    if (ref && !ref.need) { ref.before = outText(P.before); ref.after = outText(P.r.out); }
    P.r.ref = ref;
    if (!ref || !ref.need) P.judged = true;
    return ref;
  }
  const REF_TXT = { ofsayt: 'OFSAYT! Bayrak kalktı', devam: 'devam', faul: 'faul, serbest vuruş', avantaj: 'faul ama avantaj', penalti: 'PENALTI!', hucum_faulu: 'hücum faulü', var_gol: 'VAR incelemesi: GOL GEÇERLİ', var_iptal: 'VAR incelemesi: GOL İPTAL' };
  // Şutun sahadaki yeri: uzaktan şut ceza sahası dışından, penaltı noktadan, kafa kale önünden
  function shotSpot(o) {
    const rn = rand;
    if (o.k === 'PEN') return { x: 88.5, y: 50, kind: 'pen' };
    if (o.k === 'FK') return { x: 70 + rn() * 12, y: 26 + rn() * 48, kind: 'frikik' };
    if (o.k === 'USHOT' || (o.k === 'SHOT' && o.b <= -2)) return { x: 66 + rn() * 9, y: 20 + rn() * 60, kind: 'uzak' };
    if (o.k === 'KOR') return { x: 93, y: 40 + rn() * 20, kind: 'kafa' };
    if (o.k === 'SHOT' && o.b < 0) return { x: 82 + rn() * 4, y: 28 + rn() * 44, kind: 'ceza yayı' };
    return { x: 88 + rn() * 6, y: 34 + rn() * 32, kind: 'ceza sahası' };
  }
  function commit(m) {
    let ref = judge(m); while (ref && ref.need) ref = judge(m, refDie());
    const { c, mk, r, fast } = m.pending, me = m.pos, op = 1 - me, o = r.out, z = m.z;
    r.uses.forEach(([p, k]) => use(m, p, k));
    const who = m.names ? m.names[me] : me === 0 ? 'Sen' : 'Bilgisayar';
    const chk = r.chkTxt ? ` [${r.chkTxt} ${r.pass ? '✓' : '✗'}]` : '';
    let text = `${who}${z === 4 ? (m.pen ? ' · PENALTI' : r.sp ? ' · FRİKİK' : ' · ŞUT') : r.sp ? ' · SERBEST VURUŞ' : ''}: ${c.name} ${r.dice[0]}·${r.dice[1]} ${r.title}${chk} → ${outText(o)}${r.note ? ' · ' + r.note : ''}`;
    if (o.card === 'SARI') text += card(m, mk);
    if (o.card === 'KSARI') text += card(m, c);
    if (ref) {
      text += ` · Hakem zarı ${ref.d}${ref.k && ref.call !== 'devam' ? '·' + ref.k : ''}: ${REF_TXT[ref.call]}${ref.call === 'var_iptal' ? ' (' + ref.why + ')' : ''}`;
      if (ref.card === 'SARI') text += card(m, ref.on);
      if (ref.card === 'KIRMIZI' && ref.on.pos !== 'GK') { m.off[ref.on.id] = true; m.stats[m.teams[0].includes(ref.on) ? 0 : 1].cards++; text += ` · ${ref.on.name} direkt KIRMIZI kart!`; }
      if (ref.call !== 'devam') m.stats[me].ref = (m.stats[me].ref || 0) + 1;
    }
    if (['FK', 'PEN'].includes(o.k) || (ref && ['faul', 'avantaj', 'hucum_faulu', 'var_gol', 'var_iptal'].includes(ref.call))) m.stop = (m.stop || 0) + 1;
    m.stop = (m.stop || 0) + (text.match(/sarı kart gördü|KIRMIZI/g) || []).length;
    m.tick++;
    if (z === 4) m.stats[me].shots++;
    m.pen = false; m.bonus = 0; let shooter = null, cls = '';
    const lose = (n, b) => { m.pos = op; m.z = n; m.bonus = b || 0; m.last = [null, null]; };
    switch (o.k) {
      case 'A': m.z = o.n; m.bonus = o.b; m.last[me] = null; cls = 'good'; break;
      case 'KAL': m.last[me] = c.id; break;
      case 'L': lose(o.n, o.b); cls = 'bad'; break;
      case 'SHOT': m.z = 4; m.bonus = o.b; shooter = z === 3 ? c : null; cls = 'good'; break;
      case 'USHOT': m.z = 4; m.bonus = o.b; shooter = c; cls = 'good'; break;
      case 'FK': {
        shooter = best(line(m, me, 'FWD')); m.z = 4; m.bonus = z === 3 ? 0 : -1; cls = 'good'; // frikik tablosundan çekilir
        text += ` · frikiği ${shooter.name} kullanacak`; break;
      }
      case 'PEN': m.z = 4; m.bonus = 3; m.pen = true; shooter = best(line(m, me, 'FWD')); cls = 'good'; text += ` · penaltıyı ${shooter.name} kullanacak`; break;
      case 'KOR': {
        m.z = 3; m.bonus = 1; // sıradaki atış korner tablosundan (+1: duran top hücum takımının lehine)
        const kf = line(m, me, 'FWD').find((p) => has(p, 'Kafacı'));
        if (kf) text += ` · Kafacı ${kf.name} topu karşılayacak`;
        m.last = [null, null]; cls = 'good'; break;
      }
      case 'GOL': m.g[me]++; m.scorers.push({ t: me, id: c.id, name: c.name }); lose(2, 0); cls = 'goal'; break;
      case 'TUT': case 'TUTH':
        if (fast) lose(2, 1); else lose(o.k === 'TUT' ? 1 : 2, 0);
        cls = 'bad'; break;
      case 'AUT': lose(1, 0); cls = 'bad'; break;
      case 'DIREK': m.z = 3; m.last = [null, null]; break;
    }
    m.shooter = shooter;
    // Faulden sonra serbest vuruş: top kazanan takım sıradaki atışı duran top tablosundan oynar
    const foul = (ref && ['faul', 'hucum_faulu'].includes(ref.call)) || (/faul/i.test(r.title) && ['A', 'KAL', 'L'].includes(o.k));
    m.sp = foul && m.z < 4 ? (m.z === 3 ? 'ileri' : 'geri') : null;
    m.fkShot = o.k === 'FK';
    m.corner = o.k === 'KOR'; // sıradaki atış korner: top köşe bayrağından gelir (sahada çizim için)
    m.shotFrom = m.z === 4 ? shotSpot(o) : null;
    say(m, text, cls);
    const live = m.pos === me && !/taça çıktı/i.test(r.title); // top aynı takımda ve oyunda: atak sürüyor
    m.pending = null; endCheck(m, live);
  }
  // Son düdük: uzatma dolunca hakem atağın bitmesini bekler. Top rakibe geçince, gol, aut, taç ya da ofsayt olunca
  //  maç biter. Penaltı, frikik, korner ve şut pozisyonu sonuna kadar oynanır. En fazla 4 atış (dakika) daha beklenir.
  const LAST_PLAY = 4;
  function endCheck(m, live) {
    if (m.tick === TICKS / 2) {
      m.stop = 0; // uzatma ikinci yarıdaki duraksamalara göre
      m.pos = 1 - m.kick; m.z = 2; m.bonus = 0; m.shooter = null; m.pen = false; m.last = [null, null]; m.sp = null; m.fkShot = false; m.corner = false;
      say(m, `İlk yarı bitti: ${m.g[0]}–${m.g[1]}. İkinci yarıyı ${m.names ? m.names[m.pos] : m.pos === 0 ? 'sen' : 'bilgisayar'} başlatıyor.`, 'half');
    }
    if (m.tick === TICKS && m.extra === undefined) {
      m.extra = Math.min(5, Math.ceil((m.stop || 0) / 2)); // faul, penaltı, kart: her 2 duraksama için +1 atış
      if (m.extra) say(m, `90 dakika doldu. Uzatma: +${m.extra} dakika (${m.stop} duraksama)`, 'half');
    }
    const end = TICKS + (m.extra || 0);
    if (m.tick >= end) {
      if (live && m.tick < end + LAST_PLAY) {
        if (!m.waitEnd) { m.waitEnd = true; say(m, 'Süre doldu ama atak sürüyor, hakem bu pozisyonun bitmesini bekliyor.', 'half'); }
        return;
      }
      m.over = true; say(m, `Son düdük! Maç bitti: ${m.g[0]}–${m.g[1]}`, 'half');
    }
  }

  // Maç saati: 40 atış 90 dakikaya yayılır (her yarı 20 atış = 45 dakika, atış başına yaklaşık 2 dakika).
  //  tick = oynanmakta olan atışın sırası (0'dan). Uzatmadaki her atış 1 dakika: 90+1', 90+2'…
  function minute(tick) {
    const H = TICKS / 2;
    if (tick >= TICKS) return `90+${tick - TICKS + 1}'`;
    const t = tick < H ? tick : tick - H; // ilk yarı 1'den 45'e, ikinci yarı 45'ten 90'a
    return tick < H ? `${1 + Math.round(t * 44 / (H - 1))}'` : `${45 + Math.round(t * 45 / (H - 1))}'`;
  }
  // Olasılık önizlemesi (yeteneksiz, 36 senaryo üzerinden)
  function preview(m, c, mk) {
    const p = { lose: 0, stay: 0, move: 0, goal: 0 };
    if (m.z === 4 && m.pen) { p.goal = penGoal(m, c, mk); p.g = 0; return p; }
    for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) {
      const o = evaluate(m, c, mk, a, b, 0).out;
      if (m.z === 4) { if (o.k === 'GOL') p.goal += 1 / 36; else if (o.k === 'PEN') p.goal += 0.7 / 36; continue; }
      if (o.k === 'L') p.lose += 1 / 36; else if (o.k === 'KAL' || (o.k === 'A' && o.n <= m.z)) p.stay += 1 / 36; else p.move += 1 / 36;
    }
    const cap = m.z === 4 ? SHOT_CAP : STAR_CAP; p.g = Math.max(-cap, Math.min(cap, (R(c) - R(mk)) / 2)) + m.bonus + (m.z === 4 ? 0 : Math.max(-2, Math.min(2, onPitch(m, m.pos).length - onPitch(m, 1 - m.pos).length)));
    return p;
  }
  // 36 kutunun hepsi (şans çizelgesi için); kullanım hakkı düşmez
  function grid(m, c, mk, dirs) { const g = []; for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) g.push(dirs && m.z === 4 && m.pen ? penEval(m, c, mk, a, b, dirs) : evaluate(m, c, mk, a, b, 0)); return g; }
  // Bilgisayar-bilgisayar maçı (sezonda diğer maçlar)
  function autoPlay(m) {
    while (!m.over) {
      const cc = aiCarrier(m), mm = aiMarker(m, cc), red = tacOk(m) ? aiRed(m, cc, mm, offer(m)) : 0, P = roll(m, cc, mm, null, red);
      let o = attOptions(m), ch = aiChoose(m, o); if (ch) applyOption(m, ch);
      o = defOptions(m); ch = aiChoose(m, o); if (ch) applyOption(m, ch);
      commit(m);
    }
    return m;
  }
  // Sırayla oynat: hattaki oyunculardan topa en az dokunan seçilir, eşitse yıldızı yüksek olan
  const fresh = (m, ps) => ps.slice().sort((a, b) => ((m.touch || {})[a.id] || 0) - ((m.touch || {})[b.id] || 0) || b.star - a.star)[0];
  const aiCarrier = (m) => fresh(m, carriers(m));
  // Markaj eşleşmesi: topu taşıyanın karşısına kim çıkar
  const PAIR = { mode: 'denk' }; // denk: her hatta güçlü güçlüyle, zayıf zayıfla aynı kanatta karşılaşır
  const rank = (ps) => ps.slice().sort((a, b) => R(b) - R(a) || (a.id < b.id ? -1 : 1));
  function aiMarker(m, c) {
    const ms = markers(m);
    if (m.z === 4 || ms.length < 2 || !c) return fresh(m, ms);
    const own = rank(line(m, m.pos, LINE[m.z])), i = Math.max(0, own.indexOf(c)), hi = rank(ms), at = (arr) => arr[Math.min(i, arr.length - 1)];
    switch (PAIR.mode) {
      case 'denk': return at(hi);
      case 'capraz': return at(hi.slice().reverse());
      case 'rastgele': { m.flip = m.flip || {}; const k = (1 - m.pos) + MARK[m.z]; if (m.flip[k] === undefined) m.flip[k] = Math.random() < 0.5; return at(m.flip[k] ? hi.slice().reverse() : hi); }
      case 'savunma': return best(ms);
      case 'yakin': return ms.slice().sort((a, b) => Math.abs(R(a) - R(c)) - Math.abs(R(b) - R(c)) || ((m.touch || {})[a.id] || 0) - ((m.touch || {})[b.id] || 0))[0];
      default: return fresh(m, ms);
    }
  }

  root.ZF = { setRng: (seed) => { RNG = seed == null ? Math.random : seedRng(seed); DRAWS = 0; }, draws: () => DRAWS, d6, ZONES, OUT_TR, SKILLS, LIMIT, fixSkills, POS, POS_TR, NEED, BUDGET, TICKS, STRATS, setPrice: (p) => (PRICE = p), setCap: (c, sc) => { STAR_CAP = c; if (sc) SHOT_CAP = sc; },
    makePlayer, makePool, aiDraft, setTaken, makeList, stratByName, R, judge, REF, newMatch, carriers, markers, roll, attOptions, defOptions, applyOption, aiChoose, commit, commitShot: commit,
    kediAvailable, useKedi, preview, grid, minute, CORNER, FK_BACK, FK_FWD, FRIKIK, tableOf, SPECS, specOn, specVal, PEN_DIRS, PEN_CATS, aiPenDir, penText, penGoal, autoPlay, PRICE: () => PRICE, aiCarrier, aiMarker, PAIR, left, has, gk, outText, value, TAC, tacOk, offer, rowEV, aiRed };
})(typeof window !== 'undefined' ? window : globalThis);
