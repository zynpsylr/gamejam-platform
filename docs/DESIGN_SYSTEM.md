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
- `accent` yalnızca gerçek bir olumlu durumu işaret eder; dekoratif "yeşil" olarak harcanmaz.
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

Varsayılan marka görünümü koyudur; kullanıcı açık, koyu veya sistem temasını seçebilir ve seçimi tarayıcıda saklanır (üç arayüzde ortak). Açık temada neon tonlar beyaz üzerinde metin olarak okunmadığı için **metin-güvenli** karşılıkları kullanılır:

| Token | Açık tema değeri | Not |
|---|---|---|
| `background` | `#F4F8FF` | |
| `surface` | `#FFFFFF` | |
| `text` | `#0E1B33` | beyaz üzerinde 17.2 |
| `muted` | `#5B6F8C` | beyaz üzerinde 5.1 |
| `primary` (metin/bağlantı) | `#0B7C80` | beyaz üzerinde 5.0; dolgu olarak `#12DDE3` + koyu yazı korunur |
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

Gerçek maskot dosyası proje sahibi tarafından sağlanacak. O zamana kadar `src/components/brand/mascot.tsx` içinde **açıkça geçici olarak işaretlenmiş** (`data-placeholder="mascot"`), özgün ve basit bir piksel SVG kullanılır. Gerçek dosya geldiğinde yalnızca bu bileşenin içi değişir; kullanım yerleri etkilenmez.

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
- Panel ve yönetim ekranlarında kendiliğinden hareket yok. Herkese açık ana sayfa bilinçli istisnadır: proje sahibinin isteğiyle "canlı oyun dünyası" olarak tasarlandı (ayrıntı: bölüm 15). Orada da yalnızca `transform`/`opacity` animasyonu kullanılır.
- Kullanıcı eylemine yanıt veren hareket serbest: buton basma, menü açılma, aşama tamamlanınca rozet "pop".
- Panel ve yönetimde yalnızca 120–180 ms işlevsel geçişler.
- `prefers-reduced-motion` açıksa tüm kendiliğinden animasyonlar durur (mevcut `globals.css` kuralı).

## 8. Üç arayüz

| | Herkese açık site | Kullanıcı paneli | Yönetim paneli |
|---|---|---|---|
| Amaç | Etkinliği tanıtmak, başvuru almak, sonuçları göstermek | Katılımcının/eğitmenin/jürinin yapacağı işi göstermek | Organizasyonu hızlı ve hatasız yönetmek |
| Oyun yoğunluğu | Yüksek | Orta | Düşük |
| Tema | Koyu varsayılan, kullanıcı seçimi korunur | Aynı tercih | Aynı tercih |
| Piksel font | Başlıklar, geri sayım, aşama haritası | Yalnızca etkinlik başlığı ve ilerleme sayıları | Yok (yalnızca logo) |
| Etkinlik teması | Tam (renk, kapak, maskot) | Etkinlik şeridi ve vurgu rengi | Yalnızca etkinlik seçicide renk noktası |
| Köşe / gölge | Piksel köşe, sert gölge | Hafif yuvarlak, gölgesiz | Hafif yuvarlak, ince kenarlık |
| Maskot | Kapak, boş durum, başarı anları | Boş durum, başarı anları | Yok |
| İkon | Lucide (ileride piksel set) | Lucide | Lucide |

**Herkese açık site:** güçlü kapak (etkinlik adı piksel fontla, tarih, konum, geri sayım, başvuru butonu, maskot), aşama haritası (aşamalar gerçekten sıralı olduğu için numaralı "seviye haritası" uygundur), etkinlik kartları, SSS, ekip ve sponsorlar. Ana sayfanın ayrıntılı gereksinimleri ayrıca verilecek.

**Kullanıcı paneli:** role göre sidebar; üstte aktif etkinlik şeridi (etkinlik rengi + aşama). "XP/ilerleme" görselleri yalnızca gerçek veriye dayanır (devam oranı, teslim adımları); sahte puan/rozet yok.

**Yönetim paneli:** Linear'dan ilhamla sakin ve yoğun: nötr yüzeyler, ince kenarlıklar, net tablo, klavyeyle kullanılabilir formlar, anlamsal durum rozetleri. Oyun öğesi yok; marka yalnızca logoda.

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
| Ana renk | `--primary` (dolgu), `--primary-foreground`, `--link` (metin olarak primary; açık temada `#0B7C80`) | `bg-primary`, `text-link` |
| İkincil | `--secondary`, `--secondary-foreground` | `bg-secondary`, `border-secondary` |
| Vurgu | `--accent`, `--accent-foreground` | `bg-accent` |
| Sakin | `--muted` (hover/ikincil zemin), `--muted-foreground` | `bg-muted`, `text-muted-foreground` |
| Durum | `--success`, `--warning`, `--error` (`destructive` = `error`) | `text-success`, `bg-error/12` … |
| Çizgi | `--border`, `--input`, `--ring` | `border`, `ring` |
| Maskot | `--mascot` | `text-mascot` |
| Şekil | `--radius` (6px), `--pixel` (4px), `--pixel-shadow` | `rounded-md`, `shadow-pixel`, `shadow-pixel-sm` |
| Tipografi | `--font-pixel` → `font-display`, `--font-body` → `font-sans` | `font-display`, `font-sans` |
| Boşluk | Tailwind 4 varsayılan ölçeği (4px taban, `--spacing: 0.25rem`) | `p-4`, `gap-6` … |

