import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { KOPPAJS_ROUTE_CHANGE_EVENT, KoppajsRouter } from "../../src/index";

const routes = [
  { path: "/", componentTag: "presentation-home", title: "Home", description: "Home" },
  { path: "/next", componentTag: "presentation-next", title: "Next", description: "Next" },
  { path: "/last", componentTag: "presentation-last", title: "Last", description: "Last" },
];

let router: KoppajsRouter<(typeof routes)[number]>;
let outlet: HTMLElement;
const scrollTo = vi.fn<(options?: ScrollToOptions | number, y?: number) => void>();

beforeEach(() => {
  history.replaceState(null, "", "/");
  document.body.innerHTML = '<button id="outside">Outside</button><main></main>';
  outlet = document.querySelector("main")!;
  scrollTo.mockReset();
  vi.spyOn(window, "scrollTo").mockImplementation(scrollTo);
});

afterEach(() => {
  router?.destroy();
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

function setup(timeoutMs?: number) {
  const pending = new Map<
    string,
    { element: HTMLElement; signal: AbortSignal; ready: () => void; fail: (error: Error) => void }
  >();
  const onError = vi.fn();
  router = new KoppajsRouter({
    outlet,
    routes,
    presentation: {
      timeoutMs,
      onError,
      waitUntilReady(element, signal) {
        expect(element.isConnected).toBe(true);
        return new Promise<void>((ready, fail) => {
          pending.set(element.localName, { element, signal, ready, fail });
        });
      },
    },
  });
  router.init();
  return { pending, onError };
}

it("retains the connected page and its focus until the same prepared host is presented", async () => {
  const { pending } = setup();
  const home = pending.get("presentation-home")!;
  home.element.innerHTML = '<button id="old">Old</button>';
  home.ready();
  await vi.waitFor(() => expect(document.title).toBe("Home"));
  const old = document.querySelector<HTMLElement>("#old")!;
  old.focus();
  const after = vi.fn();
  router.onAfterNavigate(after);
  const event = vi.fn();
  window.addEventListener(KOPPAJS_ROUTE_CHANGE_EVENT, event, { once: true });

  router.navigate("/next#target");
  const next = pending.get("presentation-next")!;
  expect(location.pathname).toBe("/next");
  expect(router.getCurrentPath()).toBe("/");
  expect(document.title).toBe("Home");
  expect(outlet.firstElementChild).toBe(home.element);
  expect(document.activeElement).toBe(old);
  expect(outlet.getAttribute("aria-busy")).toBe("true");
  expect(next.element.hasAttribute("inert")).toBe(true);
  expect(next.element.getAttribute("aria-hidden")).toBe("true");
  expect(after).not.toHaveBeenCalled();
  expect(event).not.toHaveBeenCalled();
  next.element.innerHTML = '<h1 id="target">New</h1>';
  const target = next.element.firstElementChild!;
  const scrollIntoView = vi.fn();
  Object.defineProperty(target, "scrollIntoView", { value: scrollIntoView });
  next.ready();
  await vi.waitFor(() => expect(scrollIntoView).toHaveBeenCalledOnce());
  expect(outlet.children).toHaveLength(1);
  expect(outlet.firstElementChild).toBe(next.element);
  expect(home.element.isConnected).toBe(false);
  expect(outlet.hasAttribute("aria-busy")).toBe(false);
  expect(next.element.hasAttribute("inert")).toBe(false);
  expect(next.element.hasAttribute("aria-hidden")).toBe(false);
  expect(document.title).toBe("Next");
  expect(after).toHaveBeenCalledOnce();
  expect(event).toHaveBeenCalledOnce();
  expect(document.activeElement).toBe(next.element);
});

it("cancels superseded routes and makes a late readiness result inert", async () => {
  const { pending, onError } = setup();
  const home = pending.get("presentation-home")!;
  home.ready();
  await vi.waitFor(() => expect(outlet.children).toHaveLength(1));
  await vi.waitFor(() => expect(outlet.hasAttribute("aria-busy")).toBe(false));
  const after = vi.fn();
  router.onAfterNavigate(after);
  router.navigate("/next", { scroll: false });
  const next = pending.get("presentation-next")!;
  router.navigate("/last", { scroll: false });
  const last = pending.get("presentation-last")!;
  expect(outlet.firstElementChild).toBe(home.element);
  expect(next.signal.aborted).toBe(true);
  expect(next.element.isConnected).toBe(false);
  document.querySelector<HTMLElement>("#outside")!.focus();
  last.ready();
  await vi.waitFor(() => expect(router.getCurrentPath()).toBe("/last"));
  next.ready();
  await Promise.resolve();
  expect(outlet.firstElementChild).toBe(last.element);
  expect(after).toHaveBeenCalledOnce();
  expect(onError).not.toHaveBeenCalled();
  expect(document.activeElement?.id).toBe("outside");
});

it("cleans up failure and timeout, leaves the visible route intact, and permits same-URL retry", async () => {
  const { pending, onError } = setup(100);
  const home = pending.get("presentation-home")!;
  home.ready();
  await vi.waitFor(() => expect(outlet.hasAttribute("aria-busy")).toBe(false));
  const failure = new Error("Dependency failed");
  router.navigate("/next", { scroll: false });
  const next = pending.get("presentation-next")!;
  next.fail(failure);
  await vi.waitFor(() =>
    expect(onError).toHaveBeenCalledWith(failure, expect.objectContaining({ reason: "navigate" })),
  );
  expect(next.signal.aborted).toBe(true);
  expect(outlet.firstElementChild).toBe(home.element);
  expect(outlet.hasAttribute("aria-busy")).toBe(false);
  const entries = history.length;
  router.navigate("/next", { scroll: false });
  const retry = pending.get("presentation-next")!;
  expect(history.length).toBe(entries);
  await vi.waitFor(() => expect(onError).toHaveBeenCalledTimes(2));
  expect(onError.mock.calls[1][0]).toMatchObject({ name: "TimeoutError" });
  expect(retry.signal.aborted).toBe(true);
  expect(outlet.firstElementChild).toBe(home.element);
  expect(outlet.hasAttribute("aria-busy")).toBe(false);
  router.navigate("/next", { scroll: false });
  const final = pending.get("presentation-next")!;
  final.ready();
  await vi.waitFor(() => expect(outlet.firstElementChild).toBe(final.element));
});

it("aborts a pending host on destroy and preserves the outlet's original busy attribute", async () => {
  outlet.setAttribute("aria-busy", "false");
  const { pending, onError } = setup();
  const home = pending.get("presentation-home")!;
  router.destroy();
  expect(home.signal.aborted).toBe(true);
  expect(home.element.isConnected).toBe(false);
  expect(outlet.getAttribute("aria-busy")).toBe("false");
  home.fail(new Error("Late failure"));
  await Promise.resolve();
  expect(onError).not.toHaveBeenCalled();
});

it("restores Back and Forward scroll only after presenting their prepared hosts", async () => {
  const { pending } = setup();
  const home = pending.get("presentation-home")!;
  home.ready();
  await vi.waitFor(() => expect(outlet.hasAttribute("aria-busy")).toBe(false));
  const oldScrollY = Object.getOwnPropertyDescriptor(window, "scrollY")!;
  let scrollY = 280;
  scrollTo.mockImplementation((options) => {
    if (typeof options === "object" && options.top !== undefined) scrollY = options.top;
  });
  Object.defineProperty(window, "scrollY", { configurable: true, get: () => scrollY });
  try {
    router.navigate("/next", { scroll: false });
    const next = pending.get("presentation-next")!;
    next.ready();
    await vi.waitFor(() => expect(outlet.firstElementChild).toBe(next.element));
    scrollY = 420;
    const after = vi.fn();
    router.onAfterNavigate(after);

    history.back();
    await vi.waitFor(() => expect(pending.get("presentation-home")).not.toBe(home));
    const back = pending.get("presentation-home")!;
    expect(outlet.firstElementChild).toBe(next.element);
    expect(after).not.toHaveBeenCalled();
    expect(scrollTo).not.toHaveBeenCalled();
    back.ready();
    await vi.waitFor(() =>
      expect(scrollTo).toHaveBeenCalledWith({ left: 0, top: 280, behavior: "instant" }),
    );
    expect(outlet.firstElementChild).toBe(back.element);
    expect(after).toHaveBeenLastCalledWith(expect.objectContaining({ reason: "popstate" }));

    scrollTo.mockClear();
    scrollY = 280;
    history.forward();
    await vi.waitFor(() => expect(pending.get("presentation-next")).not.toBe(next));
    expect(outlet.firstElementChild).toBe(back.element);
    expect(scrollTo).not.toHaveBeenCalled();
    const forward = pending.get("presentation-next")!;
    forward.ready();
    await vi.waitFor(() =>
      expect(scrollTo).toHaveBeenCalledWith({ left: 0, top: 420, behavior: "instant" }),
    );
    expect(outlet.firstElementChild).toBe(forward.element);
  } finally {
    Object.defineProperty(window, "scrollY", oldScrollY);
  }
});
