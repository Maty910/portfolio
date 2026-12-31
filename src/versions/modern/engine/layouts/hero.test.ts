import { describe, expect, it } from "vite-plus/test";
import { heroLayout, maxFoldFreeAmplitude } from "./hero";

const VIEWPORTS = [
  { w: 1440, h: 900 },
  { w: 1192, h: 1218 },
  { w: 1920, h: 1080 },
  { w: 768, h: 1024 },
  { w: 430, h: 932 },
  { w: 390, h: 844 },
  { w: 360, h: 740 },
];

describe("hero ribbon never folds", () => {
  it("keeps the local radius of curvature above the ribbon half-width at every viewport", () => {
    for (const vp of VIEWPORTS) {
      for (const t of [0, 0.5, 1]) {
        const lane = heroLayout(t, vp).lanes[0];
        const k = lane.knots;
        for (let i = 1; i < k.length - 1; i += 1) {
          const dx = k[i + 1].x - k[i].x;
          const bend = Math.abs(k[i - 1].y - 2 * k[i].y + k[i + 1].y);
          const radius = bend < 1e-6 ? Infinity : (dx * dx) / bend;
          expect(radius, `@${vp.w}x${vp.h} t=${t} knot ${i}`).toBeGreaterThan(k[i].hw);
        }
      }
    }
  });

  it("keeps the full sway on wide screens and flattens it on phones", () => {
    const wide = maxFoldFreeAmplitude(1440, 1.1, 540);
    const phone = maxFoldFreeAmplitude(390, 0.7, 506);
    expect(wide).toBeGreaterThan(900 * 0.035);
    expect(phone).toBeLessThan(844 * 0.035);
  });

  it("is calmer (dimmer) on portrait screens so the name stays dominant", () => {
    expect(heroLayout(0, { w: 390, h: 844 }).fx.intensity).toBeLessThan(
      heroLayout(0, { w: 1440, h: 900 }).fx.intensity
    );
  });
});
