/* ==========================================================================
   Branch kiosk — a full-screen, high-contrast touch surface.
   welcome → appointment / walk-in → service → printing → queue ticket.
   The kiosk owns its own dark palette but reuses the shared ticket component.
   ========================================================================== */
(function (Mawid) {
  "use strict";

  const util = Mawid.util;
  const h = util.h;
  const icons = Mawid.icons;
  const store = Mawid.store;
  const data = Mawid.data;

  const PRINT_MS = 800;
  const KIOSK_BRANCH = "b1";

  function t(key, params) {
    return Mawid.i18n.t(key, params);
  }

  let session = null;
  let rootEl = null;
  let refs = {};
  let printTimer = null;
  let discardTimer = null;

  function freshSession(seq) {
    return {
      state: "idle",
      mode: null,
      serviceId: null,
      appointmentId: null,
      codeInput: "",
      codeError: false,
      ticket: null,
      printStartedAt: 0,
      seq: seq || 0,
    };
  }

  /* --- Ticket data --------------------------------------------------------- */
  function ticketNumber(seed) {
    return "A-" + (110 + Math.floor(util.seededUnit(seed + ":n") * 89));
  }

  function ticketFor(serviceId, reference) {
    const seed =
      "kiosk|" + util.todayISO() + "|" + serviceId + "|" + (reference || "walk" + session.seq);
    const ahead = 2 + Math.floor(util.seededUnit(seed + ":a") * 7);
    return {
      number: ticketNumber(seed),
      ahead: ahead,
      wait: ahead * 4 + 2 + Math.floor(util.seededUnit(seed + ":w") * 6),
      counter: 1 + Math.floor(util.seededUnit(seed + ":c") * 5),
      serviceId: serviceId,
      ref: reference || null,
    };
  }

  function qrPayload(ticket) {
    return (
      "MAWID-TICKET;" +
      ticket.number +
      ";" +
      ticket.serviceId +
      ";" +
      util.todayISO() +
      ";" +
      ticket.counter
    );
  }

  function findAppointment(raw) {
    const digits = String(raw || "").replace(/[^\d]/g, "");
    if (!digits) return null;
    return (
      store.get().appointments.find(function (item) {
        return String(item.number) === digits && item.status !== "cancelled";
      }) || null
    );
  }

  function demoAppointment() {
    const state = store.get();
    if (state.lastBookingId) {
      const last = store.appointmentById(state.lastBookingId);
      if (last) return last;
    }
    const upcoming = store.upcoming();
    return upcoming[0] || null;
  }

  /* --- Shell --------------------------------------------------------------- */
  function buildShell() {
    refs = {};

    const mark = h("span", { class: "kiosk__mark", "aria-hidden": "true", html: icons.svg("ticket", { size: 24 }) });
    const brand = h("div", { class: "kiosk__brand" }, [
      mark,
      h("div", { class: "kiosk__brandtext" }, [
        h("span", { class: "kiosk__brandname" }, t("brand.name")),
        h("span", { class: "kiosk__brandsub" }, t("kiosk.subtitle")),
      ]),
    ]);

    const langSwitch = h("div", {
      class: "kiosk-lang",
      role: "group",
      "aria-label": t("common.language"),
    });
    [
      { code: "ar", label: "AR" },
      { code: "fr", label: "FR" },
    ].forEach(function (item) {
      langSwitch.appendChild(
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

    const exit = h("a", {
      class: "kiosk-exit",
      href: "#/home",
      "aria-label": t("kiosk.exit"),
      title: t("kiosk.exit"),
      html: icons.svg("arrow-left", { size: 22, className: "icon-dir" }),
    });

    const chrome = h("header", { class: "kiosk__chrome" }, [
      brand,
      h("div", { class: "kiosk__chrome-actions" }, [langSwitch, exit]),
    ]);

    refs.screen = h("div", { class: "kiosk__screen" });

    const stage = h("div", { class: "kiosk__stage" }, [
      chrome,
      refs.screen,
      h("p", { class: "kiosk__foot" }, t("kiosk.demoNote")),
    ]);

    return h("div", { class: "kiosk" }, [stage]);
  }

  /* --- Screens ------------------------------------------------------------- */
  function view(children, variant) {
    return h("div", { class: "kiosk-view" + (variant ? " kiosk-view--" + variant : "") }, children);
  }

  function backLink() {
    return h(
      "button",
      {
        class: "kiosk-link",
        type: "button",
        onclick: backToStart,
      },
      t("kiosk.backToStart")
    );
  }

  function screenIdle() {
    const start = h(
      "button",
      {
        class: "kiosk-start",
        type: "button",
        onclick: function () {
          session.state = "mode";
          update();
        },
      },
      [
        h("span", { class: "kiosk-start__mark", "aria-hidden": "true", html: icons.svg("ticket", { size: 44 }) }),
        h("span", { class: "kiosk-start__welcome" }, t("kiosk.welcome")),
        h("span", { class: "kiosk-start__brand" }, t("brand.name") + " · " + t("brand.latin")),
        h("span", { class: "kiosk-start__hint" }, [
          h("span", { html: icons.svg("arrow-up-right", { size: 20, className: "icon-dir" }) }),
          h("span", {}, t("kiosk.tapStart")),
        ]),
      ]
    );

    return view([h("p", { class: "kiosk__sub" }, t("kiosk.subtitle")), start], "start");
  }

  function screenMode() {
    const appointmentBtn = h(
      "button",
      {
        class: "kiosk-bigbtn",
        type: "button",
        onclick: function () {
          session.state = "code";
          session.codeError = false;
          update();
        },
      },
      [
        h("span", { class: "kiosk-bigbtn__icon", html: icons.svg("calendar", { size: 30 }) }),
        h("span", { class: "kiosk-bigbtn__body" }, [
          h("span", { class: "kiosk-bigbtn__title" }, t("kiosk.withAppt")),
          h("span", { class: "kiosk-bigbtn__meta" }, t("kiosk.scanHint")),
        ]),
      ]
    );

    const walkinBtn = h(
      "button",
      {
        class: "kiosk-bigbtn",
        type: "button",
        onclick: function () {
          session.state = "service";
          session.mode = "walkin";
          update();
        },
      },
      [
        h("span", { class: "kiosk-bigbtn__icon", html: icons.svg("ticket", { size: 30 }) }),
        h("span", { class: "kiosk-bigbtn__body" }, [
          h("span", { class: "kiosk-bigbtn__title" }, t("kiosk.walkIn")),
          h("span", { class: "kiosk-bigbtn__meta" }, t("kiosk.walkInNote")),
        ]),
      ]
    );

    return view([
      h("h2", { class: "kiosk__title" }, t("kiosk.choose")),
      h("div", { class: "kiosk__actions" }, [appointmentBtn, walkinBtn]),
      backLink(),
    ]);
  }

  function screenCode() {
    const input = h("input", {
      class: "input kiosk-code__input",
      id: "kiosk-code",
      type: "text",
      inputmode: "numeric",
      autocomplete: "off",
      maxlength: "8",
      value: session.codeInput,
      placeholder: t("kiosk.codePlaceholder"),
      "aria-invalid": session.codeError ? "true" : "false",
    });
    input.addEventListener("input", function () {
      session.codeInput = input.value;
      session.codeError = false;
      input.setAttribute("aria-invalid", "false");
      if (refs.codeError) refs.codeError.hidden = true;
    });

    const form = h("form", { class: "kiosk-code", novalidate: true }, [
      h("label", { class: "kiosk-code__label", for: "kiosk-code" }, t("kiosk.codePlaceholder")),
      input,
      (refs.codeError = h(
        "p",
        { class: "kiosk-code__error", role: "alert", hidden: !session.codeError },
        t("kiosk.invalidCode")
      )),
      h(
        "button",
        { class: "btn btn-primary kiosk-btn", type: "submit" },
        t("kiosk.confirmCode")
      ),
    ]);
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      const appointment = findAppointment(session.codeInput);
      if (!appointment) {
        session.codeError = true;
        input.setAttribute("aria-invalid", "true");
        if (refs.codeError) refs.codeError.hidden = false;
        input.focus({ preventScroll: true });
        return;
      }
      useAppointment(appointment);
    });

    const demo = demoAppointment();
    const children = [
      h("h2", { class: "kiosk__title" }, t("kiosk.withAppt")),
      h("p", { class: "kiosk__sub" }, t("kiosk.scanHint")),
      form,
    ];

    if (demo) {
      children.push(
        h(
          "button",
          {
            class: "kiosk-demo",
            type: "button",
            "aria-label": t("kiosk.withAppt") + " — " + t("common.demo") + " " + demo.number,
            onclick: function () {
              session.codeInput = String(demo.number);
              useAppointment(demo);
            },
          },
          [
            h("span", { class: "kiosk-demo__tag" }, t("common.demo")),
            h("span", { class: "kiosk-demo__num ltr-nums" }, demo.number),
          ]
        )
      );
    }

    children.push(backLink());
    return view(children);
  }

  function useAppointment(appointment) {
    session.appointmentId = appointment.id;
    session.mode = "appointment";
    printTicket(ticketFor(appointment.serviceId, appointment.number));
  }

  function screenService() {
    const grid = h("div", { class: "kiosk-services" });
    data.SERVICES.forEach(function (service) {
      grid.appendChild(
        h(
          "button",
          {
            class: "kiosk-service",
            type: "button",
            onclick: function () {
              printTicket(ticketFor(service.id, null));
            },
          },
          [
            h("span", { class: "kiosk-service__icon", "aria-hidden": "true", html: icons.svg(service.icon, { size: 30 }) }),
            h("span", {}, t("service.names." + service.id)),
          ]
        )
      );
    });

    return view([
      h("h2", { class: "kiosk__title" }, t("kiosk.serviceFirst")),
      h("p", { class: "kiosk__sub kiosk__sub--quiet" }, t("kiosk.walkInNote")),
      grid,
      backLink(),
    ]);
  }

  function screenPrinting() {
    if (!session.ticket) {
      session.state = "idle";
      return screenIdle();
    }
    const elapsed = Math.min(PRINT_MS, Math.max(0, Date.now() - session.printStartedAt));
    const mini = h("div", { class: "kiosk-printer__ticket" }, [
      h("span", { class: "kiosk-printer__brand" }, t("brand.latin")),
      h("span", { class: "kiosk-printer__label" }, t("kiosk.ticketNumber")),
      h("strong", { class: "kiosk-printer__num ltr-nums" }, session.ticket.number),
      h("span", { class: "kiosk-printer__service" }, t("service.names." + session.ticket.serviceId)),
    ]);
    if (elapsed > 0) mini.style.animationDelay = "-" + elapsed + "ms";

    return view([
      h("p", { class: "kiosk-print__label" }, [
        h("span", { html: icons.svg("printer", { size: 24 }) }),
        h("span", {}, t("kiosk.printing")),
      ]),
      h("div", { class: "kiosk-printer", "aria-hidden": "true" }, [
        h("div", { class: "kiosk-printer__slot" }, [mini]),
      ]),
    ], "print");
  }

  function screenTicket() {
    const ticket = session.ticket;
    if (!ticket) {
      session.state = "idle";
      return screenIdle();
    }

    const facts = h("ul", { class: "kiosk-facts" });
    [
      { icon: "users", text: t("kiosk.ahead", { n: ticket.ahead }) },
      { icon: "clock", text: t("kiosk.wait", { n: ticket.wait }) },
      { icon: "grid", text: t("kiosk.counter", { n: ticket.counter }) },
      ticket.ref
        ? { icon: "calendar", text: t("appointments.code") + " " + ticket.ref }
        : null,
    ].forEach(function (fact) {
      if (!fact) return;
      facts.appendChild(
        h("li", { class: "kiosk-facts__item" }, [
          h("span", { class: "kiosk-facts__icon", "aria-hidden": "true", html: icons.svg(fact.icon, { size: 20 }) }),
          h("span", {}, fact.text),
        ])
      );
    });

    const qr = h("div", { class: "kiosk-ticket__qr" }, [
      Mawid.ui.qrBlock(qrPayload(ticket), { label: t("arrival.qrHint") }),
    ]);

    const stub = h("div", { class: "ticket__stub" }, [
      h("div", { class: "kiosk-ticket__brand" }, [
        h("span", {}, t("brand.name")),
        h("span", { class: "kiosk-ticket__branch" }, Mawid.i18n.branch(KIOSK_BRANCH, "short")),
      ]),
      h("span", { class: "kiosk-ticket__label" }, t("kiosk.ticketNumber")),
      h("strong", { class: "kiosk-ticket__num ltr-nums" }, ticket.number),
      h("span", { class: "kiosk-ticket__service" }, t("service.names." + ticket.serviceId)),
    ]);

    const perforation = h("div", { class: "ticket__perf" }, [
      h("span", { class: "ticket__notch-label" }, t("brand.latin")),
    ]);

    const body = h("div", { class: "ticket__body" }, [
      h("div", { class: "kiosk-ticket__grid" }, [facts, qr]),
      h("p", { class: "kiosk-ticket__thanks" }, t("kiosk.thanks")),
    ]);

    const card = h("article", { class: "ticket kiosk-ticket" }, [stub, perforation, body]);

    return view([
      h("h2", { class: "kiosk__title" }, t("kiosk.ticketTitle")),
      card,
      h("p", { class: "kiosk-tear" }, [
        h("span", { html: icons.svg("ticket", { size: 20 }) }),
        h("span", {}, t("kiosk.tearHint")),
      ]),
      h("div", { class: "kiosk-ticket__actions" }, [
        h(
          "button",
          { class: "btn btn-primary kiosk-btn", type: "button", onclick: newTicket },
          t("kiosk.newTicket")
        ),
        h("a", { class: "btn btn-secondary kiosk-btn", href: "#/home" }, t("kiosk.exit")),
      ]),
    ], "ticket");
  }

  /* --- Flow ---------------------------------------------------------------- */
  function printTicket(ticket) {
    session.ticket = ticket;
    if (util.prefersReducedMotion()) {
      session.state = "ticket";
      update();
      return;
    }
    session.state = "printing";
    session.printStartedAt = Date.now();
    update();
    schedulePrint();
  }

  function schedulePrint() {
    if (printTimer) {
      clearTimeout(printTimer);
      printTimer = null;
    }
    if (!session || session.state !== "printing") return;
    const elapsed = Date.now() - session.printStartedAt;
    const remaining = Math.max(0, PRINT_MS - elapsed);
    if (remaining === 0) {
      finishPrint();
      return;
    }
    printTimer = setTimeout(finishPrint, remaining);
  }

  function finishPrint() {
    printTimer = null;
    if (!session || session.state !== "printing") return;
    session.state = "ticket";
    update();
    const primary = refs.screen.querySelector(".btn-primary");
    if (primary) primary.focus({ preventScroll: true });
  }

  function newTicket() {
    const seq = (session.seq || 0) + 1;
    session = freshSession(seq);
    update();
  }

  function backToStart() {
    session = freshSession(session ? session.seq : 0);
    update();
  }

  function update() {
    util.clear(refs.screen);
    let node;
    switch (session.state) {
      case "mode":
        node = screenMode();
        break;
      case "code":
        node = screenCode();
        break;
      case "service":
        node = screenService();
        break;
      case "printing":
        node = screenPrinting();
        break;
      case "ticket":
        node = screenTicket();
        break;
      default:
        node = screenIdle();
    }
    refs.screen.appendChild(node);
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  /* --- View ---------------------------------------------------------------- */
  Mawid.views = Mawid.views || {};

  Mawid.views.kiosk = {
    render: function (root) {
      if (discardTimer) {
        clearTimeout(discardTimer);
        discardTimer = null;
      }
      rootEl = root;
      if (!session) session = freshSession(0);

      util.clear(root);
      root.appendChild(buildShell());
      update();

      if (session.state === "printing") schedulePrint();
      void rootEl;
    },

    destroy: function () {
      if (printTimer) {
        clearTimeout(printTimer);
        printTimer = null;
      }
      if (discardTimer) clearTimeout(discardTimer);
      discardTimer = setTimeout(function () {
        session = null;
        discardTimer = null;
      }, 400);
    },
  };
})((window.Mawid = window.Mawid || {}));
