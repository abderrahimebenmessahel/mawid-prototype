/* ==========================================================================
   SMS — a chat simulator with a tiny uppercase-command parser.
   RDV RETRAIT / RDV COMPTE → propose a slot → OUI / NON → booking.
   The conversation is chat-only state; app data is never reset here.
   ========================================================================== */
(function (Mawid) {
  "use strict";

  const util = Mawid.util;
  const h = util.h;
  const icons = Mawid.icons;
  const scheduling = Mawid.scheduling;
  const store = Mawid.store;

  const SMS_BRANCH = "b1";
  const MAX_CHARS = 160;
  const CHIPS = ["RDV RETRAIT", "RDV COMPTE", "OUI", "NON"];
  const DEMO_PHONE = "0551 24 78 90";

  function t(key, params) {
    return Mawid.i18n.t(key, params);
  }

  function lang() {
    return Mawid.i18n.lang;
  }

  let session = null;
  let rootEl = null;
  let refs = {};
  let typingTimer = null;
  let discardTimer = null;

  function demoName() {
    return lang() === "fr" ? "Amina Bouzid" : "أمينة بوزيد";
  }

  function freshSession() {
    return {
      messages: [{ dir: "in", key: "sms.welcome", at: Date.now() }],
      state: "idle",
      serviceId: null,
      slot: null,
      booking: null,
      busy: false,
      pending: [],
      unknownCount: 0,
    };
  }

  /* --- Message text -------------------------------------------------------- */
  function messageText(message) {
    if (message.text !== undefined) return message.text;
    const params = message.params ? Object.assign({}, message.params) : null;
    if (params) {
      if (params.iso) {
        params.date = util.longDate(params.iso, lang());
        delete params.iso;
      }
      if (params.branchId) {
        params.branch = Mawid.i18n.branch(params.branchId, "short");
        delete params.branchId;
      }
    }
    return t(message.key, params);
  }

  function clockText(at) {
    const date = new Date(at);
    return util.pad2(date.getHours()) + ":" + util.pad2(date.getMinutes());
  }

  function typingDelay() {
    return util.prefersReducedMotion() ? 150 : 600;
  }

  function slotParams() {
    return { iso: session.slot.iso, time: session.slot.time, branchId: SMS_BRANCH };
  }

  /* --- Slots --------------------------------------------------------------- */
  function nextSlot(after) {
    if (!after) return null;
    const sameDay = scheduling.slotsFor({
      branchId: SMS_BRANCH,
      serviceId: session.serviceId,
      iso: after.iso,
    });
    const later = sameDay.slots.filter(function (slot) {
      return slot.status === "open" && slot.time > after.time;
    })[0];
    if (later) return { iso: after.iso, time: later.time };

    const nextDay = scheduling.earliest({
      branchId: SMS_BRANCH,
      serviceId: session.serviceId,
      fromIso: util.addDays(after.iso, 1),
    });
    return nextDay ? { iso: nextDay.iso, time: nextDay.time } : null;
  }

  /* --- Shell --------------------------------------------------------------- */
  function buildShell() {
    refs = {};

    const back = h("a", {
      class: "icon-btn sms-top__back",
      href: "#/home",
      "aria-label": t("a11y.back"),
      html: icons.svg("arrow-left", { size: 22, className: "icon-dir" }),
    });

    const reset = h("button", {
      class: "icon-btn sms-top__reset",
      type: "button",
      "aria-label": t("sms.reset"),
      title: t("sms.reset"),
      html: icons.svg("refresh", { size: 20 }),
      onclick: resetConversation,
    });

    const top = h("header", { class: "sms-top" }, [
      back,
      h("div", { class: "sms-id" }, [
        h("span", { class: "sms-avatar", "aria-hidden": "true", html: icons.svg("message", { size: 22 }) }),
        h("div", { class: "sms-id__text" }, [
          h("h1", { class: "sms-id__name" }, t("sms.sender")),
          h("span", { class: "sms-id__meta ltr-nums" }, "SMS · " + t("sms.number")),
        ]),
      ]),
      reset,
    ]);

    refs.body = h("div", {
      class: "sms-body",
      role: "log",
      "aria-live": "polite",
      "aria-relevant": "additions",
    });

    refs.chips = h("div", { class: "sms-chips", role: "group", "aria-label": t("sms.chipsLabel") });
    CHIPS.forEach(function (chip) {
      refs.chips.appendChild(
        h(
          "button",
          {
            class: "sms-chip",
            type: "button",
            onclick: function () {
              submitText(chip);
            },
          },
          chip
        )
      );
    });

    refs.input = h("input", {
      class: "input sms-input",
      id: "sms-input",
      type: "text",
      maxlength: String(MAX_CHARS),
      autocomplete: "off",
      placeholder: t("sms.placeholder"),
      "aria-describedby": "sms-count",
    });
    refs.input.addEventListener("input", updateComposer);

    refs.count = h("span", { class: "sms-count", id: "sms-count" }, t("sms.count", { n: 0 }));

    refs.send = h(
      "button",
      { class: "btn btn-primary sms-send", type: "submit" },
      t("sms.send")
    );

    refs.form = h("form", { class: "sms-compose", novalidate: true }, [
      h("label", { class: "visually-hidden", for: "sms-input" }, t("sms.placeholder")),
      refs.input,
      h("div", { class: "sms-compose__meta" }, [refs.count]),
      refs.send,
    ]);
    refs.form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (session.busy) return;
      var value = refs.input.value;
      refs.input.value = "";
      updateComposer();
      submitText(value);
    });

    const panel = h("section", { class: "sms-panel" }, [
      refs.body,
      refs.chips,
      refs.form,
      h("p", { class: "sms-hint" }, t("sms.hint")),
    ]);

    return h("div", { class: "sms-shell" }, [top, panel]);
  }

  /* --- Rendering ----------------------------------------------------------- */
  function renderMessages() {
    util.clear(refs.body);

    refs.body.appendChild(h("div", { class: "sms-day" }, t("sms.today")));

    session.messages.forEach(function (message) {
      refs.body.appendChild(bubble(message));
    });

    if (session.busy) {
      refs.body.appendChild(
        h("div", { class: "sms-row is-in sms-row--typing" }, [
          h(
            "div",
            { class: "sms-bubble sms-bubble--typing", role: "status", "aria-label": t("sms.typing") },
            [
              h("span", { class: "sms-dot", "aria-hidden": "true" }),
              h("span", { class: "sms-dot", "aria-hidden": "true" }),
              h("span", { class: "sms-dot", "aria-hidden": "true" }),
            ]
          ),
        ])
      );
    }

    scrollBottom();
  }

  function bubble(message) {
    const out = message.dir === "out";
    const bubbleNode = h("div", { class: "sms-bubble" + (out ? " sms-bubble--out" : " sms-bubble--in") }, [
      h("p", { class: "sms-bubble__text" }, messageText(message)),
      h("span", { class: "sms-bubble__time" }, clockText(message.at)),
    ]);

    const children = [bubbleNode];
    if (out) {
      children.push(
        h("span", { class: "sms-bubble__status" }, [
          h("span", { html: icons.svg("check", { size: 12 }) }),
          h("span", {}, t("sms.sent")),
        ])
      );
    }

    return h("div", { class: "sms-row " + (out ? "is-out" : "is-in") }, children);
  }

  function scrollBottom() {
    if (!refs.body) return;
    refs.body.scrollTop = refs.body.scrollHeight;
    if (!util.prefersReducedMotion()) {
      window.requestAnimationFrame(function () {
        if (refs.body) refs.body.scrollTop = refs.body.scrollHeight;
      });
    }
  }

  function updateComposer() {
    if (!refs.input) return;
    const length = refs.input.value.length;
    refs.count.textContent = t("sms.count", { n: length });
    refs.count.classList.toggle("is-near", length >= MAX_CHARS - 20);
    refs.send.disabled = session.busy;
    Array.prototype.forEach.call(refs.chips.children, function (chip) {
      chip.disabled = session.busy;
    });
  }

  function updateAll() {
    renderMessages();
    updateComposer();
  }

  /* --- Replies ------------------------------------------------------------- */
  function scheduleReplies(entries) {
    session.pending = session.pending.concat(
      entries.map(function (entry) {
        return Object.assign({ dir: "in", at: Date.now() }, entry);
      })
    );
    pump();
  }

  function pump() {
    if (session.busy || !session.pending.length) return;
    session.busy = true;
    updateComposer();
    renderMessages();

    if (typingTimer) clearTimeout(typingTimer);
    typingTimer = setTimeout(function () {
      typingTimer = null;
      if (!session) return;
      const batch = session.pending.splice(0, session.pending.length);
      batch.forEach(function (message) {
        message.at = Date.now();
        session.messages.push(message);
      });
      session.busy = false;
      updateAll();
      if (refs.input) refs.input.focus({ preventScroll: true });
    }, typingDelay());
  }

  function stopTyping() {
    if (typingTimer) {
      clearTimeout(typingTimer);
      typingTimer = null;
    }
    if (session) session.busy = false;
  }

  /* --- Conversation -------------------------------------------------------- */
  function submitText(raw) {
    if (!raw) return;
    const text = String(raw).replace(/\s+/g, " ").trim();
    if (!text || session.busy) return;

    session.messages.push({ dir: "out", text: text, at: Date.now() });
    updateAll();
    respond(text);
  }

  function startService(serviceId) {
    /* A new RDV command after a completed booking opens a fresh booking. */
    session.booking = null;
    session.serviceId = serviceId;
    session.unknownCount = 0;
    const first = scheduling.earliest({ branchId: SMS_BRANCH, serviceId: serviceId });
    if (!first) {
      session.state = "idle";
      session.slot = null;
      scheduleReplies([{ key: "sms.noMore" }]);
      return;
    }
    session.slot = { iso: first.iso, time: first.time };
    session.state = "proposed";
    scheduleReplies([{ key: "sms.proposed", params: slotParams() }]);
  }

  function confirmBooking() {
    if (session.state !== "proposed" || !session.slot) {
      if (session.booking) {
        scheduleReplies([{ key: "sms.confirmed", params: { number: session.booking.number } }]);
      } else {
        scheduleReplies([{ key: "sms.servicePrompt" }]);
      }
      return;
    }

    if (!session.booking) {
      session.booking = store.addAppointment({
        branchId: SMS_BRANCH,
        serviceId: session.serviceId,
        date: session.slot.iso,
        time: session.slot.time,
        name: demoName(),
        phone: DEMO_PHONE,
        forSelf: true,
        guestName: "",
        priority: null,
        note: "",
      });
    }
    session.state = "confirmed";
    session.unknownCount = 0;
    scheduleReplies([{ key: "sms.confirmed", params: { number: session.booking.number } }]);
  }

  function declineProposal() {
    if (session.state !== "proposed" || !session.slot) {
      scheduleReplies([{ key: "sms.unknown" }]);
      return;
    }
    const next = nextSlot(session.slot);
    if (!next) {
      session.state = "idle";
      scheduleReplies([{ key: "sms.noMore" }]);
      return;
    }
    session.slot = next;
    scheduleReplies([
      { key: "sms.declined", params: { iso: next.iso, time: next.time } },
    ]);
  }

  function unknownMessage() {
    session.unknownCount += 1;
    const replies = [{ key: "sms.unknown" }];
    if (session.unknownCount % 2 === 0) replies.push({ key: "sms.missed" });
    scheduleReplies(replies);
  }

  function respond(text) {
    const upper = text.toUpperCase();
    const hasArabic = /[\u0600-\u06FF]/.test(text);

    if (upper === "AIDE") {
      session.unknownCount = 0;
      scheduleReplies([{ key: "sms.help" }]);
      return;
    }
    if (upper === "RDV RETRAIT" || (hasArabic && text.indexOf("موعد سحب") !== -1)) {
      startService("cash");
      return;
    }
    if (upper === "RDV COMPTE" || (hasArabic && text.indexOf("موعد حساب") !== -1)) {
      startService("open");
      return;
    }
    if (upper === "OUI" || (hasArabic && /^نعم[.!]?$/.test(text))) {
      confirmBooking();
      return;
    }
    if (upper === "NON" || (hasArabic && /^لا[.!]?$/.test(text))) {
      declineProposal();
      return;
    }
    unknownMessage();
  }

  function resetConversation() {
    stopTyping();
    session = freshSession();
    if (refs.input) refs.input.value = "";
    updateAll();
    if (refs.body) refs.body.scrollTop = 0;
    if (refs.input) refs.input.focus({ preventScroll: true });
  }

  /* --- View ---------------------------------------------------------------- */
  Mawid.views = Mawid.views || {};

  Mawid.views.sms = {
    render: function (root) {
      if (discardTimer) {
        clearTimeout(discardTimer);
        discardTimer = null;
      }
      rootEl = root;
      if (!session) session = freshSession();

      util.clear(root);
      root.appendChild(buildShell());
      updateAll();

      /* A language switch during a pending reply re-queues it here. */
      if (session.pending.length) pump();
      void rootEl;
    },

    destroy: function () {
      stopTyping();
      if (discardTimer) clearTimeout(discardTimer);
      discardTimer = setTimeout(function () {
        session = null;
        discardTimer = null;
      }, 400);
    },
  };
})((window.Mawid = window.Mawid || {}));
