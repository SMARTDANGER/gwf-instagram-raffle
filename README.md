# Game with Friends — Instagram Çekiliş Çarkı

**Game with Friends** (Beaf Studio, Steam App `2956640`) temasında hazırlanmış, **ekran kaydına hazır** ve **Vercel'e doğrudan deploy edilebilir** Instagram çekiliş uygulaması.

## Öne Çıkan Özellikler

- **Game with Friends Teması:** Bilardo çuhası yeşili, koyu ceviz ahşap, altın pirinç perçinler, sıcak salon ışıkları ve oyunun resmi Steam logosundan esinlenen başlık.
- **Yalın Şartlar (Etiket Yok):** Sadece **Yorum**, **Beğeni** ve **Takip** şartlarını kontrol etmeye odaklı hızlı kazanan doğrulama ekranı.
- **Kayıt Modu (Ekran Kaydı İçin):** Yan paneli gizleyerek çarkı, oyun logosunu ve kazananları tam ekran sahnede gösterir.
- **Gerçek Ses Efektleri & Konfeti:** Web Audio API ile sıfır dış dosya bağımlılığı olan çark çivi sesi (hız azaldıkça yavaşlar) ve kazanan fanfarı.
- **Esnek Yorum Aktarımı:**
  1. **Link (Resmi Meta Graph API):** Vercel'de `IG_ACCESS_TOKEN` ve `IG_USER_ID` tanımlandığında kendi Business/Creator gönderinizdeki yorumları otomatik çeker.
  2. **Yapıştır:** `@kullanıcı yorum` veya `kullanıcı: yorum` formatındaki listeleri anında ayrıştırır.
  3. **CSV / JSON:** ExportComments, IGExport veya özel JSON dosyalarını sürükle-bırak ile yükler.
  4. **Örnek Veri:** Tek tıkla 18 Türkçe oyuncu yorumuyla test ve kayıt provası.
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
3. *(İsteğe bağlı)* Kendi Instagram Business/Creator hesabınızdan link ile otomatik yorum çekmek için Vercel → **Settings → Environment Variables** kısmına şu iki değişkeni ekleyin:
   - `IG_ACCESS_TOKEN`
   - `IG_USER_ID`

> **Not:** Instagram, girişsiz otomatik yorum kazımayı engeller. Ayrıca Meta'nın resmi API'si bile beğeni ve takip listesini gizlilik nedeniyle döndürmez; bu nedenle beğeni ve takip kontrolü kazanan ekranında tek tıkla manuel onaylanacak şekilde tasarlanmıştır.
