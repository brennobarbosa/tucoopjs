/** Builds a minimal spec from `{mask: value}`. */
export function makeSpec(n, values, extra = {}) {
  return {
    schema_version: "0.2.0",
    game: {
      n_players: n,
      characteristic_function: Object.entries(values).map(([m, value]) => ({ coalition_mask: Number(m), value })),
    },
    series: [
      {
        id: "s",
        frames: [0, 1, 2].map((t) => ({ t, allocation: Array.from({ length: n }, () => (values[2 ** n - 1] ?? 0) / n) })),
      },
    ],
    ...extra,
  };
}

/** Canvas 2D context stub that records the calls it receives. */
export function fakeContext(width = 400, height = 300) {
  const calls = [];
  const target = { canvas: { width, height }, calls };
  return new Proxy(target, {
    get(t, key) {
      if (key in t) return t[key];
      if (key === "measureText") return () => ({ width: 10 });
      return (...args) => void calls.push([key, ...args]);
    },
    set(t, key, value) {
      t[key] = value;
      return true;
    },
  });
}

/** Installs the few DOM globals CanvasVizPlayer needs, with a manual animation clock. */
export function fakeDom() {
  const listeners = {};
  let pending = null;
  let resize = null;
  const rect = { left: 0, top: 0, width: 400, height: 300 };
  globalThis.window = { devicePixelRatio: 1, addEventListener() {}, removeEventListener() {} };
  globalThis.ResizeObserver = class {
    constructor(cb) {
      resize = cb;
    }
    observe() {}
    disconnect() {}
  };
  globalThis.requestAnimationFrame = (cb) => ((pending = cb), 1);
  globalThis.cancelAnimationFrame = () => (pending = null);
  const ctx = fakeContext();
  const canvas = Object.assign(ctx.canvas, {
    getContext: () => ctx,
    getBoundingClientRect: () => rect,
    addEventListener: (type, fn) => (listeners[type] = fn),
    removeEventListener: (type) => delete listeners[type],
  });
  return {
    canvas,
    ctx,
    rect,
    resize: () => resize(),
    fire: (type, x = 0, y = 0) => listeners[type]({ clientX: x, clientY: y }),
    step: (ms) => {
      const cb = pending;
      pending = null;
      cb?.(ms);
    },
  };
}
