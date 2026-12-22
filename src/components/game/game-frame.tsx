/**
 * HTML5 oyun çerçevesi. Kaynak ayrı oyun origin'indedir; sandbox izinleri sunucuda belirlenir
 * (allow-top-navigation, allow-popups, allow-forms ve allow-modals hiçbir zaman verilmez).
 */
export function GameFrame({ src, sandbox, title }: { src: string; sandbox: string; title: string }) {
  return (
    <div className="border-4 border-foreground bg-stage shadow-[6px_6px_0_0_var(--color-primary)]">
      <iframe
        src={src}
        title={title + " — oyun"}
        sandbox={sandbox}
        allow="fullscreen; gamepad; autoplay"
        allowFullScreen
        referrerPolicy="no-referrer"
        loading="lazy"
        className="aspect-video w-full bg-stage"
      />
    </div>
  );
}
