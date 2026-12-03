// 演出設定（純データ）。レアリティが上がるほど長く・派手に。SSRとシークレットは明確に差をつける。
import type { Rarity } from "./gacha/engine";
export interface Fx { introMs: number; particles: number; emojis: string[]; banner: string | null; flash: boolean; rainbow: boolean; orb: string }
export const FX: Record<Rarity, Fx> = {
  N:      { introMs: 350,  particles: 0,  emojis: [],                          banner: null,         flash: false, rainbow: false, orb: "#E9E1EE" },
  R:      { introMs: 500,  particles: 10, emojis: ["✨"],                       banner: null,         flash: false, rainbow: false, orb: "#9AD6F0" },
  SR:     { introMs: 800,  particles: 22, emojis: ["✨", "💜"],                 banner: "SR!",        flash: false, rainbow: false, orb: "#C9A7F5" },
  SSR:    { introMs: 1300, particles: 38, emojis: ["⭐", "✨", "🌟"],           banner: "SSR!!",      flash: true,  rainbow: false, orb: "#FFC94D" },
  SECRET: { introMs: 1800, particles: 56, emojis: ["💖", "🎀", "💎", "✨"],     banner: "SECRET!!!",  flash: true,  rainbow: true,  orb: "#FF7AB6" },
};
/** i番目の粒子の飛び先(px)と遅延(s)。乱数を使わず決定的 */
export function particle(i: number, n: number) {
  const a = (i * 137.508 * Math.PI) / 180, d = 70 + ((i * 53) % 110);
  return { dx: Math.round(Math.cos(a) * d), dy: Math.round(Math.sin(a) * d), delay: +((i % 7) * 0.05).toFixed(2), n };
}
