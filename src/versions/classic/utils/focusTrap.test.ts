import { afterEach, describe, expect, it } from "vite-plus/test";
import { getTabbable, isolateLayer, trapTab } from "./focusTrap";

afterEach(() => {
  document.body.innerHTML = "";
});

const byId = (id: string) => document.getElementById(id) as HTMLElement;

const tab = (shiftKey = false) => {
  const event = new KeyboardEvent("keydown", { key: "Tab", shiftKey, cancelable: true });
  trapTab(byId("box"), event);
  return event;
};

const mount = () => {
  document.body.innerHTML = `
    <div id="outside"><button>out</button></div>
    <div id="already" inert></div>
    <div id="wrap">
      <div id="sibling"></div>
      <div id="box">
        <button id="a">a</button>
        <button disabled>no</button>
        <span tabindex="-1">no</span>
        <div hidden><button>no</button></div>
        <a id="b" href="#x">b</a>
      </div>
    </div>`;
};

describe("getTabbable", () => {
  it("lists only what Tab can reach", () => {
    mount();

    expect(getTabbable(byId("box")).map((el) => el.id)).toEqual(["a", "b"]);
  });
});

describe("trapTab", () => {
  it("wraps from the last element to the first and back", () => {
    mount();
    byId("b").focus();
    expect(tab().defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(byId("a"));

    expect(tab(true).defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(byId("b"));
  });

  it("leaves Tab alone between two inner elements", () => {
    mount();
    byId("a").focus();

    expect(tab().defaultPrevented).toBe(false);
  });

  it("pulls focus in when it is outside the container", () => {
    mount();

    tab();

    expect(document.activeElement).toBe(byId("a"));
  });
});

describe("isolateLayer", () => {
  it("inerts everything outside the layer and restores only what it changed", () => {
    mount();

    const restore = isolateLayer(byId("box"));

    expect(byId("outside").hasAttribute("inert")).toBe(true);
    expect(byId("sibling").hasAttribute("inert")).toBe(true);
    expect(byId("wrap").hasAttribute("inert")).toBe(false);

    restore();

    expect(byId("outside").hasAttribute("inert")).toBe(false);
    expect(byId("sibling").hasAttribute("inert")).toBe(false);
    expect(byId("already").hasAttribute("inert")).toBe(true);
  });
});
