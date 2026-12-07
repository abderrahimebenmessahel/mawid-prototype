/* ==========================================================================
   App chrome: header, bottom tabs, footer, demo bar, toasts, dialogs.
   ========================================================================== */
(function (Mawid) {
  "use strict";

  const util = Mawid.util;
  const h = util.h;
  const t = function () {
    return Mawid.i18n.t.apply(null, arguments);
  };
  const icons = Mawid.icons;

  let root = null;
  let header = null;
  let main = null;
  let footer = null;
  let tabbar = null;
  let toastStack = null;
  let demoBar = null;
  let currentLayout = { header: "brand", tabs: true, footer: true, activeTab: "home", wide: false };
  const demoState = { mode: "customer" };

  /* --- Header --------------------------------------------------------------- */
  function brandMark() {
    return (
      '<span class="brand__mark" aria-hidden="true">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round">' +
      '<rect x="3" y="5.5" width="18" height="13" rx="3.2"/>' +
      '<path d="M9.5 5.5v13" stroke-dasharray="1.6 2.2"/>' +
      '<circle cx="15.4" cy="12" r="1.5" fill="currentColor" stroke="none"/>' +
      "</svg></span>"
    );
  }

  function renderHeader() {
    util.clear(header);
    const inner = h("div", { class: "app-header__inner" });
    inner.appendChild(
      h("a", { class: "brand", href: "#/home", "aria-label": t("brand.name") + " — " + t("nav.home") }, [
        h("span", { class: "brand__mark", html: brandMark() }),
        h("span", { class: "brand__text" }, [
          h("span", { class: "brand__name" }, t("brand.name")),
          h("span", { class: "brand__tag" }, t("brand.tagline")),
        ]),
      ])
    );
    inner.appendChild(h("span", { class: "grow" }));

    const lang = h("div", { class: "lang-switch", role: "group", "aria-label": t("common.language") });
    [
      { code: "ar", label: "AR" },
      { code: "fr", label: "FR" },
    ].forEach(function (item) {
      lang.appendChild(
        h(
          "button",
          {
            type: "button",
            "aria-pressed": String(Mawid.i18n.lang === item.code),
            "aria-label": item.code === "ar" ? "العربية" : "Français",
            onclick: function () {
              if (Mawid.i18n.lang !== item.code) Mawid.i18n.setLang(item.code);
            },
          },
          item.label
        )
      );
    });
    inner.appendChild(lang);

    const theme = Mawid.store.get().theme || "system";
    const themeIcon = theme === "dark" ? "moon" : theme === "light" ? "sun" : "monitor";
    inner.appendChild(
      h("button", {
        class: "icon-btn",
        type: "button",
        "aria-label": t("common.theme") + " — " + t("common.theme" + theme.charAt(0).toUpperCase() + theme.slice(1)),
        html: icons.svg(themeIcon, { size: 20 }),
        onclick: cycleTheme,
      })
    );

    header.appendChild(inner);
  }

  function cycleTheme() {
    const order = ["system", "light", "dark"];
    const current = Mawid.store.get().theme || "system";
    const next = order[(order.indexOf(current) + 1) % order.length];
    applyTheme(next);
    renderHeader();
    toast(t("common.theme") + " — " + t("common.theme" + next.charAt(0).toUpperCase() + next.slice(1)), { tone: "ok", icon: "check" });
  }

  function applyTheme(theme) {
    if (theme === "system") document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", theme);
    Mawid.store.set({ theme: theme });
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      const dark =
        theme === "dark" ||
        (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
      meta.setAttribute("content", dark ? "#081310" : "#f5f3ec");
    }
  }

  function applySimple(simple) {
    document.documentElement.classList.toggle("simple", !!simple);
    Mawid.store.set({ simple: !!simple });
  }

  /* --- Tabs ----------------------------------------------------------------- */
  const TABS = [
    { id: "home", icon: "home", href: "#/home" },
    { id: "appointments", icon: "calendar", href: "#/appointments" },
    { id: "branches", icon: "pin", href: "#/branches" },
    { id: "help", icon: "help", href: "#/help" },
  ];

  function renderTabbar() {
    util.clear(tabbar);
    const inner = h("div", { class: "tabbar__inner", role: "tablist", "aria-label": t("nav.label") });
    const upcomingCount = Mawid.store.upcoming().length;
    TABS.forEach(function (tab) {
      const current = currentLayout.activeTab === tab.id;
      const link = h(
        "a",
        {
          class: "tab",
          href: tab.href,
          role: "tab",
          "aria-current": current ? "page" : null,
          "aria-label": t("nav." + tab.id),
        },
        [
          h("span", { html: icons.svg(tab.icon, { size: 24 }) }),
          h("span", {}, t("nav." + tab.id)),
        ]
      );
      if (tab.id === "appointments" && upcomingCount > 0) {
        link.appendChild(h("span", { class: "tab__badge", "aria-hidden": "true" }, String(upcomingCount)));
      }
      inner.appendChild(link);
    });
    tabbar.appendChild(inner);
  }

  /* --- Footer --------------------------------------------------------------- */
  function renderFooter() {
    util.clear(footer);
    footer.appendChild(h("span", { class: "demo-flag" }, t("common.demoBadge")));
    footer.appendChild(h("span", {}, t("brand.name") + " · " + t("help.version")));
  }

  /* --- Demo bar ------------------------------------------------------------- */
  function renderDemoBar() {
    if (!demoBar) return;
    util.clear(demoBar);
    demoBar.appendChild(
      h(
        "button",
        {
          class: "demo-bar__toggle",
          type: "button",
          "aria-haspopup": "dialog",
          "aria-label": t("demo.open"),
          onclick: openDemo,
        },
        [
          h("span", { class: "dot-live", "aria-hidden": "true" }),
          h("span", { class: "demo-bar__label" }, t("common.demo")),
          h("span", { html: icons.svg("grid", { size: 16 }) }),
        ]
      )
    );
  }

  function openDemo() {
    const dialog = h("dialog", { class: "dialog demo-sheet", "aria-label": t("demo.title") });
    const body = h("div", { class: "dialog__body" });
    body.appendChild(
      h("div", { class: "row row--between" }, [
        h("div", {}, [h("h2", { class: "dialog__title" }, t("demo.title")), h("p", { class: "dialog__text" }, t("demo.hint"))]),
        h("button", {
          class: "icon-btn",
          type: "button",
          "aria-label": t("common.close"),
          html: icons.svg("x", { size: 20 }),
          onclick: function () {
            dialog.close();
          },
        }),
      ])
    );

    const list = h("div", { class: "demo-sheet__list" });
    const modes = [
      { id: "customer", icon: "home", href: "#/home" },
      { id: "simple", icon: "user", href: "#/simple" },
      { id: "ivr", icon: "phone", href: "#/ivr" },
      { id: "sms", icon: "message", href: "#/sms" },
      { id: "kiosk", icon: "ticket", href: "#/kiosk" },
      { id: "admin", icon: "chart", href: "#/admin" },
    ];
    modes.forEach(function (mode) {
      list.appendChild(
        h(
          "button",
          {
            class: "demo-mode",
            type: "button",
            "aria-current": demoState.mode === mode.id ? "true" : "false",
            onclick: function () {
              dialog.close();
              Mawid.router.go(mode.href.slice(1));
            },
          },
          [
            h("span", { class: "demo-mode__icon", html: icons.svg(mode.icon, { size: 18 }) }),
            h("span", { class: "demo-mode__label" }, t("demo." + mode.id)),
          ]
        )
      );
    });
    body.appendChild(list);

    const state = Mawid.store.get();

    const themeRow = h("div", { class: "demo-row" }, [
      h("span", { class: "demo-row__label" }, t("demo.themeLabel")),
      h("div", { class: "segmented" }, ["system", "light", "dark"].map(function (theme) {
        return h(
          "button",
          {
            class: "segmented__btn",
            type: "button",
            "aria-pressed": String((state.theme || "system") === theme),
            onclick: function (event) {
              applyTheme(theme);
              Array.prototype.forEach.call(event.currentTarget.parentNode.children, function (btn) {
                btn.setAttribute("aria-pressed", "false");
              });
              event.currentTarget.setAttribute("aria-pressed", "true");
              renderHeader();
            },
          },
          t("common.theme" + theme.charAt(0).toUpperCase() + theme.slice(1))
        );
      })),
    ]);
    body.appendChild(themeRow);

    body.appendChild(
      h("div", { class: "demo-row" }, [
        h("span", { class: "demo-row__label" }, t("demo.langLabel")),
        h("div", { class: "segmented" }, ["ar", "fr"].map(function (code) {
          return h(
            "button",
            {
              class: "segmented__btn",
              type: "button",
              "aria-pressed": String(Mawid.i18n.lang === code),
              onclick: function () {
                Mawid.i18n.setLang(code);
                dialog.close();
              },
            },
            code === "ar" ? "العربية" : "Français"
          );
        })),
      ])
    );

    body.appendChild(
      h("div", { class: "demo-row" }, [
        h("label", { class: "switch", for: "demo-ramadan" }, [
          h("span", { class: "switch__text" }, [
            h("span", { class: "switch__title" }, t("demo.ramadan")),
            h("span", { class: "switch__sub" }, state.ramadanPreview ? t("demo.ramadanOn") : t("schedule.ramadanHours")),
          ]),
          h("input", {
            id: "demo-ramadan",
            type: "checkbox",
            checked: state.ramadanPreview,
            onchange: function (event) {
              Mawid.store.set({ ramadanPreview: event.currentTarget.checked });
              Mawid.router.refresh();
              dialog.close();
            },
          }),
          h("span", { class: "switch__track", "aria-hidden": "true" }),
        ]),
      ])
    );

    const actions = h("div", { class: "dialog__actions" }, [
      h("button", {
        class: "btn btn-secondary",
        type: "button",
        html: icons.svg("refresh", { size: 18 }) + "<span>" + t("demo.reset") + "</span>",
        onclick: function () {
          dialog.close();
          confirmDialog({
            title: t("demo.reset"),
            body: t("demo.resetConfirm"),
            confirmLabel: t("demo.reset"),
            cancelLabel: t("common.cancel"),
            tone: "danger",
          }).then(function (ok) {
            if (!ok) return;
            Mawid.store.reset();
            applyTheme("system");
            document.documentElement.classList.remove("simple");
            Mawid.i18n.setLang("ar");
            Mawid.router.go("/home");
            toast(t("common.resetDone"), { tone: "ok", icon: "check" });
          });
        },
      }),
      h("button", { class: "btn btn-quiet", type: "button", onclick: function () { dialog.close(); } }, t("common.close")),
    ]);
    body.appendChild(actions);

    dialog.appendChild(body);
    document.body.appendChild(dialog);
    dialog.addEventListener("close", function () {
      dialog.remove();
    });
    dialog.showModal();
  }

  /* --- Toasts ---------------------------------------------------------------- */
  function toast(message, options) {
    if (!toastStack) return;
    const opts = options || {};
    const node = h("div", { class: "toast" + (opts.tone ? " toast--" + opts.tone : ""), role: "status" }, [
      opts.icon ? h("span", { html: icons.svg(opts.icon, { size: 18 }) }) : null,
      h("span", {}, message),
    ]);
    toastStack.appendChild(node);
    setTimeout(function () {
      node.style.opacity = "0";
      node.style.transform = "translateY(6px)";
      node.style.transition = "opacity 160ms ease, transform 160ms ease";
      setTimeout(function () {
        node.remove();
      }, 200);
    }, opts.duration || 3800);
  }

  /* --- Dialogs --------------------------------------------------------------- */
  function confirmDialog(options) {
    return new Promise(function (resolve) {
      const opts = options || {};
      const dialog = h("dialog", { class: "dialog", "aria-label": opts.title || t("common.confirm") });
      const body = h("div", { class: "dialog__body" }, [
        h("h2", { class: "dialog__title" }, opts.title || t("common.confirm")),
        h("p", { class: "dialog__text" }, opts.body || ""),
      ]);
      const actions = h("div", { class: "dialog__actions" });
      actions.appendChild(
        h(
          "button",
          {
            class: "btn btn-secondary",
            type: "button",
            onclick: function () {
              dialog.close();
              resolve(false);
            },
          },
          opts.cancelLabel || t("common.cancel")
        )
      );
      actions.appendChild(
        h(
          "button",
          {
            class: "btn " + (opts.tone === "danger" ? "btn-danger" : "btn-primary"),
            type: "button",
            onclick: function () {
              dialog.close();
              resolve(true);
            },
          },
          opts.confirmLabel || t("common.confirm")
        )
      );
      dialog.appendChild(body);
      dialog.appendChild(actions);
      document.body.appendChild(dialog);
      dialog.addEventListener("cancel", function () {
        resolve(false);
      });
      dialog.addEventListener("close", function () {
        dialog.remove();
      });
      dialog.showModal();
      const focusTarget = actions.querySelector(".btn-primary, .btn-danger") || actions.querySelector("button");
      if (focusTarget) focusTarget.focus();
    });
  }

  function openSheet(options) {
    const opts = options || {};
    const dialog = h("dialog", { class: "sheet", "aria-label": opts.title || "" });
    const head = h("div", { class: "sheet__head" }, [
      h("div", {}, [
        h("h2", { class: "sheet__title" }, opts.title || ""),
        opts.subtitle ? h("p", { class: "sheet__sub" }, opts.subtitle) : null,
      ]),
      h("button", {
        class: "icon-btn",
        type: "button",
        "aria-label": t("common.close"),
        html: icons.svg("x", { size: 20 }),
        onclick: function () {
          dialog.close();
        },
      }),
    ]);
    const body = h("div", { class: "sheet__body" });
    if (opts.body) body.appendChild(opts.body);
    dialog.appendChild(head);
    dialog.appendChild(body);
    document.body.appendChild(dialog);
    dialog.addEventListener("close", function () {
      dialog.remove();
      if (opts.onClose) opts.onClose();
    });
    dialog.showModal();
    return dialog;
  }

  /* --- Skeletons ------------------------------------------------------------- */
  function skeleton(count, variant) {
    const wrap = h("div", { class: "stack", "aria-hidden": "true" });
    for (let i = 0; i < (count || 3); i++) {
      if (variant === "card") {
        wrap.appendChild(h("div", { class: "skeleton skeleton--card" }));
      } else {
        wrap.appendChild(
          h("div", { class: "card" }, [
            h("div", { class: "skeleton skeleton--title" }),
            h("div", { class: "skeleton skeleton--text" }),
            h("div", { class: "skeleton skeleton--text", style: "width:70%" }),
          ])
        );
      }
    }
    return wrap;
  }

  /* --- Layout ---------------------------------------------------------------- */
  function setLayout(layout) {
    currentLayout = Object.assign({}, currentLayout, layout);
    if (!root) return;
    const bare = currentLayout.header === "none";
    root.classList.toggle("app--chrome-free", bare || !currentLayout.tabs);
    header.hidden = bare;
    tabbar.hidden = !currentLayout.tabs;
    footer.hidden = !currentLayout.footer;
    main.classList.toggle("app-main--wide", !!currentLayout.wide);
    renderTabbar();
    if (currentLayout.scroll !== false) window.scrollTo({ top: 0, behavior: "auto" });
  }

  function setDemoMode(mode) {
    demoState.mode = mode;
  }

  function refresh() {
    renderHeader();
    renderTabbar();
    renderFooter();
    renderDemoBar();
  }

  /* --- Boot ------------------------------------------------------------------ */
  function mount() {
    root = document.getElementById("app");
    header = document.getElementById("app-header");
    main = document.getElementById("main");
    footer = document.getElementById("app-footer");
    tabbar = document.getElementById("tabbar");
    toastStack = document.getElementById("toasts");
    demoBar = document.getElementById("demo-bar");

    if (!toastStack) {
      toastStack = h("div", { class: "toast-stack", id: "toasts", "aria-live": "polite", "aria-atomic": "true" });
      document.body.appendChild(toastStack);
    }

    applyTheme(Mawid.store.get().theme || "system");
    document.documentElement.classList.toggle("simple", !!Mawid.store.get().simple);

    refresh();

    const onScroll = function () {
      if (!header) return;
      header.classList.toggle("is-stuck", window.scrollY > 6);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    document.addEventListener("mawid:lang", function () {
      refresh();
    });

    Mawid.store.subscribe(function (state, patch) {
      if (patch && patch.appointments) renderTabbar();
      if (patch && typeof patch.simple === "boolean") {
        document.documentElement.classList.toggle("simple", patch.simple);
      }
    });
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", function () {
      if ((Mawid.store.get().theme || "system") === "system") applyTheme("system");
    });
  }

  Mawid.shell = {
    mount,
    refresh,
    setLayout,
    setDemoMode,
    toast,
    confirm: confirmDialog,
    openSheet,
    skeleton,
    applyTheme,
    applySimple,
    get main() {
      return main;
    },
    get header() {
      return header;
    },
  };
})((window.Mawid = window.Mawid || {}));
