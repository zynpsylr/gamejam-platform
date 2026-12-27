# Tasarım Sistemi

> Uygulamanın görsel kimliğinin tek kaynağı. Arayüz kodu bu belgeye göre yazılır; bir karar değişirse önce bu belge güncellenir.
> Durum: **Aşama 2.1'de koda uygulandı** (token'lar, tema geçişi, public header/footer, ortak bileşenler). Uygulama ayrıntıları §13'te.

## 1. Konsept: Retro Pixel Art + Modern Gaming UI

Görsel kimlik BAUNTEK Game Jam / Oyun Geliştirme Kampı afişlerinin ruhundan beslenir: gece mavisi bir zemin, neon camgöbeği ve limon yeşili vurgular, beyaz piksel dinozor maskotu. Bunu nostalji pastişi olarak değil, **bugünün okunaklı arayüzlerine eklenmiş bir piksel dili** olarak kullanırız.

**İlkeler**

1. **Piksel bir dildir, süs değildir.** Piksel öğeler bilgi taşır: aşama haritası, ilerleme, geri sayım, durum. Rastgele dağıtılmış dekoratif pikseller yok.
2. **Cesaret tek yerde.** Her ekranda tek bir güçlü piksel anı olur (ana sayfada kapak + maskot, etkinlik sayfasında aşama haritası). Etrafı sakin kalır.
3. **Önce okunabilirlik.** Uzun metin, form ve tablo hiçbir zaman piksel fontla yazılmaz.
4. **Oyun yoğunluğu arayüze göre azalır.** Herkese açık site > kullanıcı paneli > yönetim paneli (bkz. §8).
5. **Her etkinlik kendi kimliğini taşır.** Renkler ve maskot etkinlik bazlıdır; geçmiş etkinlikler kendi görünümünü korur (bkz. §10).

## 2. Referanslar ve nasıl kullanıldıkları

Referanslar **yalnızca genel ilham** içindir. Hiçbir sitenin düzeni, bileşeni, görseli, ikonu veya metni kopyalanmaz.

| Referans | Aldığımız ders | Almadığımız |
|---|---|---|
| BAUNTEK Game Jam ve Oyun Geliştirme Kampı 2024 afişleri | Gece mavisi + neon palet, beyaz piksel dinozor maskotu, etkinlik enerjisi | Afiş kompozisyonunun web'e birebir taşınması |
| codedex.io | Piksel estetiğin modern, temiz bir arayüzle bir arada okunabilmesi; ilerleme hissi | Karakterler, illüstrasyonlar, düzen |
| itch.io/jams | Jam'lerin net durum/geri sayım bilgisiyle listelenmesi; katılımcı odaklı bilgi hiyerarşisi | Görsel stil, kart tasarımı |
| linear.app | Yönetim panelinde sadelik, yoğun ama sakin tipografi, ince kenarlıklar, klavye dostu akışlar | Marka, renkler, bileşenler |

> Not: Afiş görselleri bu geliştirme ortamından indirilemedi (erişim engeli). Palet proje sahibinin verdiği değerlere dayanır. Afişlerle birebir renk/biçim doğrulaması için görsellerin projeye yüklenmesi yeterlidir.

## 3. Renk

### 3.1 2026 başlangıç paleti (koyu tema, varsayılan)

| Token | Değer | Rol |
|---|---|---|
| `background` | `#07152F` | Sayfa zemini (gece mavisi) |
| `surface` | `#0C2850` | Kart, panel, açılır menü zemini |
| `secondary` | `#0957B8` | İkincil yüzey, kenarlık vurgusu, seçili satır, piksel gölge |
| `primary` | `#12DDE3` | Ana eylem (CTA), odak halkası, bağlantı, aktif durum |
| `accent` | `#A3F34B` | Kazanım anları: başarı, "başvurular açık", tamamlanan adım, rozet |
| `text` | `#F4F8FF` | Ana metin |
| `muted` | `#94A8C4` | İkincil metin, etiket, yardım metni |

### 3.2 Kontrast (WCAG 2.2, hesaplandı)

