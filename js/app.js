/* ==========================================================================
   Boot: language, state, chrome, routes.
   ========================================================================== */
(function (Mawid) {
  "use strict";

  const util = Mawid.util;
  let currentView = null;
  let currentName = null;

  const ROUTES = [
    ["/home", "home"],
    ["/book", "booking"],
    ["/book/:step", "booking"],
    ["/appointments", "appointments"],
    ["/appointments/:id", "appointmentDetail"],
    ["/arrival/:id", "arrival"],
    ["/branches", "branches"],
    ["/help", "help"],
    ["/simple", "simple"],
    ["/simple/:step", "simple"],
    ["/ivr", "ivr"],
    ["/sms", "sms"],
    ["/kiosk", "kiosk"],
    ["/admin", "admin"],
  ];

  function layoutFor(name) {
    switch (name) {
      case "booking":
        return { header: "brand", tabs: false, footer: false, activeTab: "home", wide: true };
      case "simple":
        return { header: "brand", tabs: false, footer: false, activeTab: null, wide: false };
      case "ivr":
      case "sms":
        return { header: "none", tabs: false, footer: false, activeTab: null };
      case "kiosk":
        return { header: "none", tabs: false, footer: false, activeTab: null };
      case "admin":
        return { header: "none", tabs: false, footer: false, activeTab: null, wide: true };
      case "appointmentDetail":
      case "arrival":
        return { header: "brand", tabs: false, footer: false, activeTab: "appointments", wide: false };
      default:
        return { header: "brand", tabs: true, footer: true, activeTab: name === "home" ? "home" : name };
    }
  }

  function demoModeFor(name) {
    if (name === "simple") return "simple";
    if (name === "ivr") return "ivr";
    if (name === "sms") return "sms";
    if (name === "kiosk") return "kiosk";
    if (name === "admin") return "admin";
    return "customer";
  }

  function render(match) {
    const name = match.name;
    const view = Mawid.views[name];

    if (!view) {
      Mawid.router.replace("/home");
      return;
    }

    if (currentView && typeof currentView.destroy === "function") {
      currentView.destroy();
    }

    currentView = view;
    currentName = name;

    document.body.dataset.view = name;
    document.body.classList.toggle("kiosk-mode", name === "kiosk");

    Mawid.shell.setDemoMode(demoModeFor(name));
    Mawid.shell.setLayout(layoutFor(name));

    const main = Mawid.shell.main;
    util.clear(main);
    main.className = "app-main view-enter" + (layoutFor(name).wide ? " app-main--wide" : "");
    view.render(main, match.params || {});
    Mawid.shell.refresh();

    if (typeof view.afterRender === "function") {
      view.afterRender(main, match.params || {});
    }
  }

  function boot() {
    Mawid.i18n.init();
    Mawid.store.load();
    Mawid.shell.mount();

    ROUTES.forEach(function (route) {
      Mawid.router.add(route[0], route[1]);
    });

    Mawid.router.start(render);

    document.addEventListener("mawid:lang", function () {
      Mawid.router.refresh();
    });

    /* Guard: keep booking drafts from leaking between unrelated sessions. */
    window.addEventListener("pagehide", function () {
      Mawid.util.stopSpeaking();
    });

    void currentName;
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})((window.Mawid = window.Mawid || {}));
