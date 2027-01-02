import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";
import { LanguageProvider } from "../../../features/i18n";
import { Projects } from "./Projects";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

const findArticle = (title: string): HTMLElement => {
  const article = [...container.querySelectorAll("article")].find((node) =>
    node.querySelector("h3")?.textContent?.includes(title)
  );
  if (!article) throw new Error(`No project card titled "${title}"`);
  return article;
};

const click = (element: Element) =>
  act(() => {
    element.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });

beforeEach(() => {
  localStorage.setItem("siteLang", "en");
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root.render(
      <LanguageProvider>
        <Projects />
      </LanguageProvider>
    );
  });
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  localStorage.clear();
});

describe("Projects", () => {
  it("renders an image-less project with the placeholder and no <img>", () => {
    const card = findArticle("Hemogram");

    expect(card.querySelector("img")).toBeNull();
    expect(card.querySelector('[data-testid="project-placeholder"]')).not.toBeNull();
  });

  it("renders a project with screenshots using its cover image", () => {
    const card = findArticle("Portfolio Website - Director of Photography");

    expect(card.querySelector("img")?.getAttribute("src")).toBe("/images/DF-Portfolio-1.webp");
    expect(card.querySelector('[data-testid="project-placeholder"]')).toBeNull();
  });

  it("links Marraccini's live demo to the production domain", () => {
    const card = findArticle("Portfolio Website - Director of Photography");
    const live = [...card.querySelectorAll("a")].find((a) =>
      a.getAttribute("aria-label")?.startsWith("Live Demo")
    );

    expect(live?.getAttribute("href")).toBe("https://joaquinmarraccini.com/");
  });

  it("keeps archive projects hidden until the toggle is used", () => {
    expect(container.textContent).not.toContain("Task Management App");

    const toggle = [...container.querySelectorAll("button")].find((b) =>
      b.textContent?.includes("Show archived projects")
    );
    if (!toggle) throw new Error("Archive toggle not found");
    const controlled = () =>
      document.getElementById(toggle.getAttribute("aria-controls") ?? "missing");
    expect(controlled()).not.toBeNull();
    expect(toggle.getAttribute("aria-expanded")).toBe("false");

    click(toggle);

    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(controlled()?.textContent).toContain("Task Management App");
    expect(findArticle("Task Management App")).toBeTruthy();
    expect(container.textContent).toContain("Hide archived projects");
  });

  it("opens a modal for an image-less project without a broken <img>", () => {
    const opener = findArticle("KipuBankV3").querySelector<HTMLButtonElement>("h3 button");
    if (!opener) throw new Error("Card button not found");
    opener.focus();
    click(opener);

    const dialog = document.body.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    const titleId = dialog?.getAttribute("aria-labelledby") ?? "missing";
    expect(document.getElementById(titleId)?.textContent).toContain("KipuBankV3");
    expect(dialog?.querySelector("img")).toBeNull();
    expect(dialog?.querySelector('[data-testid="project-placeholder"]')).not.toBeNull();
    // KipuBankV3 carries an extra (Etherscan) link next to the repo link.
    const hrefs = [...(dialog?.querySelectorAll("a") ?? [])].map((a) => a.getAttribute("href"));
    expect(hrefs).toContain("https://github.com/Maty910/KipuBankV3");
    expect(hrefs.some((href) => href?.startsWith("https://sepolia.etherscan.io/"))).toBe(true);

    expect(dialog?.contains(document.activeElement)).toBe(true);
    expect(container.hasAttribute("inert")).toBe(true);

    act(() => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });

    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
    expect(container.hasAttribute("inert")).toBe(false);
    expect(document.activeElement).toBe(opener);
  });
});