| Ön plan / zemin | Oran | Kullanım |
|---|---|---|
| text / background | 17.0 | Her metin |
| text / surface | 13.7 | Her metin |
| muted / background | 7.5 | Her metin |
| muted / surface | 6.0 | Her metin |
| primary / background | 10.8 | Metin ve bağlantı olabilir |
| accent / background | 13.4 | Metin olabilir |
| background / primary | 10.8 | Birincil buton yazısı **koyu** (`#07152F`) |
| background / accent | 13.4 | Accent buton yazısı **koyu** |
| text / secondary | 6.4 | `secondary` zeminli rozet/buton yazısı açık |
| muted / secondary | 2.8 | **Yasak:** muted metin secondary zemine konmaz |
| secondary / background | 2.7 | **Yasak:** secondary metin rengi olarak kullanılmaz (yalnızca yüzey/kenarlık) |

**Kurallar**
- Birincil ve accent butonlarda yazı her zaman `background` rengidir (beyaz değil).
- `accent` yalnızca gerçek bir olumlu durumu işaret eder; dekoratif "yeşil" olarak harcanmaz. Sıcak vurgu için `lamp` (§16) kullanılır.
- Bir ekranda en fazla bir `primary` dolgulu buton grubu bulunur.

### 3.3 Anlamsal renkler (koyu tema)

| Token | Değer | Not |
|---|---|---|
| `success` | `accent` (`#A3F34B`) | Ayrı bir yeşil tanımlanmaz |
| `info` | `primary` (`#12DDE3`) | |
| `warning` | `#FFC547` | Son tarih yaklaşıyor, eksik bilgi |
| `danger` | `#FF5D73` | Hata, iptal, ret, kritik onay |

Durum hiçbir zaman yalnızca renkle anlatılmaz; ikon veya metin eşlik eder.

### 3.4 Açık tema türetimi

Herkese açık site koyu, kullanıcı ve yönetim panelleri açık temayla başlar (26 Aralık 2026, proje sahibi panelleri karanlık buldu). Kullanıcı açık, koyu veya sistem temasını seçebilir; seçim tarayıcıda site ve paneller için ayrı saklanır. Açık temada neon tonlar beyaz üzerinde metin olarak okunmadığı için **metin-güvenli** karşılıkları kullanılır:

| Token | Açık tema değeri | Not |
|---|---|---|
| `background` | `#F4F8FF` | |
| `surface` | `#FFFFFF` | |
| `text` | `#0E1B33` | beyaz üzerinde 17.2 |
| `muted` | `#52647F` | beyaz üzerinde 6.0; `dusk` zemininde ≥ 4.5 |
| `primary` (metin/bağlantı) | `#086C70` | beyaz üzerinde 6.2, `dusk` zemininde 5.0; dolgu olarak `#12DDE3` + koyu yazı korunur |
| `secondary` | `#0957B8` | metin olarak kullanılabilir |
| `accent` | yalnızca dolgu (`#A3F34B` + koyu yazı); metin olarak kullanılmaz | |

### 3.5 Koddaki karşılığı

Token adları `src/app/globals.css` içindeki shadcn/ui değişken düzeniyle eşleşir (`--background`, `--card`=surface, `--primary`, `--accent`, `--secondary`, `--muted-foreground`, `--destructive`, `--ring` …). Etkinlik teması bu değişkenleri etkinlik kapsayıcısında ezer (§10). Bileşenlerde sabit hex kullanılmaz; yalnızca token sınıfları (`bg-primary`, `text-muted-foreground` …).

## 4. Tipografi

| Rol | Yazı tipi (öneri) | Nerede | Kural |
|---|---|---|---|
| Piksel başlık (display) | **Pixelify Sans** | Herkese açık site başlıkları, geri sayım rakamları, aşama haritası numaraları, büyük skor/rozetler | En az 24px; paragraf, form, tablo, buton metninde **kullanılmaz** |
| Arayüz ve metin | **Instrument Sans** (mevcut) | Her yerde gövde metni, form, tablo, buton, panel ve yönetim başlıkları | |

- İki aile de `next/font` ile **kendi sunucumuzdan** servis edilir (dış font isteği yok; CSP ile uyumlu).
- Benimsemeden önce Türkçe karakter kontrolü zorunludur: `Ç Ğ İ I Ö Ş Ü ç ğ ı i ö ş ü` ve büyük harf dönüşümü (`toLocaleUpperCase("tr-TR")`: i → İ). Glif eksikse piksel font yalnızca rakam/Latin harfli kısa etiketlerde kullanılır veya alternatif seçilir (aday: Silkscreen).
- Piksel font her zaman tam sayı katlarında boyutlandırılır (24/32/48/64px) ve `-webkit-font-smoothing` varsayılanında bırakılır.
- **Ölçek** (gövde 16px, oran ~1.25): 12 · 14 · 16 · 20 · 24 · 32 · 40 · 56 · 72. Satır uzunluğu en fazla ~70 karakter.
- Tümü büyük harf etiketler, başlıkta tek kelimeyi renklendirme ve her başlığın üstüne küçük etiket koyma kullanılmaz.

