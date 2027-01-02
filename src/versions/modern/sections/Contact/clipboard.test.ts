import { describe, expect, it, vi } from "vite-plus/test";
import { copyText, type CopyEnv } from "./clipboard";

describe("copyText", () => {
  it("uses the async clipboard when available", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    const env: CopyEnv = { clipboard: { writeText } };
    await expect(copyText("a@b.c", env)).resolves.toBe("copied");
    expect(writeText).toHaveBeenCalledWith("a@b.c");
  });

  it("falls back to the legacy copy when the async clipboard rejects (permissions, insecure origin)", async () => {
    const legacyCopy = vi.fn().mockReturnValue(true);
    const env: CopyEnv = {
      clipboard: { writeText: vi.fn().mockRejectedValue(new Error("denied")) },
      legacyCopy,
    };
    await expect(copyText("a@b.c", env)).resolves.toBe("copied");
    expect(legacyCopy).toHaveBeenCalledWith("a@b.c");
  });

  it("falls back to the legacy copy when navigator.clipboard does not exist", async () => {
    const legacyCopy = vi.fn().mockReturnValue(true);
    await expect(copyText("x", { legacyCopy })).resolves.toBe("copied");
  });

  it("selects the visible text so the user can press Ctrl/Cmd+C when nothing can copy", async () => {
    const select = vi.fn().mockReturnValue(true);
    const env: CopyEnv = { legacyCopy: () => false, select };
    await expect(copyText("x", env)).resolves.toBe("selected");
    expect(select).toHaveBeenCalledOnce();
  });

  it("reports failure honestly when every path is unavailable", async () => {
    await expect(copyText("x", {})).resolves.toBe("failed");
  });

  it("a throwing legacy path does not crash the click handler", async () => {
    const env: CopyEnv = {
      legacyCopy: () => {
        throw new Error("boom");
      },
    };
    await expect(copyText("x", env)).resolves.toBe("failed");
  });
});
