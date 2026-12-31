/**
 * Rasterises the hero name into an offscreen 2-D canvas, at half resolution. The thread shader
 * samples it to light up the threads that cross the letters during the intro weave. The real
 * name stays DOM text (SEO, a11y, selection); this is only a lighting mask.
 */

export interface MaskLine {
  readonly text: string;
  /** Line box in viewport px (from getBoundingClientRect). */
  readonly left: number;
  readonly top: number;
  readonly height: number;
  readonly fontSize: number;
  readonly fontWeight: string;
  /** CSS percentage, e.g. 125. */
  readonly stretch: number;
  readonly letterSpacing: number;
}

const STRETCH_KEYWORDS: ReadonlyArray<readonly [number, CanvasFontStretch]> = [
  [50, "ultra-condensed"],
  [62.5, "extra-condensed"],
  [75, "condensed"],
  [87.5, "semi-condensed"],
  [100, "normal"],
  [112.5, "semi-expanded"],
  [125, "expanded"],
  [150, "extra-expanded"],
  [200, "ultra-expanded"],
];

/** Canvas only accepts stretch keywords, not percentages: snap to the nearest. */
export function stretchKeyword(percent: number): CanvasFontStretch {
  let best = STRETCH_KEYWORDS[0];
  for (const entry of STRETCH_KEYWORDS) {
    if (Math.abs(entry[0] - percent) < Math.abs(best[0] - percent)) best = entry;
  }
  return best[1];
}

export const MASK_SCALE = 0.5;

/** The mask must show what the DOM shows: apply the element's text-transform. */
export function transformedText(text: string, textTransform: string): string {
  switch (textTransform) {
    case "uppercase":
      return text.toLocaleUpperCase();
    case "lowercase":
      return text.toLocaleLowerCase();
    default:
      return text;
  }
}

export function readMaskLines(elements: readonly HTMLElement[]): MaskLine[] {
  return elements.map((el) => {
    const rect = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    const stretch = Number.parseFloat(style.fontStretch);
    return {
      text: transformedText(el.textContent ?? "", style.textTransform),
      left: rect.left,
      top: rect.top,
      height: rect.height,
      fontSize: Number.parseFloat(style.fontSize),
      fontWeight: style.fontWeight,
      stretch: Number.isFinite(stretch) ? stretch : 100,
      letterSpacing: Number.parseFloat(style.letterSpacing) || 0,
    };
  });
}

export function rasterizeMask(
  lines: readonly MaskLine[],
  viewportW: number,
  viewportH: number
): HTMLCanvasElement | null {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(viewportW * MASK_SCALE));
  canvas.height = Math.max(1, Math.round(viewportH * MASK_SCALE));
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = "#fff";
  ctx.textBaseline = "alphabetic";
  for (const line of lines) {
    const size = line.fontSize * MASK_SCALE;
    ctx.font = `${line.fontWeight} ${size}px "Anybody HILOS"`;
    ctx.fontStretch = stretchKeyword(line.stretch);
    ctx.letterSpacing = `${line.letterSpacing * MASK_SCALE}px`;
    const m = ctx.measureText("M");
    const ascent = m.fontBoundingBoxAscent;
    const descent = m.fontBoundingBoxDescent;
    // CSS centres the em box inside the line box; the baseline sits `ascent` below its top.
    const baseline =
      line.top * MASK_SCALE + (line.height * MASK_SCALE - (ascent + descent)) / 2 + ascent;
    ctx.fillText(line.text, line.left * MASK_SCALE, baseline);
  }
  return canvas;
}
