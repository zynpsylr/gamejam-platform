// Gölge Geçidi — sentetik demo oyunu. Bir taşa basınca kendisi ve komşuları yanar/söner; bütün taşları yak.
(function () {
  "use strict";
  var canvas = document.getElementById("game"), ctx = canvas.getContext("2d");
  var N = 4, SIZE = 32, X0 = 96, Y0 = 34;
  var level = 1, moves = 0, cursor = { x: 0, y: 0 }, grid, won = false;
  function toggle(x, y) {
    [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
      var cx = x + d[0], cy = y + d[1];
      if (cx >= 0 && cy >= 0 && cx < N && cy < N) grid[cy][cx] = !grid[cy][cx];
    });
  }
  // Yanık tahtadan rastgele basışlarla geri gidilir; böylece her bölümün çözümü vardır.
  function start() {
    do {
      grid = Array.from({ length: N }, function () { return Array(N).fill(true); });
      for (var i = 0; i < level + 2; i++) toggle(Math.floor(Math.random() * N), Math.floor(Math.random() * N));
    } while (solved());
    moves = 0; won = false; draw();
  }
  function solved() { return grid.every(function (row) { return row.every(Boolean); }); }
  function press(x, y) {
    if (won) { level++; start(); return; }
    toggle(x, y); moves++; won = solved(); draw();
  }
  document.addEventListener("keydown", function (e) {
    if (e.key === "ArrowLeft") cursor.x = (cursor.x + N - 1) % N;
    else if (e.key === "ArrowRight") cursor.x = (cursor.x + 1) % N;
    else if (e.key === "ArrowUp") cursor.y = (cursor.y + N - 1) % N;
    else if (e.key === "ArrowDown") cursor.y = (cursor.y + 1) % N;
    else if (e.key === " " || e.key === "Enter") { press(cursor.x, cursor.y); return; }
    else if (e.key === "r") { start(); return; }
    else return;
    draw();
  });
  canvas.addEventListener("pointerdown", function (e) {
    var r = canvas.getBoundingClientRect(), scale = Math.min(r.width / 320, r.height / 180);
    var px = (e.clientX - r.left - (r.width - 320 * scale) / 2) / scale, py = (e.clientY - r.top - (r.height - 180 * scale) / 2) / scale;
    var x = Math.floor((px - X0) / SIZE), y = Math.floor((py - Y0) / SIZE);
    if (won || (x >= 0 && y >= 0 && x < N && y < N)) { if (!won) cursor = { x: x, y: y }; press(x, y); }
  });
  function draw() {
    ctx.fillStyle = "#101424"; ctx.fillRect(0, 0, 320, 180);
    ctx.font = "9px monospace"; ctx.fillStyle = "#cdd6ff";
    ctx.fillText("Bölüm " + level + "   Hamle " + moves + "   R: baştan", X0, 22);
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      ctx.fillStyle = grid[y][x] ? "#ffcf5c" : "#2a3157";
      ctx.fillRect(X0 + x * SIZE + 2, Y0 + y * SIZE + 2, SIZE - 4, SIZE - 4);
      ctx.fillStyle = grid[y][x] ? "#fff2c4" : "#39427a";
      ctx.fillRect(X0 + x * SIZE + 6, Y0 + y * SIZE + 6, 6, 6);
      if (x === cursor.x && y === cursor.y) { ctx.strokeStyle = "#7de2d1"; ctx.lineWidth = 2; ctx.strokeRect(X0 + x * SIZE + 1, Y0 + y * SIZE + 1, SIZE - 2, SIZE - 2); }
    }
    if (won) { ctx.fillStyle = "#101424e6"; ctx.fillRect(60, 76, 200, 28); ctx.fillStyle = "#ffcf5c"; ctx.textAlign = "center"; ctx.fillText("Geçit aydınlandı! Boşluk: sonraki bölüm", 160, 93); ctx.textAlign = "left"; }
  }
  start();
})();
