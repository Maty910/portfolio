import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vite-plus/test";
import { LanguageProvider } from "./LanguageContext";
import { useLanguage } from "./useLanguage";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | undefined;
let root: Root | undefined;

function Toggle() {
  const { toggleLanguage } = useLanguage();
  return <button onClick={toggleLanguage}>toggle</button>;
}

const render = (lang: "es" | "en") => {
  localStorage.setItem("siteLang", lang);
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root?.render(
      <LanguageProvider>
        <Toggle />
      </LanguageProvider>
    );
  });
  return container;
};

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  localStorage.clear();
});

describe("LanguageProvider document metadata", () => {
  it("sets the Spanish title and lang", () => {
    render("es");
    expect(document.title).toBe("Matías Chacón | Desarrollador Full Stack");
    expect(document.documentElement.lang).toBe("es");
  });

  it("sets the English title and lang", () => {
    render("en");
    expect(document.title).toBe("Matías Chacón | Full Stack Developer");
    expect(document.documentElement.lang).toBe("en");
  });

  it("updates the title when the language is toggled", () => {
    const view = render("es");
    act(() => {
      view.querySelector("button")?.click();
    });
    expect(document.title).toBe("Matías Chacón | Full Stack Developer");
    expect(document.documentElement.lang).toBe("en");
  });
});
