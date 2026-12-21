# Game with Friends — Instagram Çekiliş Çarkı

**Game with Friends** (Beaf Studio, Steam App `2956640`) temasında hazırlanmış, **ekran kaydına hazır** ve **Vercel'e doğrudan deploy edilebilir** Instagram çekiliş uygulaması.

## Öne Çıkan Özellikler

- **Game with Friends Teması:** Bilardo çuhası yeşili, koyu ceviz ahşap, altın pirinç perçinler, sıcak salon ışıkları ve oyunun resmi Steam logosundan esinlenen başlık.
- **Yalın Şartlar (Etiket Yok):** Sadece **Yorum**, **Beğeni** ve **Takip** şartlarını kontrol etmeye odaklı hızlı kazanan doğrulama ekranı.
- **Kayıt Modu (Ekran Kaydı İçin):** Yan paneli gizleyerek çarkı, oyun logosunu ve kazananları tam ekran sahnede gösterir.
- **Gerçek Ses Efektleri & Konfeti:** Web Audio API ile sıfır dış dosya bağımlılığı olan çark çivi sesi (hız azaldıkça yavaşlar) ve kazanan fanfarı.
- **Linkle Tüm Yorumlar (resmi API, ücretsiz):** Bir kez **⚙ Ayarlar → Instagram Bağlantısı**'ndaki 4 adımla Instagram hesabını bağla (Profesyonel hesap + Meta uygulaması + token). Sonra gönderi linkini yapıştırıp **Tüm Yorumları Çek**: sayfalama ile binlerce yorumun tamamı gelir, gönderi sahibi otomatik çıkarılır.
- **Beğeni & Takip:** Meta'nın resmi API'si bu listeleri hiçbir uygulamaya vermez. Kazanan penceresindeki **Profili Aç / Gönderiyi Aç** ile sadece kazanan elle kontrol edilir.
- **Bağlamadan Kullanım:** Kopyala-yapıştır (Instagram sayfasında `Ctrl+A`, `Ctrl+C`) veya CSV/JSON dosyası. Instagram yorumları parça parça yüklediği için bu yolda bazı yorumlar eksik kalabilir.
- **Adil Seçim:** `crypto.getRandomValues` ile tarayıcıda kriptografik olarak rastgele kazanan seçimi.
- **Yedek Çekme & Dışa Aktarma:** Kazananı havuzdan çıkarma, şartı eksik çıkanı eleyip otomatik yeniden çevirme, sonuçları panoya kopyalama ve CSV indirme.

## Kurulum ve Yerel Çalıştırma

```bash
npm install
npm run dev
```

Tarayıcıda `http://localhost:3000` adresini açın.

## Vercel'e Deploy

1. Bu repoyu GitHub'da Vercel'e bağlayın (veya `vercel` CLI çalıştırın).
2. Framework otomatik olarak **Next.js** algılanır (`vercel.json` hazırdır).
3. *(İsteğe bağlı)* Token'ı sitede Ayarlar'a yapıştırmak yerine her bilgisayarda çalışsın istersen Vercel → **Settings → Environment Variables** kısmına `IG_ACCESS_TOKEN` ekleyin (bkz. `.env.example`).

> **Not:** Instagram, girişsiz otomatik yorum kazımayı engeller. Ayrıca Meta'nın resmi API'si bile beğeni ve takip listesini gizlilik nedeniyle döndürmez; bu nedenle beğeni ve takip kontrolü kazanan ekranında tek tıkla manuel onaylanacak şekilde tasarlanmıştır.