## 5. Piksel dili

- **Izgara:** temel birim 4px; piksel öğeler 4px'in katlarında (sprite pikseli = 4px ya da 8px). Boşluk ölçeği: 4 · 8 · 12 · 16 · 24 · 32 · 48 · 64 · 96.
- **Kenarlar:** herkese açık sitede köşesiz (keskin) öğeler ve 2px kenarlık; panel ve yönetimde `--radius` (6px) yuvarlatma.
- **Gölge:** herkese açık sitede bulanıklıksız sert gölge (`4px 4px 0 var(--secondary)`), basılınca gölge kapanır ve öğe 2px kayar. Panel ve yönetimde gölge yok veya çok hafif.
- **Görseller:** sprite ve piksel çizimler `image-rendering: pixelated` ile, yalnızca tam sayı katı ölçeklenir (1×, 2×, 4×, 8×). Bulanık ölçekleme yasak.
- **Desenler:** yıldız alanı/dither deseni yalnızca kapak bölümünde ve düşük opaklıkta. Tarama çizgisi (scanline) efekti metin üzerinde kullanılmaz.
- **İkonlar:** panel ve yönetimde Lucide. Herkese açık sitede piksel ikon seti ileride eklenebilir; o zamana kadar Lucide.

## 6. Maskot: beyaz piksel dinozor

Sitede tek dinozor çizimi vardır: `public/images/dino-sheet.webp` (dört kare). Dinozor görünen her yer `AnimatedDino` bileşenini kullanır; ikinci bir çizim eklenmez (`tests/unit/mascot.test.ts`). Bu çizim resmi BAUNTEK maskotu değildir; resmi dosya gelirse yalnızca bu görsel değişir. Etkinliğe özel maskot yüklenmişse o etkinliğin kapağında o kullanılır.

| Konu | Karar |
|---|---|
| Dosya | Tercihen SVG (piksel dikdörtgenleri) veya 1× PNG sprite; şeffaf zemin |
| Ölçek | Yalnızca tam sayı katları, `pixelated` |
| Zemin | Beyaz maskot koyu zeminde. Açık zeminde 1 sprite-pikseli koyu kontur ile |
| Durumlar (ileride) | Bekleme (göz kırpma), sevinç (başarı/kabul), düşünme (yükleniyor), üzgün (hata/404), uyuyan (boş durum) |
| Kullanım yerleri | Ana sayfa kapağı, boş durumlar, 404/hata, yükleme, önemli başarı anları (başvuru gönderildi, oyun teslim edildi) |
| Yasak | Esnetmek, döndürmek, renk değiştirmek (etkinlik teması izin vermedikçe), metin bloklarının arkasına koymak |
| Erişilebilirlik | Dekoratifse `alt=""`/`aria-hidden`; bilgi taşıyorsa anlamlı alternatif metin |

## 7. Hareket

- Piksel animasyonlar `steps()` ile kare kare oynar (yumuşak geçiş değil).
- Ana sayfa revizyonunda hero içinde düşük yoğunluklu ateş böcekleri, kademeli giriş ve masaüstünde sınırlı arka plan kayması kullanılabilir. Bölümler yalnızca ilk görünüşlerinde kısa opacity/transform geçişi yapar. İçerik JavaScript olmadan da görünür kalır.
- Kullanıcı eylemine yanıt veren hareket serbest: buton basma, menü açılma, aşama tamamlanınca rozet "pop".
- Panel ve yönetimde yalnızca 120–180 ms işlevsel geçişler.
- `prefers-reduced-motion` açıksa giriş, sayaç rakamı, parçacık ve scroll hareketi durur. Mobilde parallax uygulanmaz; tek bir pasif scroll dinleyicisi ve requestAnimationFrame kullanılır.

## 8. Üç arayüz

