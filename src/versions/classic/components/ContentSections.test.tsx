import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vite-plus/test";
import { LanguageProvider } from "../../../features/i18n";
import { Contact } from "./Contact";
import { Education } from "./Education";
import { Experience } from "./Experience";
import { Skills } from "./Skills";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | undefined;
let root: Root | undefined;

const render = (lang: "es" | "en", element: ReactElement): HTMLElement => {
  localStorage.setItem("siteLang", lang);
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root?.render(<LanguageProvider>{element}</LanguageProvider>);
  });
  return container;
};

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  localStorage.clear();
});

describe("Experience", () => {
  it("shows the freelance entry and the ForIT promotion in English", () => {
    const view = render("en", <Experience />);
    const text = view.textContent ?? "";

    expect(text).toContain("Freelance Web Developer");
    expect(text).toContain("Promoted internally to Full Stack Developer — Quality");
    expect(text).toContain("Freelance");
    expect(text).toContain("Present");
  });

  it("localizes positions in Spanish and links companies only when a URL exists", () => {
    const view = render("es", <Experience />);

    expect(view.textContent).toContain("Desarrollador Web Freelance");
    expect(view.textContent).toContain("Presente");
    const companyLinks = [...view.querySelectorAll("a")].map((a) => a.textContent);
    expect(companyLinks.some((text) => text?.includes("Mentelem"))).toBe(true);
    expect(companyLinks.some((text) => text?.trim() === "Freelance")).toBe(false);
  });
});

describe("Skills", () => {
  it("renders the AI Agents category with its skills", () => {
    const view = render("en", <Skills />);
    const text = view.textContent ?? "";

    expect(text).toContain("AI Agents");
    for (const skill of ["Claude", "OpenCode", "MCP", "Copilot"]) {
      expect(text).toContain(skill);
    }
    expect(text).toContain("Problem Solving");
  });

  it("localizes category titles", () => {
    expect(render("es", <Skills />).textContent).toContain("Agentes de IA");
  });
});

describe("Education", () => {
  it("renders every entry from content with its localized title", () => {
    const view = render("es", <Education />);

    expect(view.textContent).toContain("Licenciatura en Psicología");
    expect(view.querySelectorAll("article").length).toBeGreaterThanOrEqual(8);
  });

  it("shows a year-only range for the degree", () => {
    expect(render("en", <Education />).textContent).toContain("2021 - Present");
  });
});

describe("Contact", () => {
  it("builds the mail and social links from the profile", () => {
    const hrefs = [...render("en", <Contact />).querySelectorAll("a")].map((a) =>
      a.getAttribute("href")
    );

    expect(hrefs).toContain("mailto:contact@mchacon.dev");
    expect(hrefs).toContain("https://github.com/Maty910");
    expect(hrefs).toContain("https://www.linkedin.com/in/matias-chacon-t934/");
  });
});