- `:root` koyu temadır; açık tema `.light` sınıfıyla gelir. `next-themes` sınıfı `<html>`'e yazar, seçim `localStorage`'da korunur (`defaultTheme="dark"`).
- **Etkinlik teması:** `EventThemeScope` kapsayıcısı aynı değişkenleri `style` ile ezer (bkz. §14). Bileşenler hex içermediği için ek değişiklik gerekmez.

### Fontlar
- **Pixelify Sans** (`latin-ext`, 500–700): yalnızca BrandLogo ve özel başlıklar (`font-display`). Türkçe glif kontrolü yapıldı: `Ç Ğ İ I Ö Ş Ü ç ğ ı i ö ş ü` doğru çiziliyor.
- **Instrument Sans** (`latin-ext`): tüm metinler.
- İkisi de `next/font` ile kendi sunucumuzdan servis edilir.

### Bileşenler
| Bileşen | Yer | Not |
|---|---|---|
| `Button` | `components/ui/button.tsx` | Yeni `pixel` varyantı: köşesiz, sert gölge, basılınca gölgeye oturur |
| `Card` | `components/ui/card.tsx` | `default` ve `pixel` varyantları |
| `Badge`, `Input`, `Select`, `Dialog` | `components/ui/` | Token'lara bağlandı, yeniden kullanıldı |
| `Container` | `components/layout/container.tsx` | İçerik genişliği (max 72rem) ve yatay boşluk |
| `SectionHeader` | `components/shared/section-header.tsx` | Accent piksel karesi + başlık; `pixel` seçeneği |
| `ThemeToggle` | `components/layout/theme-toggle.tsx` | Koyu / Açık / Sistem, seçili olan işaretli |
| `BrandLogo` | `components/brand/brand-logo.tsx` | `full` (maskot + GAME JAM + BAUNTEK), `compact`, `mark` |
| `Mascot` | `components/brand/mascot.tsx` | Geçici SVG, tam sayı ölçek |
| `PublicHeader`, `PublicNav`, `MobileNavigation` | `components/layout/` | Oturum durumu sunucuda okunur; aktif sayfa `aria-current` |
| `PublicFooter` | `components/layout/public-footer.tsx` | Dinamik yıl; iletişim yalnızca yayındaki etkinliğin ayarından |

### Menü kuralı
`src/config/navigation.ts` içindeki `enabled: false` öğeler bağlantı olarak çizilmez, "Yakında" olarak gösterilir. Bir sayfa tamamlandığında yalnızca `enabled` açılır.

### Bilinçli kararlar
- BAUNTEK alanı resmi logo dosyası sağlanana kadar metindir.
- Footer'da sosyal medya yok; doğrulanmış değer sağlanınca eklenecek. İletişim bilgisi yayındaki etkinliğin "Kontenjan ve iletişim" ayarından gelir, yoksa gösterilmez.
- Posterler arka plan olarak kullanılmadı; kapak motifi özgün piksel karo alanıdır.

## 14. Ana sayfa ve etkinlik teması (Aşama 2.2)

### Etkinlik teması uygulaması
- `modules/events/theme.ts` → `buildEventThemeVars()`: `--primary`, `--secondary`, `--accent`, dolgu üzerindeki metin (`--*-foreground`, kontrasta göre otomatik), sahne (`--stage`, `--stage-surface`, `--stage-foreground`) ve `--font-pixel`.
- `components/event/event-theme-scope.tsx`: değişkenleri yalnızca kendi alt ağacına yazar. Header, footer ve diğer etkinlikler etkilenmez; her geçmiş etkinlik kartı kendi temasıyla çizilir.
- **Sahne** etkinliğin "oyun ekranı"dır: açık/koyu temadan bağımsız kendi zemin/metin rengi vardır. Kaydederken sahne metni ile zemin/yüzey arasında ≥ 4.5:1 kontrast zorunludur.
- Koyu temada kapsam içindeki piksel gölge `--secondary` olur; açık temada koyu kontur kalır. Hero yılı açık temada koyu metin + etkinlik renginde gölgeyle yazılır (açık zeminde cyan metin okunmaz).

### Ana sayfa bileşenleri
Aşama 2.2 yeniden tasarımında değişti; güncel liste bölüm 15'te.

### Referanslar hakkında not
Referans siteler (codedex.io, globalgamejam.org, itch.io/jams, devpost) bu geliştirme ortamından açılamadı (ağ politikası). Yeniden tasarımda yön, proje sahibinin hazırladığı "GameJam Claude Referans Rehberi" PDF'inden alındı; siteler doğrudan incelenmedi ve hiçbir çizim kopyalanmadı.

## 15. Ana sayfa yeniden tasarımı: piksel oyun dünyası (Aşama 2.2, revizyon)