| | Herkese açık site | Kullanıcı paneli | Yönetim paneli |
|---|---|---|---|
| Amaç | Etkinliği tanıtmak, başvuru almak, sonuçları göstermek | Katılımcının/eğitmenin/jürinin yapacağı işi göstermek | Organizasyonu hızlı ve hatasız yönetmek |
| Oyun yoğunluğu | Yüksek | Orta | Düşük |
| Gece sahnesi ve lamba rengi (§16) | Var | Yok | Yok |
| Tema | Koyu varsayılan, kullanıcı seçimi korunur | Açık varsayılan, siteden ayrı tercih | Kullanıcı paneliyle aynı tercih |
| Piksel font | Başlıklar, geri sayım, aşama haritası | Yalnızca etkinlik başlığı ve ilerleme sayıları | Yok (yalnızca logo) |
| Etkinlik teması | Tam (renk, kapak, maskot) | Etkinlik şeridi ve vurgu rengi | Yalnızca etkinlik seçicide renk noktası |
| Köşe / gölge | Piksel köşe, sert gölge | Hafif yuvarlak, gölgesiz | Hafif yuvarlak, ince kenarlık |
| Maskot | Kapak, boş durum, başarı anları | Boş durum, başarı anları | Yok |
| İkon | Lucide (ileride piksel set) | Lucide | Lucide |

**Herkese açık site:** güçlü kapak (etkinlik adı piksel fontla, tarih, konum, geri sayım, başvuru butonu, maskot), aşama haritası (aşamalar gerçekten sıralı olduğu için numaralı "seviye haritası" uygundur), etkinlik kartları, SSS, ekip ve sponsorlar. Ana sayfanın ayrıntılı gereksinimleri ayrıca verilecek.

**Paneller:** bildirimler sol menüde değil, üst çubukta kullanıcı adının yanındaki zildedir (`NotificationBell`): okunmamış rozeti, son bildirimler, "Tümünü gör".

**Kullanıcı paneli:** role göre sidebar; üstte aktif etkinlik şeridi (etkinlik rengi + aşama). "XP/ilerleme" görselleri yalnızca gerçek veriye dayanır (devam oranı, teslim adımları); sahte puan/rozet yok.

**Yönetim paneli:** Linear'dan ilhamla sakin ve yoğun: nötr yüzeyler, ince kenarlıklar, net tablo, klavyeyle kullanılabilir formlar, anlamsal durum rozetleri. Oyun öğesi yok; marka logoda, renk yalnızca menü ikonlarında ve aşama rozetlerindedir (§16).

## 9. Bileşen envanteri

Mevcut ortak bileşenler (Aşama 1) korunur ve arayüze göre varyant kazanır:

| Bileşen | Herkese açık varyant | Panel/yönetim |
|---|---|---|
| Button | `pixel` (piksel köşe + sert gölge) | Mevcut varyantlar |
| Card | `pixel` çerçeve | Mevcut |
| Badge / StatusBadge | Piksel rozet (aşama, "başvurular açık") | Mevcut |
| EmptyState / ErrorState / LoadingState | Maskot durumu ile | Maskotsuz (yönetim) |

Aşama 2'de eklenecek yeni bileşenler (yalnızca ihtiyaç doğduğunda): `EventHero`, `Countdown`, `PhaseMap` (seviye haritası), `PixelFrame`, `Mascot` (durum + boyut), `EventThemeScope` (§10).

## 10. Etkinlik bazlı tema

