# Derviş Biyometrik — Ücretsiz, Sunucusuz Biyometrik & Vesikalık Fotoğraf Stüdyosu

![Derviş Biyometrik Kapak](assets/cover.png)

> **Canlı Kullan (Kurulum Gerektirmez):** https://koddervisi.github.io/dervis-biyometrik/

Pasaport, ehliyet veya KPSS başvurusu için 4 biyometrik fotoğrafa 300 TL veya indirme anında $15 + kredi kartı isteyen sitelere karşı geliştirilmiş **%100 tarayıcı içi, sunucusuz, üyeliksiz, filigransız ve açık kaynak (0 TL)** biyometrik fotoğraf stüdyosu.

## Neden Derviş Biyometrik?

- **Cihaz İçi Yapay Zeka Arka Plan Silme (`@imgly/background-removal`):** Yüz fotoğrafın hiçbir sunucuya gönderilmez; arka plan tamamen kendi tarayıcında silinir ve anında saf beyaza (`#FFFFFF`) çevrilir (isteğe bağlı açık gri / açık mavi fon + parlaklık/kontrast ayarı).
- **Resmi 300 DPI Ölçüler:**
  - Türkiye Biyometrik / Pasaport / Kimlik (`50×60 mm`)
  - Schengen / Vize / Ehliyet (`35×45 mm`)
  - KPSS / Vesikalık (`45×60 mm`)
- **Canlı Yüz Hizalama Kılavuzu & Uyumluluk Kontrolü:** Kafa tepesi, göz hizası ve çene kılavuz çizgilerine sürükle, yakınlaştır, ince döndür ve tek tıkla ortala; çözünürlük/arka plan uyumluluğunu anlık gör.
- **İki Çıktı Modu (300 DPI · Filigransız):**
  - Dijital başvurular (e-Devlet, pasaport, KPSS) için tekil yüksek çözünürlüklü temiz **PNG** indir.
  - Fotoğrafçıda/kırtasiyede ucuza bastırmak için **10×15 cm baskı kağıdına 4'lü veya 6'lı otomatik dizilmiş** kesim çizgili baskı şablonu indir.
- **%100 Gizlilik (Sunucu Yok):** En hassas biyometrik verin olan yüz fotoğrafın cihazından asla dışarı çıkmaz.

## Bilgisayarında Nasıl Çalıştırırsın?

Gereksinim: **Node.js 18+**

```bash
# 1. Repoyu indir
git clone https://github.com/koddervisi/dervis-biyometrik.git
cd dervis-biyometrik

# 2. Bağımlılıkları kur
npm install

# 3. Geliştirme sunucusunu başlat
npm run dev
```

Terminalde görünen yerel adresi (varsayılan: `http://localhost:5173`) tarayıcında açman yeterli.

## Derleme ve Test

```bash
# Birim testlerini çalıştır
npm test

# Production paketi üret (dist/)
npm run build

# Üretilen paketi yerel önizle
npm run preview
```

## Lisans

MIT — dilediğin gibi kullan, değiştir ve paylaş.
