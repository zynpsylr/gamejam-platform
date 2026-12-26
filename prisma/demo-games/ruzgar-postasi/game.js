// Rüzgâr Postası — sentetik demo oyunu. Boşluk/dokunma ile yüksel, kulelerin arasından geçip mektupları topla.
(function () {
  "use strict";
  var canvas = document.getElementById("game"), ctx = canvas.getContext("2d");
  var W = 320, H = 180, GAP = 62, bird, towers, tick, score, state = "ready", best = 0;
  function reset() { bird = { y: 80, v: 0 }; towers = []; tick = 0; score = 0; }
  function flap() { if (state !== "play") { if (state === "over") reset(); state = "play"; } bird.v = -2.1; }
  document.addEventListener("keydown", function (e) { if (e.key === " " || e.key === "ArrowUp") flap(); });
  canvas.addEventListener("pointerdown", flap);
  function update() {
    tick++;
    bird.v += 0.11; bird.y += bird.v;
    if (tick % 105 === 1) towers.push({ x: W, top: 20 + Math.random() * (H - GAP - 50), taken: false });
    towers.forEach(function (t) {
      t.x -= 1.3 + score * 0.02;
      if (t.x < 76 && t.x + 22 > 60 && (bird.y < t.top || bird.y + 10 > t.top + GAP)) state = "over";
      if (!t.taken && t.x + 11 < 68) { t.taken = true; score++; }
    });
    towers = towers.filter(function (t) { return t.x > -30; });
    if (bird.y > H - 12 || bird.y < -20) state = "over";
    if (state === "over") best = Math.max(best, score);
  }
  function frame() {
    if (state === "play") update();
    ctx.fillStyle = "#13294b"; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#1e3f70"; for (var i = 0; i < 6; i++) ctx.fillRect(((i * 70 - tick * 0.3) % 420 + 420) % 420 - 60, 30 + (i % 3) * 30, 40, 6);
    towers.forEach(function (t) {
      ctx.fillStyle = "#7a5c9e"; ctx.fillRect(t.x, 0, 22, t.top); ctx.fillRect(t.x, t.top + GAP, 22, H);
      if (!t.taken) { ctx.fillStyle = "#fff4e8"; ctx.fillRect(t.x + 6, t.top + GAP / 2 - 4, 10, 7); ctx.fillStyle = "#e4572e"; ctx.fillRect(t.x + 10, t.top + GAP / 2 - 2, 2, 2); }
    });
    ctx.fillStyle = "#f7b538"; ctx.fillRect(60, bird.y, 16, 10); ctx.fillStyle = "#fff4e8"; ctx.fillRect(62, bird.y + (tick % 16 < 8 ? 3 : 6), 8, 3); ctx.fillStyle = "#13294b"; ctx.fillRect(72, bird.y + 2, 2, 2);
    ctx.fillStyle = "#fff4e8"; ctx.font = "9px monospace"; ctx.fillText("Mektup " + score + "   En iyi " + best, 8, 14);
    if (state !== "play") { ctx.textAlign = "center"; ctx.fillText(state === "ready" ? "Uçmak için boşluk veya dokun" : "Posta düştü! Tekrar: boşluk veya dokun", W / 2, 60); ctx.textAlign = "left"; }
    requestAnimationFrame(frame);
  }
  reset(); frame();
})();
