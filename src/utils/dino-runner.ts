/**
 * Altbilgi şeridindeki dinozor oyununun kuralları (components/layout/dino-runner.tsx çizer).
 * Saf fonksiyonlardır; ölçüler CSS pikseli, süreler saniyedir.
 */
export const DINO = { left: 24, width: 80 } as const;
/** Çarpışma yalnızca gövde ve ayaklarla olur; kuyruk ve burun sayılmaz. */
const HIT = { left: DINO.left + 28, right: DINO.left + 58, forgiveness: 3 } as const;

/** Zıplama yüksekliği şeridin boyuna sığar: dinozorun başı üst kenardan taşmaz. */
export const JUMP_HEIGHT = 36;
const JUMP_TIME = 0.6;
const GRAVITY = (8 * JUMP_HEIGHT) / JUMP_TIME ** 2;
const JUMP_VELOCITY = (GRAVITY * JUMP_TIME) / 2;

const START_SPEED = 280;
const ACCELERATION = 6;
const MAX_FRAME = 0.05;

export const OBSTACLES = {
  small: { width: 16, height: 20 },
  tall: { width: 18, height: 24 },
  twin: { width: 34, height: 20 },
} as const;
export type ObstacleKind = keyof typeof OBSTACLES;
const KINDS = Object.keys(OBSTACLES) as ObstacleKind[];

export type Obstacle = { id: number; kind: ObstacleKind; x: number };
export type RunnerGame = {
  status: "idle" | "playing" | "paused" | "over";
  /** Yerden yükseklik. */
  y: number;
  velocity: number;
  speed: number;
  distance: number;
  /** Sıradaki engelin çıkacağı mesafe. */
  nextAt: number;
  spawned: number;
  obstacles: Obstacle[];
};

export const IDLE_GAME: RunnerGame = { status: "idle", y: 0, velocity: 0, speed: START_SPEED, distance: 0, nextAt: 120, spawned: 0, obstacles: [] };

export const startGame = (): RunnerGame => ({ ...IDLE_GAME, status: "playing" });

export const scoreOf = (game: RunnerGame) => Math.floor(game.distance / 28);

export function jump(game: RunnerGame): RunnerGame {
  return game.status === "playing" && game.y === 0 ? { ...game, velocity: JUMP_VELOCITY } : game;
}

/** Dar ekranda engel daha geç görünür; bu yüzden en yüksek hız şerit genişliğine bağlıdır. */
export const maxSpeed = (width: number) => Math.min(560, Math.max(320, width));

function hits(obstacle: Obstacle, y: number) {
  const { width, height } = OBSTACLES[obstacle.kind];
  return obstacle.x < HIT.right && obstacle.x + width > HIT.left && y < height - HIT.forgiveness;
}

export function step(game: RunnerGame, elapsed: number, width: number, random: () => number = Math.random): RunnerGame {
  if (game.status !== "playing") return game;
  const dt = Math.min(elapsed, MAX_FRAME);
  const speed = Math.min(maxSpeed(width), game.speed + ACCELERATION * dt);
  const moved = speed * dt;
  const distance = game.distance + moved;

  const airborne = game.y > 0 || game.velocity > 0;
  const y = airborne ? Math.max(0, game.y + game.velocity * dt - (GRAVITY * dt * dt) / 2) : 0;
  const velocity = y > 0 ? game.velocity - GRAVITY * dt : 0;

  const obstacles = game.obstacles
    .map((o) => ({ ...o, x: o.x - moved }))
    .filter((o) => o.x + OBSTACLES[o.kind].width > 0);
  let { nextAt, spawned } = game;
  if (distance >= nextAt) {
    obstacles.push({ id: spawned++, kind: KINDS[Math.floor(random() * KINDS.length)], x: width });
    // Aralık zamanla ölçülür: her hızda inip yeniden zıplamaya yer kalır.
    nextAt = distance + speed * (1 + random() * 0.9);
  }

  return { status: obstacles.some((o) => hits(o, y)) ? "over" : "playing", y, velocity, speed, distance, nextAt, spawned, obstacles };
}