İlk ana sayfa "fazla düz ve jenerik" bulunduğu için hero ve bölüm kompozisyonu yeniden kuruldu.

### Yön
- **Ana fikir:** sayfa tek bir yatay oyun dünyasıdır. Hero, etkinliğin "başlangıç ekranı"; aşağıdaki bölümler sahne (koyu, `bg-stage`) ve sayfa (açık/koyu tema) bantları olarak sırayla gelir.
- **2026 BAUNTEK afişinden:** beyaz piksel dinozor, Balıkesir silüeti (Saat Kulesi, sütunlu üniversite binası, anten ışıklı Teknokent kulesi), turkuaz devre yolları, derin mavi zemin, yeşillik.
- **Codédex Holiday Hackathon'dan (PDF'teki tarifiyle):** başlık, tarih ve CTA sahnenin bir parçasıdır; bir "çalışma masası" (kod yazılan ekran + oyun ekranı) atmosferi.
- **Global Game Jam'den:** bilgi mimarisi; hakkında → aşamalar → ekip → etkinlikler → oyunlar → sponsorlar → SSS.
- **itch.io'dan:** etkinlik kartlarında kapak + yıl + durum rozeti.
- **Devpost'tan:** işlevsel hiyerarşi; tarih, konum, kontenjan ve başvuru durumu her zaman ilk bakışta.

### Bileşenler
| Dosya | Not |
|---|---|
| `components/pixel/pixel-sprite.tsx`, `sprites.ts` | Metin tabanlı sprite'lar (palet anahtarları tema token'larına bağlı), satır içi dikdörtgen birleştirmeyle SVG. Dinozor (bekleme, göz kırpma, iki koşu karesi), oyun kolu, kalem, kod etiketi, aşama ve bölüm simgeleri |
| `home/hero-world.tsx` | Katmanlı sahne: gökyüzü bantları → yıldızlar → bulutlar → şehir silüeti ve simge yapılar → tepeler/ağaçlar → devre zemini; önde masa, maskot, konuşma balonu, yüzen nesneler |
| `home/parallax-scene.tsx` | İstemci: kaydırma ve fare konumunu CSS değişkenine yazar (rAF, görünür değilken durur, dokunmatikte ve reduced-motion'da kapalı) |
| `home/reveal.tsx` | İstemci: görünüme giren bloğu bir kez belirgin yapar; JS yoksa içerik zaten görünür |
| `home/event-hero.tsx` | Durum rozeti, ad + büyük yıl, slogan, özet, Başvuru Yap / Etkinliği İncele, durum notu, tarih ve konum çipleri |
| `home/countdown.tsx` | Arcade skor tabelası: 24 bölmeli dönem ilerleme çubuğu (`role="progressbar"`), düşen rakamlar |
| `home/journey-map.tsx` | Beş duraklı seviye haritası (Başvuru, Eğitim Kampı, Takım Oluşturma, Game Jam, Sonuçlar): geçilen bayrak, mevcut dinozor + nabız, sıradaki kilit. Mobilde dikey |
| `home/team-grid.tsx` | Karakter seçim kartları (damalı arka plan, üzerine gelince "1P") |
| `home/event-card.tsx` | Kapak görseli ya da etkinlik renkleriyle üretilen şehir + dinozor + yıl; durum rozeti |
| `home/games-showcase.tsx` | Oyun modülü gelene kadar arcade kabini yer tutucusu; sahte oyun yok |
| `home/sponsors-band.tsx` | Sponsor modülü gelene kadar açıklama; yalnızca gerçek iletişim e-postası varsa "Destek ol" |
| `home/faq-list.tsx` | Diyalog kutusu görünümlü accordion + dinozor balonu |
| `home/section-title.tsx` | Piksel simge karosu + kabartma gölgeli başlık |
| `layout/public-footer.tsx` | Footer üstünde koşan dinozorlu zemin şeridi |

### Hareket envanteri (hepsi `globals.css`, `steps()` ile kare kare)
- Hero girişi: rozet → başlık → yıl → slogan → metin → CTA kademeli (`.enter`), dinozor yukarıdan iner (`.dino-land`), balon açılır (`.bubble-pop`), slogan sonunda yanıp sönen imleç.
- Sürekli ve hafif: yıldız parlaması, bulut kayması, pencere ışıkları, Teknokent anten ışığı, devre yollarında akan ışık (`.circuit-pulse`), ekranda yazılan kod satırları, oyun ekranında zıplayan karakter, dinozor bekleme + göz kırpma, yüzen nesneler.
- Paralaks: katmanlar `--depth` ile kaydırma ve fareye göre kayar.
- Bölümler: kaydırınca bir kez belirir (`.reveal`), aşama haritası yolu yürür, mevcut durak nabız atar, geri sayım rakamları düşer, "yükleniyor" çubuğu sırayla yanar, footer'da dinozor koşar.
- Kullanıcıya yanıt: CTA üzerine gelince zıplama, kart kapağında yakınlaşma, karakter kartında kayan dama deseni.
- `prefers-reduced-motion: reduce`: tüm animasyonlar ve paralaks durur, sahne statik ve eksiksiz çizilir.
