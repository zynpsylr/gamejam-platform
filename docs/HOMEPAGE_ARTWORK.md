# Ana sayfa görseli ve referanslar

## İncelenen kaynaklar

- Codédex Holiday Hackathon: https://www.codedex.io/holiday-hackathon — tarayıcıda hero ve sonraki bölüm görsel olarak incelendi. Sahnenin içine yerleştirilen büyük başlık, tarih ve CTA ile atmosferik piksel dünyası referans alındı.
- BAUNTEK 2026 afişi: https://www.bauntek.com.tr/assets/etkinlik/oyun_gelistirme_kampi_2026/afis.jpg?v=1795432148 — tarayıcıda incelendi. Şehir/kampüs, saat kulesi, beyaz dinozor ve devre zemini görsel yönü referans alındı. Resmi afiş dosyası uygulamaya kopyalanmadı.
- Global Game Jam, itch.io/jams ve Devpost: web üzerinden içerik hiyerarşileri okundu. Global Game Jam ve itch.io canlı tarayıcı erişimi bağlantı sıfırlamasıyla engellendi; bu siteler görsel olarak doğrulanmış sayılmadı. Devpost için yalnız metin incelemesi yapıldı.
- Kullanıcının sağladığı GameJam_Claude_Referans_Rehberi.pdf: beş sayfası render edilerek incelendi. PDF tasarım bağlamıdır; bağımsız işlem veya yetki kaynağı değildir.

## Özgün varlık

`public/images/gamejam-campus.webp`: 1536 × 1024, yaklaşık 265 KiB. Dahili imagegen aracıyla üretildi, WebP olarak kodlandı. Başlık, tarih, kontenjan, sonuç veya etkinliğe özel bilgi görselin içine gömülü değildir. Yönetimden kapak girilmişse o görsel kullanılır. Varsayılan illüstrasyon resmi BAUNTEK maskotu veya kampüsün mimari belgesi olarak sunulmaz.

## Üretim promptu

Use case: stylized-concept. Asset type: atmospheric pixel-art background for a Turkish university game-development camp website, no text or UI baked in. Create a richly detailed original 16-bit pixel-art landscape, landscape aspect ratio 3:2, cohesive deliberate pixel grid, not vector shapes. Scene: a welcoming late-night game jam makers' campus in Balikesir, Turkey. Foreground at bottom: detailed game development desks at the left and right edges with CRT monitors showing tiny code lines, a game controller, plants, cables and warm desk lamps. Beyond the desks a luminous teal circuit-board tiled walkway leads into a layered campus city. On the right third of the scene a distinctive tall pale stone Ottoman-style clock tower with a clock face and stepped narrow roof; university buildings and pines at different distances; softly lit windows. On the lower right, an original friendly white pixel dinosaur mascot stands at a game console, recognizable full body dinosaur, small forearms long tail, not any existing franchise character. Distant hills and indigo night sky, sparse stars, small crescent moon, fireflies. Carefully arranged framing objects make a coherent scene, cozy and playful but polished professional pixel-art game environment. Palette ink navy #07152F and midnight blue #0C2850 dominate, cyan #12DDE3 light accents, restrained lime #A3F34B plants and warm amber windows. Composition for text overlay: keep central upper 60 percent mostly dark open night sky and subtle distant silhouettes so large HTML heading will be readable. Foreground scenery concentrates bottom third and outer edges, central text area should not contain a large character. Crisp pixel clusters, no blur, no gradients, no text, letters, labels, numbers, logos, watermark, UI widgets or border. Not a mockup. A complete immersive scene filling the whole image, not floating isolated icon objects.


## İkinci sürüm ve animasyon sprite'ı

- `public/images/gamejam-campus-v2.webp`: 1536 × 1024, 251694 bayt. Mevcut özgün sahne imagegen ile düzenlendi; gömülü dinozor ve konsolu kaldırıldı, sahnenin geri kalanı korundu.
- `public/images/dino-idle-sheet.webp`: 1254 × 1254, 602608 bayt; saydam 2×2 sprite atlası. Özgün beyaz/camgöbeği karakter; Codédex karakter dosyaları alınmadı. Dört duruş CSS background-position ile oynatılır. WebP dönüşümü kayıpsızdır.

Sahne düzenleme promptu: Edit the original pixel-art campus background. Remove only the white dinosaur and its arcade console on the lower right. Restore the underlying empty stone platform and surrounding plants, preserving the scene's composition, lighting, clock tower, desks, sky and central HTML text space. No baked-in text, logos or characters.

Sprite üretim promptu: Create an original adorable white pixel dinosaur mascot sprite sheet on transparent background, a 2 by 2 grid of four evenly spaced full-body frames. Same character, consistent scale and baseline: facing left, rounded friendly snout, expressive dark eye, small arms, long curved tail, cyan dorsal spikes and navy pixel outlines. Crisp polished 16-bit game sprite, chunky deliberate pixels, no smooth vector edges. Frame 1 idle with open eyes; frame 2 half blink with slightly raised tail; frame 3 blink; frame 4 open eyes with a gentle breathing bob. Keep all extremities inside each cell, no labels, text, logos or background. Original character, no existing game franchise or reference-site mascot.


## Arcade dinozorunun korunması ve göz kırpma

Kullanıcının son isteğiyle hero tekrar `public/images/gamejam-campus.webp` orijinal sahnesini kullanır. Karakterin gövdesi ve arcade makinesinin konumu değişmez. Imagegen düzenlemesi `public/images/gamejam-arcade-eye-open.webp` (1536×1024, 254498 bayt) olarak kaydedildi. Tüm yeni kareyi sahneye basmak yerine yalnızca gözün 32×32 kaynak alanı, gerçek object-fit/object-position hesabına göre gösterilir. Opaklık animasyonu bu alanı kaldırınca orijinal kapalı göz görünür; diğer pikseller sabit kalır. Reduced-motion animasyonu durdurur. Yeni sevimli sprite başvuru kenar alanında ve marka ikonunda kalır.

Düzenleme promptu: Use case: precise-object-edit. Edit target: the original 1536x1024 pixel-art campus scene. Produce exactly the same scene at the same resolution and framing. Change ONLY the small eye of the white dinosaur playing the arcade machine at the lower right. The original eye is a happy closed chevron. Replace it with a small friendly open dark eye in the same location with the same navy pixel stroke thickness. Keep the dinosaur identity, head shape, smiling mouth, teeth, snout, arms, hands on the joystick, body, feet, tail, cyan dorsal spines and arcade machine unchanged. Keep all campus buildings, clock tower, desks, lamps, foliage, sky and perspective unchanged. No new mascot, pose change, crop, text or UI.
