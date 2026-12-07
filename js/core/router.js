/* ==========================================================================
   Hash router: declarative routes, params, scroll/focus restoration.
   ========================================================================== */
(function (Mawid) {
  "use strict";

  const routes = [];
  let handler = null;
  let lastPath = null;

  function normalise(path) {
    let value = String(path || "").replace(/^#/, "");
    if (!value) value = "/home";
    if (value.charAt(0) !== "/") value = "/" + value;
    return value;
  }

  function add(pattern, name) {
    const segments = normalise(pattern).split("/").filter(Boolean);
    routes.push({ segments: segments, name: name, raw: pattern });
  }

  function match(path) {
    const parts = normalise(path).split("/").filter(Boolean);
    for (let i = 0; i < routes.length; i++) {
      const route = routes[i];
      if (route.segments.length !== parts.length) continue;
      const params = {};
      let ok = true;
      for (let j = 0; j < route.segments.length; j++) {
        const expected = route.segments[j];
        if (expected.charAt(0) === ":") {
          params[expected.slice(1)] = decodeURIComponent(parts[j]);
        } else if (expected !== parts[j]) {
          ok = false;
          break;
        }
      }
      if (ok) return { name: route.name, params: params, path: normalise(path) };
    }
    return null;
  }

  function dispatch() {
    if (!handler) return;
    const path = normalise(window.location.hash);
    const matched = match(path) || match("/home");
    lastPath = path;
    handler(matched);
    if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: "auto" });
    const main = document.getElementById("main");
    if (main) {
      main.focus({ preventScroll: true });
    }
  }

  function start(callback) {
    handler = callback;
    window.addEventListener("hashchange", dispatch);
    if (!window.location.hash) {
      history.replaceState(null, "", "#/home");
    }
    dispatch();
  }

  function go(path) {
    const target = normalise(path);
    if (normalise(window.location.hash) === target) {
      dispatch();
      return;
    }
    window.location.hash = target;
  }

  function replace(path) {
    history.replaceState(null, "", "#" + normalise(path));
    dispatch();
  }

  function refresh() {
    dispatch();
  }

  Mawid.router = {
    add,
    start,
    go,
    replace,
    refresh,
    match,
    get current() {
      return lastPath;
    },
  };
})((window.Mawid = window.Mawid || {}));
