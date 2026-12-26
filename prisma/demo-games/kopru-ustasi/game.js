// Köprü Ustası — sentetik demo oyunu. Kayan kalası boşluk veya dokunuşla bırak; üst üste binmeyen kısım düşer.
(function () {
  "use strict";
  var canvas = document.getElementById("game"), ctx = canvas.getContext("2d");
  var W = 320, H = 180, PLANK = 12, best = 0, stack, moving, over;
  function next() { var top = stack[stack.length - 1]; moving = { x: 0, w: top.w, dir: 1, speed: 1.2 + stack.length * 0.12 }; }
  function restart() { stack = [{ x: 110, w: 100 }]; over = false; next(); }
  function drop() {
    if (over) { restart(); return; }
    var top = stack[stack.length - 1];
    var left = Math.max(top.x, moving.x), right = Math.min(top.x + top.w, moving.x + moving.w);
    if (right - left < 2) { over = true; best = Math.max(best, stack.length - 1); return; }
    stack.push({ x: left, w: right - left });
    next();
  }
  document.addEventListener("keydown", function (e) { if (e.key === " " && !e.repeat) drop(); });
  canvas.addEventListener("pointerdown", drop);
  function frame() {
    if (!over) {
      moving.x += moving.dir * moving.speed;
      if (moving.x < 0 || moving.x + moving.w > W) { moving.dir *= -1; moving.x = Math.max(0, Math.min(W - moving.w, moving.x)); }
    }
    ctx.fillStyle = "#1c2b2a"; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#284442"; for (var i = 0; i < 8; i++) ctx.fillRect(i * 44 - 6, 120 - (i % 3) * 14, 30, 80);
    var shift = Math.max(0, stack.length - 9) * PLANK;
    stack.forEach(function (p, n) { ctx.fillStyle = n % 2 ? "#e0a458" : "#c98438"; ctx.fillRect(p.x, H - PLANK * (n + 1) + shift, p.w, PLANK - 1); });
    if (!over) { ctx.fillStyle = "#fff1d6"; ctx.fillRect(moving.x, H - PLANK * (stack.length + 1) + shift, moving.w, PLANK - 1); }
    ctx.fillStyle = "#fff1d6"; ctx.font = "9px monospace"; ctx.fillText("Kat " + (stack.length - 1) + "   En iyi " + best, 8, 14);
    if (over) { ctx.textAlign = "center"; ctx.fillText("Köprü yıkıldı! Yeniden kurmak için boşluk veya dokun.", W / 2, 40); ctx.textAlign = "left"; }
    requestAnimationFrame(frame);
  }
  restart(); frame();
})();
