import { describe, expect, it } from "vitest";
import { CACTUS_SMALL, CACTUS_TALL, CACTUS_TWIN } from "@/components/pixel/sprites";
import { IDLE_GAME, JUMP_HEIGHT, OBSTACLES, jump, maxSpeed, scoreOf, startGame, step, type ObstacleKind, type RunnerGame } from "@/utils/dino-runner";

const DT = 1 / 60;
const run = (game: RunnerGame, frames: number, width = 1200) => {
  for (let i = 0; i < frames; i++) game = step(game, DT, width, () => 0.5);
  return game;
};

describe("dinozor oyunu", () => {
  it("başlatılmadan ilerlemez", () => {
    expect(run(IDLE_GAME, 60)).toBe(IDLE_GAME);
  });

  it("zıplar, şeride sığan yüksekliğe çıkar ve iner; havada ikinci kez zıplamaz", () => {
    let game = jump(startGame());
    let top = 0;
    for (let i = 0; i < 40; i++) {
      game = step(game, DT, 1200);
      top = Math.max(top, game.y);
      if (game.y > 0) expect(jump(game)).toBe(game);
    }
    expect(top).toBeGreaterThan(JUMP_HEIGHT - 1);
    expect(top).toBeLessThanOrEqual(JUMP_HEIGHT);
    expect(game.y).toBe(0);
  });

  it("zıplamayan dinozor engele çarpar ve skor donar", () => {
    const over = run(startGame(), 600);
    expect(over.status).toBe("over");
    expect(scoreOf(over)).toBeGreaterThan(0);
    expect(run(over, 60)).toBe(over);
  });

  it.each([390, 1200])("%ipx genişlikte her engel, en yüksek hızda bile zıplanarak geçilebilir", (width) => {
    for (const kind of Object.keys(OBSTACLES) as ObstacleKind[]) {
      for (const speed of [280, maxSpeed(width)]) {
        // Kaç farklı karede basmak kurtarıyor? En az 6 kare (0,1 sn) pay olmalı.
        let safeFrames = 0;
        for (let wait = 0; wait < 90; wait++) {
          let game: RunnerGame = { ...startGame(), speed, nextAt: Infinity, obstacles: [{ id: 0, kind, x: 390 }] };
          for (let i = 0; i < 400 && game.status === "playing" && game.obstacles.length; i++) {
            if (i === wait) game = jump(game);
            game = step(game, DT, width);
          }
          if (game.status === "playing") safeFrames++;
        }
        expect(safeFrames, `${kind} @ ${speed}`).toBeGreaterThanOrEqual(6);
      }
    }
  });

  it("engel çizimleri çarpışma ölçüleriyle aynı boydadır", () => {
    for (const [kind, rows] of Object.entries({ small: CACTUS_SMALL, tall: CACTUS_TALL, twin: CACTUS_TWIN })) {
      const { width, height } = OBSTACLES[kind as ObstacleKind];
      expect(rows.every((row) => row.length * 2 === width)).toBe(true);
      expect(rows.length * 2).toBe(height);
    }
  });
});
