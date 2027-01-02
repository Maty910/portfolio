import { describe, expect, it } from "vite-plus/test";
import { readMaskLines, transformedText } from "./textMask";

describe("textMask", () => {
  it("applies text-transform so the weave spells what the DOM shows", () => {
    expect(transformedText("Matías", "uppercase")).toBe("MATÍAS");
    expect(transformedText("CHACÓN", "lowercase")).toBe("chacón");
    expect(transformedText("Matías", "none")).toBe("Matías");
  });

  it("reads the transformed text of a styled element", () => {
    const el = document.createElement("span");
    el.style.textTransform = "uppercase";
    el.textContent = "Chacón";
    document.body.append(el);
    expect(readMaskLines([el])[0].text).toBe("CHACÓN");
    el.remove();
  });
});