**Karar:** tema ayarları etkinliğe aittir. Her etkinliğin kendi `EventTheme` satırı vardır; yeni etkinlik kopyalanırken tema **yeni satır olarak** kopyalanır. Bu nedenle yeni etkinlikte yapılan değişiklik geçmiş etkinlikleri etkilemez. Arşivlenmiş etkinliğin teması düzenlenemez (Aşama 1'de servis katmanında uygulanıyor).

**Uygulama:** taban tokenlar `globals.css`'te; etkinlik sayfaları `EventThemeScope` kapsayıcısı ile yalnızca o etkinliğin CSS değişkenlerini ezer (`style` üzerinden `--primary`, `--accent` …). Geçmiş etkinlik sayfaları kendi tema satırıyla render edilir.

**Mevcut `EventTheme` (Aşama 2.2 sonrası):** `primaryColor`, `secondaryColor`, `accentColor`, `backgroundColor`, `surfaceColor`, `textColor`, `displayFont` (PIXELIFY_SANS · JERSEY_10 · TINY_5), `mascotImageUrl`, `logoUrl`, `coverImageUrl`. Uygulama: §14.

**Planlanan genişleme** (ilk dört satır Aşama 2.2'de URL tabanlı olarak uygulandı; dosya tabloları ve `EventSection` bekliyor):

| Gereksinim | Önerilen model | Not |
|---|---|---|
| Ek renkler | `EventTheme`: `backgroundColor`, `surfaceColor`, `secondaryColor`, `textColor`, `mutedColor` | Kaydederken metin/zemin çiftlerinde ≥ 4.5:1 kontrast doğrulanır; geçmeyen kombinasyon kaydedilmez |
| Maskot | `EventTheme.mascotFileId` → dosya depolama tablosu | Aynı maskot birden çok etkinlikte kullanılabilir; dosya kaydı değişmez (yeni sürüm = yeni dosya), böylece geçmiş etkinlik etkilenmez |
| Arka plan görseli, logo, kapak | `backgroundImageFileId`, `logoFileId`, `coverImageFileId` | Mevcut URL alanlarının yerini alır |
| Font seçimi | `displayFont`, `bodyFont` enum (izinli liste) | Serbest font adresi yok: güvenlik (CSP) ve Türkçe glif garantisi için yalnızca projede barındırılan fontlar |
| Bölüm görünürlüğü ve sırası | Ayrı tablo `EventSection(eventId, key, isVisible, sortOrder)`, unique `(eventId, key)` | JSON yerine tablo: doğrulanabilir, sorgulanabilir; `key` bir enum (hero, phases, about, program, team, sponsors, faq, games, results, gallery) |
| Varsayılan tema | 2026 paleti (§3.1) | Yeni etkinlik kopyasız oluşturulursa bu değerlerle başlar |

## 11. Erişilebilirlik

- Metin kontrastı en az 4.5:1, büyük metin ve arayüz öğeleri en az 3:1 (§3.2 tablosu).
- Görünür odak halkası: 2px `primary`, 2px ofset; piksel butonlarda da korunur.
- Tüm işlevler klavyeyle kullanılabilir; animasyonlar `prefers-reduced-motion`'a uyar.
- Renk tek başına anlam taşımaz; durumlarda metin/ikon zorunlu.
- Arayüz dili Türkçe; `lang="tr"`, büyük harf dönüşümü `tr-TR` yereliyle.

## 12. Açık konular

- Maskot dosyası (biçim, sprite boyutu, durum kareleri) — proje sahibi sağlayacak.
- Afiş görselleri projeye yüklenirse palet ve biçim dili onlarla doğrulanacak.
- Pixelify Sans'ın Türkçe glif kontrolü ilk uygulamada yapılacak; sonuç bu belgeye işlenecek.
- Ana sayfanın ayrıntılı tasarım gereksinimleri ayrıca verilecek.

## 13. Uygulama (Aşama 2.1)

### Token'lar — `src/app/globals.css`

| Grup | CSS değişkeni | Tailwind sınıfı |
|---|---|---|
| Zemin / metin | `--background`, `--foreground` | `bg-background`, `text-foreground` |
| Yüzey | `--surface`, `--surface-foreground` (shadcn uyumluluğu için `card`, `popover` aynı değere bağlı) | `bg-surface`, `bg-card` |
| Ana renk | `--primary` (dolgu), `--primary-foreground`, `--link` (metin olarak primary; açık temada `#086C70`) | `bg-primary`, `text-link` |
| İkincil | `--secondary`, `--secondary-foreground` | `bg-secondary`, `border-secondary` |
| Vurgu | `--accent`, `--accent-foreground` | `bg-accent` |
| Sakin | `--muted` (hover/ikincil zemin), `--muted-foreground` | `bg-muted`, `text-muted-foreground` |
| Durum | `--success`, `--warning`, `--error` (`destructive` = `error`) | `text-success`, `bg-error/12` … |
| Çizgi | `--border`, `--input`, `--ring` | `border`, `ring` |
| Maskot | `--mascot` | `text-mascot` |
| Şekil | `--radius` (6px), `--pixel` (4px), `--pixel-shadow` | `rounded-md`, `shadow-pixel`, `shadow-pixel-sm` |
| Tipografi | `--font-pixel` → `font-display`, `--font-body` → `font-sans` | `font-display`, `font-sans` |
| Boşluk | Tailwind 4 varsayılan ölçeği (4px taban, `--spacing: 0.25rem`) | `p-4`, `gap-6` … |

- `:root` koyu temadır; açık tema `.light` sınıfıyla gelir. `next-themes` sınıfı `<html>`'e yazar, seçim `localStorage`'da korunur. `ThemeProvider` alan layout'larındadır: `area="public"` (`theme`, koyu) ve `area="panel"` (`theme-panel`, açık).
- **Etkinlik teması:** `EventThemeScope` kapsayıcısı aynı değişkenleri `style` ile ezer (bkz. §14). Bileşenler hex içermediği için ek değişiklik gerekmez.

### Fontlar
- **Pixelify Sans** (`latin-ext`, 500–700): yalnızca BrandLogo ve özel başlıklar (`font-display`). Türkçe glif kontrolü yapıldı: `Ç Ğ İ I Ö Ş Ü ç ğ ı i ö ş ü` doğru çiziliyor.
- **Instrument Sans** (`latin-ext`): tüm metinler.
- İkisi de `next/font` ile kendi sunucumuzdan servis edilir.

### Bileşenler
| Bileşen | Yer | Not |
|---|---|---|
| `Button` | `components/ui/button.tsx` | Yeni `pixel` varyantı: köşesiz, sert gölge, basılınca gölgeye oturur |
| `Badge`, `Input`, `Select` | `components/ui/` | Token'lara bağlandı, yeniden kullanıldı |
| `Container` | `components/layout/container.tsx` | İçerik genişliği (max 72rem) ve yatay boşluk |
| `SectionHeader` | `components/shared/section-header.tsx` | Accent piksel karesi + başlık; `pixel` seçeneği |
| `ThemeToggle` | `components/layout/theme-toggle.tsx` | Koyu / Açık / Sistem, seçili olan işaretli |
| `BrandLogo` | `components/brand/brand-logo.tsx` | `full` (maskot + site adı + BAUNTEK), `compact`, `mark` |
| `AnimatedDino` | `components/brand/animated-dino.tsx` | Tek maskot; genişlikle boyutlanır, oran sabit |
| `PublicHeader`, `PublicNav`, `MobileNavigation` | `components/layout/` | Oturum durumu sunucuda okunur; aktif sayfa `aria-current` |
| `PublicFooter` | `components/layout/public-footer.tsx` | Dinamik yıl; iletişim yalnızca yayındaki etkinliğin ayarından |

### Menü kuralı
Menü ve footer bağlantıları `src/config/navigation.ts` içindedir. Yalnızca çalışan sayfalar eklenir.

### Bilinçli kararlar
- Site adı "Balıkesir Game Jam" yalnızca `src/config/site.ts` içinde yazılır.
- Sekme ve ana ekran simgesi (`src/app/favicon.ico`, `icon.png`, `apple-icon.png`) gece mavisi zeminde camgöbeği piksel oyun koludur; 16 pikselde dinozordan daha okunaklıdır.
- BAUNTEK alanı resmi logo dosyası sağlanana kadar metindir.
- Footer'da sosyal medya yok; doğrulanmış değer sağlanınca eklenecek. İletişim bilgisi yayındaki etkinliğin "Kontenjan ve iletişim" ayarından gelir, yoksa gösterilmez.
- Posterler arka plan olarak kullanılmadı; kapak motifi özgün piksel karo alanıdır.

## 14. Ana sayfa ve etkinlik teması (Aşama 2.2)

Bu bölüm ilk uygulamayı kaydeder. Güncel hero, hareket ve bölüm kompozisyonu §15'te açıklanan görsel revizyonla değiştirilmiştir.

### Etkinlik teması uygulaması
- `modules/events/theme.ts` → `buildEventThemeVars()`: `--primary`, `--secondary`, `--accent`, dolgu üzerindeki metin (`--*-foreground`, kontrasta göre otomatik), sahne (`--stage`, `--stage-surface`, `--stage-foreground`) ve `--font-pixel`.
- `components/event/event-theme-scope.tsx`: değişkenleri yalnızca kendi alt ağacına yazar. Header, footer ve diğer etkinlikler etkilenmez; her geçmiş etkinlik kartı kendi temasıyla çizilir.
- **Sahne** etkinliğin "oyun ekranı"dır: açık/koyu temadan bağımsız kendi zemin/metin rengi vardır. Kaydederken sahne metni ile zemin/yüzey arasında ≥ 4.5:1 kontrast zorunludur.
- Koyu temada kapsam içindeki piksel gölge `--secondary` olur; açık temada koyu kontur kalır. Hero yılı açık temada koyu metin + etkinlik renginde gölgeyle yazılır (açık zeminde cyan metin okunmaz).

### Ana sayfa bileşenleri — `components/home/`
| Bileşen | Not |
|---|---|
| `EventHero` | Sol: aşama rozeti, ad + büyük yıl, özet, Başvuru Yap / Etkinliği İncele, durum notu. Sağ: `EventStage` |
| `EventStage` | 64×40 piksellik özgün SVG sahne (kod, kalem, oyun kolu, gezegen, zemin) + maskot + konuşma balonu + gerçek verili üst şerit (başlangıç tarihi, kontenjanlar) |
| `Countdown` | İstemci bileşeni; gün/saat/dakika/saniye kutuları, süre dolunca sıfırda durur |
| `JourneyMap` | Dört duraklı "seviye haritası": tamamlanan (accent + onay), mevcut (primary + maskot), sıradaki (sakin). Mobilde dikey |
| `TeamGrid` | Kare piksel çerçeveli fotoğraf; fotoğraf yoksa baş harfler |
| `EventCard` | Kapak görseli ya da etkinlik renkleriyle üretilen piksel ufuk + yıl |
| `FaqList` | Radix `Accordion` (piksel artı/eksi işaretli) |
| `EventMascot` | Etkinliğin özel maskot görseli; yoksa sahnede `AnimatedDino` |

### Hareket
Tek sürekli hareket maskotun iki karelik, piksel adımlı bekleme animasyonudur (`animate-idle`, `animate-idle-cell`); `prefers-reduced-motion` ile durur. Geri sayım saniyede bir güncellenir.

### Referanslar hakkında not
Ana sayfa tasarımında codedex.io, globalgamejam.org, itch.io/jams ve BAUNTEK afişi bu geliştirme ortamından açılamadı (ağ politikası). Tasarım bu belgede yazılı ilkeler ve palete göre yapıldı; referanslar görsel olarak incelenmedi.

## 15. Ana sayfa görsel revizyonu (8 Aralık 2026)

Proje sahibinin yeni yönlendirmesiyle ana referans Codédex Holiday Hackathon oldu. Ana fikir: başlık ve gerçek etkinlik bilgileri, tam genişlikte bir oyun sahnesinin parçasıdır. Referansın illüstrasyonu, karakterleri, metni ve sayfa düzeni kopyalanmadı.

- Hero: özgün gece kampüsü, saat kulesi, çalışma masaları, devre yolu ve beyaz dinozor; HTML başlık, tarih, konum, gerçek başvuru durumu. Varsayılan görsel `public/images/gamejam-campus-v2.webp`; yönetimden girilen etkinlik kapağı önceliklidir. Bu görsel resmi BAUNTEK maskot varlığı değildir.
- Gerçek içerik: mevcut sorgu, tema, görünürlük ve yetki kuralları korunur. Yeni tablo, bağımlılık veya migration yazılmaz.
- Sayfa akışı: hero → sayaç → hakkında/kontenjan → beş aşamalı yol → izinli ekip → açıkça hazırlık durumundaki oyun/destekçi alanları → diğer/geçmiş etkinlikler → SSS. Takım oluşturma ayrı aşamadır.
- Hareket: kademeli hero girişi, ateş böcekleri, yalnız masaüstünde en fazla 72px arka plan kayması, ilk görünüşte bölüm geçişi, kart hover, değişen sayaç rakamı. Hareket azaltma tercihinde hepsi devre dışıdır.
- Metin/zemin: atmosferik sahne açık temada da gece kalır; diğer bölümler mevcut açık/koyu temayı izler. Yönetim ve kullanıcı paneline ana sayfa kompozisyonu uygulanmaz.
- Kampüs sahnesi ve dinozor yapay zekâyla üretilmiş özgün görsellerdir; referans sitelerden dosya alınmadı.


## 8 Aralık 2026 — Masaüstü sahne ve başvuru

Masaüstü ana sayfa hero yüksekliği üst menüyle birlikte bir viewport'a göre ayarlanır. Başlık, durum, tarih ve CTA görselin içine gömülmez. Özgün kampüsün karakteri ayrı dört kareli sprite ile değiştirilmiştir: `gamejam-campus-v2.webp` + `dino-sheet.webp`. Göz kırpma ve küçük poz hareketleri reduced-motion tercihinde durur. Yöneticiye ait özel kapak/maskot önceliklidir.

Public sitede 32 px kalın piksel ok ve bağlantılarda el imleci kullanılır; metin alanları normal metin imlecini korur. Etkinlik grupları geniş ekranda yan yana kart düzenindedir. Başvuru ekranı sakin, okunabilir form yüzeyi ve piksel karakterli etkinlik kenar alanından oluşur. Form metinleri gövde fontuyla, aşama başlıkları piksel fontuyla çizilir. Zorunlu alanlar yıldızla belirtilir. Form doğrudan açılır, ayrı doğrulama adımı yoktur; daha önce başvuranlar için takip bağlantısı kapalı bir bölümdedir. Ek mobil tasarım kapsam dışıdır.

Son görsel düzeltme: kullanıcı ekran görüntüsüne göre imleç 36 px koyu dolgulu, beyaz çerçeveli ve hafif parıltılı oyun oku oldu; bağlantılarda camgöbeği parıltı kullanılır. Header/footer/oturum ekranlarındaki ortak BrandLogo eski SVG yerine yeni özgün dinozorun sabit karesini kullanır.

## 16. Gece kampüsü: ışık ve sahne (24 Aralık 2026)

Seviye renkleri (23 Aralık) proje sahibi tarafından beğenilmedi ve kaldırıldı. Yerine, proje sahibinin beğendiği Codédex Holiday Hackathon sayfasının yaklaşımı alındı: site tek bir atmosferik piksel sahnedir. Renk, öğelere tek tek dağıtılmaz; görsellerden ve ışıktan gelir. Codédex'in çizimi, düzeni veya metni kullanılmadı.

Referans sayfa 26 Aralık'ta tarayıcıda açılıp tasarımla karşılaştırıldı. Ortak noktalar: gece mavisi zemin, sahnenin içine yerleşen piksel başlık, sıcak lamba ışığı, sayaç, sade bölümler. Tasarımda değişiklik gerekmedi.

| Token | Değer | Kullanım |
|---|---|---|
| `lamp` | `#FFBF69` | Lamba ve pencere ışığı: sayaç rakamı, yanan durak, ikon karosu. Üzerindeki yazı `lamp-ink` |
| `lamp-text` | koyu `#FFBF69`, açık `#8A4B00` | Zemin üzerindeki ışık renkli metin |
| `dusk` | koyu `#101A45`, açık `#E3E6FB` | Bölüm geçişlerindeki alacakaranlık |
| `night`, `night-deep`, `night-surface` | `#061433`, `#1A1A52`, `#0F2658` | Gece sahnesi; iki temada da aynı |

**Kurallar**
- `.night` verilen bölüm (sayaç, aşamalar, oyunlar, SSS) açık temada da gecedir; içindeki bileşenler token'ları otomatik gece karşılıklarıyla kullanır. Diğer bölümler temaya uyar.
- Camgöbeği eylemi, lamba rengi ışığı ve önemli bilgiyi, lime yalnızca olumlu/açık durumu anlatır. Kartlar sırayla farklı renge boyanmaz.
- Aşama haritasında geçilen ve mevcut durakların lambası yanar, sıradakiler sönüktür; dinozor mevcut durakta bekler. Durum metinle de yazılır.
- SSS: başlık üstte, altında görsel ve soru kutuları aynı üst çizgiden başlar; kutular kapalıyken görselin alt kenarına kadar uzar (dar ekranda alt alta).
- Sahne görselleri aynı çizimden kesilir: `campus-valley` (aşamalar), `campus-desk` (SSS), `campus-tower` (kapaksız etkinlik kartı, etkinliğin ikincil rengiyle karışır), `campus-path` (altbilgi).
- Altbilgi şeridi oynanabilir: `DinoRunner` aynı zemin görseli ve aynı dinozorla, şeridin boyunu değiştirmeden koşu oyunu sunar. Oyun yalnızca boşluk, tıklama veya dokunmayla başlar; hareket azaltmada zemin kaymaz. Engeller `lamp` rengindedir. Kurallar `src/utils/dino-runner.ts`.
- Metin kontrastı en az 4.5:1'dir; `tests/unit/theme-contrast.test.ts` değerleri `globals.css`ten hesaplar.
- Panel ve yönetim nötr kalır.
