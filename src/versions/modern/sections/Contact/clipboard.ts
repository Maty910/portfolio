export type CopyResult = "copied" | "selected" | "failed";

export interface CopyEnv {
  readonly clipboard?: { writeText(text: string): Promise<void> };
  /** `document.execCommand("copy")`-style fallback; returns whether it worked. */
  readonly legacyCopy?: (text: string) => boolean;
  /** Last resort: select the visible text so the user can press Ctrl/Cmd+C. */
  readonly select?: () => boolean;
}

/**
 * Copies `text`, degrading in three steps: async clipboard → legacy copy → select-for-manual-copy.
 * Never throws: the click handler gets an honest result to announce.
 */
export async function copyText(text: string, env: CopyEnv): Promise<CopyResult> {
  if (env.clipboard) {
    try {
      await env.clipboard.writeText(text);
      return "copied";
    } catch {
      // Permission denied or insecure origin: try the next path.
    }
  }
  try {
    if (env.legacyCopy?.(text)) return "copied";
  } catch {
    // Fall through.
  }
  try {
    if (env.select?.()) return "selected";
  } catch {
    // Fall through.
  }
  return "failed";
}

/** Legacy copy through an off-screen textarea; restores focus and selection. */
export function legacyCopy(text: string): boolean {
  const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.setAttribute("aria-hidden", "true");
  area.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px";
  document.body.append(area);
  area.select();
  area.setSelectionRange(0, text.length);
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } finally {
    area.remove();
    active?.focus({ preventScroll: true });
  }
  return ok;
}

/** Selects the contents of `node` (the visible email) for a manual copy. */
export function selectNodeText(node: Node): boolean {
  const selection = window.getSelection();
  if (!selection) return false;
  const range = document.createRange();
  range.selectNodeContents(node);
  selection.removeAllRanges();
  selection.addRange(range);
  return true;
}

/** The real browser environment for `copyText`. */
export function browserCopyEnv(selectTarget: () => Node | null): CopyEnv {
  return {
    clipboard: typeof navigator !== "undefined" ? navigator.clipboard : undefined,
    legacyCopy,
    select: () => {
      const node = selectTarget();
      return node ? selectNodeText(node) : false;
    },
  };
}
