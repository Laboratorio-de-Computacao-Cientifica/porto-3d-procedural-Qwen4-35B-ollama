import { describe, it, expect } from "vitest";
import { SeededRandom } from "../../src/procedural/SeededRandom";

describe("SeededRandom", () => {
  it("gera sequência determinística para a mesma seed", () => {
    const a = new SeededRandom(2026);
    const b = new SeededRandom(2026);
    const seqA = Array.from({ length: 50 }, () => a.next());
    const seqB = Array.from({ length: 50 }, () => b.next());
    expect(seqA).toEqual(seqB);
  });

  it("gera sequência diferente para seeds diferentes", () => {
    const a = new SeededRandom(1);
    const b = new SeededRandom(2);
    expect(a.next()).not.toBe(b.next());
  });

  it("next() permanece em [0, 1)", () => {
    const rng = new SeededRandom(42);
    for (let i = 0; i < 1000; i++) {
      const v = rng.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it("range() respeita limites", () => {
    const rng = new SeededRandom(7);
    for (let i = 0; i < 200; i++) {
      const v = rng.range(-5, 10);
      expect(v).toBeGreaterThanOrEqual(-5);
      expect(v).toBeLessThan(10);
    }
  });

  it("int() cobre intervalo fechado e sem extrapolação", () => {
    const rng = new SeededRandom(99);
    const seen = new Set<number>();
    for (let i = 0; i < 500; i++) {
      const v = rng.int(1, 4);
      expect(v).toBeGreaterThanOrEqual(1);
      expect(v).toBeLessThanOrEqual(4);
      seen.add(v);
    }
    expect(seen.size).toBe(4);
  });

  it("pick() e shuffle() preservam elementos", () => {
    const rng = new SeededRandom(5);
    const items = [1, 2, 3, 4, 5];
    expect(items).toContain(rng.pick(items));
    const shuffled = rng.shuffle([...items]);
    expect(shuffled.sort()).toEqual(items);
  });
});