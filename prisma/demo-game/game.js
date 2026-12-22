// Kum Saati Feneri — sentetik demo oyunu. Ok tuşları veya A/D ile feneri hareket ettir, düşen kıvılcımları topla.
(function () {
  "use strict";
  var canvas = document.getElementById("game");
  var ctx = canvas.getContext("2d");
  var W = canvas.width, H = canvas.height;
  var keys = {};
  var player = { x: W / 2, w: 18 };
  var sparks = [];
  var score = 0, misses = 0, tick = 0, over = false;
  document.addEventListener("keydown", function (e) { keys[e.key] = true; if (over && e.key === " ") restart(); });
  document.addEventListener("keyup", function (e) { keys[e.key] = false; });
  canvas.addEventListener("pointermove", function (e) { var r = canvas.getBoundingClientRect(); player.x = ((e.clientX - r.left) / r.width) * W; });
  canvas.addEventListener("pointerdown", function () { if (over) restart(); });
  function restart() { sparks = []; score = 0; misses = 0; tick = 0; over = false; }
  function step() {
    tick++;
    if (!over) {
      if (keys.ArrowLeft || keys.a) player.x -= 3;
      if (keys.ArrowRight || keys.d) player.x += 3;
      player.x = Math.max(player.w / 2, Math.min(W - player.w / 2, player.x));
      if (tick % Math.max(12, 40 - score) === 0) sparks.push({ x: 8 + Math.random() * (W - 16), y: -4, v: 0.8 + Math.random() * (0.6 + score / 40) });
      for (var i = sparks.length - 1; i >= 0; i--) {
        var s = sparks[i];
        s.y += s.v;
        if (s.y > H - 22 && s.y < H - 10 && Math.abs(s.x - player.x) < player.w / 2 + 2) { sparks.splice(i, 1); score++; continue; }
        if (s.y > H) { sparks.splice(i, 1); misses++; if (misses >= 5) over = true; }
      }
    }
    draw();
    requestAnimationFrame(step);
  }
  function draw() {
    ctx.fillStyle = "#1a0f1f"; ctx.fillRect(0, 0, W, H);
    var glow = ctx.createRadialGradient(player.x, H - 16, 2, player.x, H - 16, 50 + score);
    glow.addColorStop(0, "rgba(255,210,63,0.45)"); glow.addColorStop(1, "rgba(255,210,63,0)");
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#ffd23f";
    sparks.forEach(function (s) { ctx.fillRect(Math.round(s.x) - 1, Math.round(s.y) - 1, 3, 3); });
    ctx.fillStyle = "#ff8a3d"; ctx.fillRect(Math.round(player.x - player.w / 2), H - 18, player.w, 8);
    ctx.fillStyle = "#fff4e8"; ctx.fillRect(Math.round(player.x) - 2, H - 24, 4, 6);
    ctx.font = "8px monospace"; ctx.fillText("Kıvılcım: " + score + "   Kaçan: " + misses + "/5", 6, 12);
    if (over) { ctx.textAlign = "center"; ctx.fillText("Fener söndü! Tekrar için boşluk veya dokun.", W / 2, H / 2); ctx.textAlign = "left"; }
  }
  step();
})();
