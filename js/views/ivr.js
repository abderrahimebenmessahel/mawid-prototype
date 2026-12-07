/* ==========================================================================
   Phone IVR — a call simulator rendered as a calm in-app call screen.
   State machine: language → branch → service → slot → confirm → done.
   Driven by the on-screen keypad and physical keyboard digits.
   ========================================================================== */
(function (Mawid) {
  "use strict";

  const util = Mawid.util;
  const h = util.h;
  const icons = Mawid.icons;
  const scheduling = Mawid.scheduling;
  const store = Mawid.store;

  function t(key, params) {
    return Mawid.i18n.t(key, params);
  }

  function lang() {
    return Mawid.i18n.lang;
  }

  const BRANCH_CHOICES = { "1": "b1", "2": "b2", "3": "b3" };
  const SERVICE_CHOICES = { "1": "cash", "2": "deposit", "3": "open", "4": "advice" };
  const STATE_ORDER = ["language", "branch", "service", "time", "confirm"];
  const STATE_LABELS = [
    "ivr.stepLanguage",
    "ivr.stepBranch",
    "ivr.stepService",
    "ivr.stepTime",
    "ivr.stepConfirm",
  ];
  const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"];
  const DEMO_PHONE = "0551 24 78 90";

  let session = null;
  let rootEl = null;
  let refs = {};
  let clockTimer = null;
  let discardTimer = null;
  let keyHandler = null;
  let listenPref = false;
  const pressTimers = [];

  function demoName() {
    return lang() === "fr" ? "Amina Bouzid" : "أمينة بوزيد";
  }

  function canSpeak() {
    return typeof window !== "undefined" && "speechSynthesis" in window;
  }

  /* --- Session ------------------------------------------------------------- */
  function freshSession() {
    return {
      state: "language",
      startedAt: Date.now(),
      endedAt: null,
      branchId: null,
      serviceId: null,
      slot: null,
      booking: null,
      listen: listenPref,
      log: [{ key: "ivr.welcome" }],
    };
  }

  function cloneEntry(entry) {
    return {
      key: entry.key,
      params: entry.params ? Object.assign({}, entry.params) : undefined,
      bad: !!entry.bad,
    };
  }

  function pushEntry(entry) {
    session.log.push(cloneEntry(entry));
    if (session.log.length > 8) session.log.shift();
  }

  function currentPrompt() {
    switch (session.state) {
      case "branch":
        return { key: "ivr.chooseBranch" };
      case "service":
        return { key: "ivr.chooseService" };
      case "time":
        return {
          key: "ivr.propose",
          params: { iso: session.slot.iso, time: session.slot.time },
        };
      case "confirm":
        return { key: "ivr.askConfirm" };
      case "done":
        return { key: "ivr.confirmed" };
      default:
        return { key: "ivr.welcome" };
    }
  }

  /** Formats a stored semantic entry in the language that is active now. */
  function entryText(entry) {
    const params = entry.params ? Object.assign({}, entry.params) : null;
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
    return t(entry.key, params);
  }

  function elapsedText() {
    const end = session.endedAt || Date.now();
    const total = Math.max(0, Math.floor((end - session.startedAt) / 1000));
    return util.pad2(Math.floor(total / 60)) + ":" + util.pad2(total % 60);
  }

  /* --- Slots --------------------------------------------------------------- */
  function nextSlot(after) {
    if (!after) return null;
    const sameDay = scheduling.slotsFor({
      branchId: session.branchId,
      serviceId: session.serviceId,
      iso: after.iso,
    });
    const later = sameDay.slots.filter(function (slot) {
      return slot.status === "open" && slot.time > after.time;
    })[0];
    if (later) return { iso: after.iso, time: later.time };

    const nextDay = scheduling.earliest({
      branchId: session.branchId,
      serviceId: session.serviceId,
      fromIso: util.addDays(after.iso, 1),
    });
    return nextDay ? { iso: nextDay.iso, time: nextDay.time } : null;
  }

  function branchOffers(branchId, serviceId) {
    const branch = scheduling.branchById(branchId);
    return !!branch && branch.services.indexOf(serviceId) !== -1;
  }

  /* --- Shell --------------------------------------------------------------- */
  function buildShell() {
    refs = {};

    refs.status = h("span", { class: "ivr-status" }, [
      h("span", { class: "ivr-status__dot", "aria-hidden": "true" }),
      h("span", { class: "ivr-status__label" }, t("ivr.connected")),
      h("span", { class: "ivr-status__time ltr-nums" }, "00:00"),
    ]);
    refs.statusLabel = refs.status.querySelector(".ivr-status__label");
    refs.statusTime = refs.status.querySelector(".ivr-status__time");

    const top = h("header", { class: "ivr-top" }, [
      h("a", {
        class: "icon-btn ivr-top__back",
        href: "#/home",
        "aria-label": t("a11y.back"),
        html: icons.svg("arrow-left", { size: 22, className: "icon-dir" }),
      }),
      h("div", { class: "ivr-top__text" }, [
        h("h1", { class: "ivr-top__title" }, t("ivr.title")),
        h("p", { class: "ivr-top__sub" }, t("ivr.subtitle")),
      ]),
      refs.status,
    ]);

    refs.voiceBtn = h(
      "button",
      {
        class: "ivr-voice",
        type: "button",
        "aria-pressed": String(session.listen),
        "aria-label": t("ivr.voiceLabel"),
        title: t("ivr.voiceLabel"),
      },
      [
        h("span", { html: icons.svg("volume", { size: 18 }) }),
        h("span", { class: "ivr-voice__text" }, t("common.speaker")),
      ]
    );
    refs.voiceBtn.addEventListener("click", toggleVoice);

    refs.voiceNote = h("p", { class: "ivr-voice-note", hidden: true }, [
      h("span", { html: icons.svg("info", { size: 14 }) }),
      h("span", {}, t("simple.voiceNote")),
    ]);

    const callbar = h("div", { class: "ivr-callbar" }, [
      h("span", { class: "ivr-callbar__avatar", "aria-hidden": "true", html: icons.svg("phone", { size: 22 }) }),
      h("div", { class: "ivr-callbar__text" }, [
        h("span", { class: "ivr-callbar__line" }, t("ivr.line")),
        h("span", { class: "ivr-callbar__num ltr-nums" }, t("sms.number")),
      ]),
      refs.voiceBtn,
    ]);

    refs.steps = h("ol", { class: "ivr-steps", "aria-label": t("booking.stepLabel") });

    refs.transcript = h("div", {
      class: "ivr-transcript",
      "aria-live": "polite",
      "aria-atomic": "true",
    });

    refs.keypad = h("div", {
      class: "ivr-keypad",
      role: "group",
      "aria-label": t("ivr.keypad"),
      tabindex: "-1",
    });
    KEYS.forEach(function (key) {
      const isFn = key === "*" || key === "#";
      const btn = h(
        "button",
        {
          class: "ivr-key" + (isFn ? " ivr-key--fn" : ""),
          type: "button",
          "data-key": key,
          "aria-label": key,
        },
        key
      );
      btn.addEventListener("click", function () {
        handleKey(key, btn);
      });
      refs.keypad.appendChild(btn);
    });

    refs.keysWrap = h("div", { class: "ivr-keys-wrap" }, [
      refs.keypad,
      h("p", { class: "ivr-hint" }, t("ivr.dtmfHint")),
    ]);

    refs.success = h("div", { class: "ivr-success", hidden: true });

    const panel = h("section", { class: "ivr-panel" }, [
      callbar,
      refs.voiceNote,
      refs.steps,
      refs.transcript,
      refs.keysWrap,
      refs.success,
    ]);

    return h("div", { class: "ivr-shell" }, [top, panel]);
  }

  /* --- Update -------------------------------------------------------------- */
  function updateStatus() {
    const done = session.state === "done";
    refs.status.classList.toggle("is-ended", done);
    refs.statusLabel.textContent = done ? t("ivr.callEnded") : t("ivr.connected");
    refs.statusTime.hidden = done;
    if (!done) refs.statusTime.textContent = elapsedText();
  }

  function updateSteps() {
    util.clear(refs.steps);
    const currentIndex = session.state === "done" ? STATE_ORDER.length : STATE_ORDER.indexOf(session.state);
    STATE_ORDER.forEach(function (state, index) {
      const done = index < currentIndex;
      const current = index === currentIndex;
      const item = h(
        "li",
        {
          class: "ivr-step" + (done ? " is-done" : "") + (current ? " is-current" : ""),
        },
        [
          h("span", {
            class: "ivr-step__n",
            "aria-hidden": "true",
            html: done ? icons.svg("check", { size: 12 }) : String(index + 1),
          }),
          h("span", { class: "ivr-step__label" }, t(STATE_LABELS[index])),
        ]
      );
      if (current) item.setAttribute("aria-current", "step");
      if (done) item.title = t("a11y.stepComplete");
      refs.steps.appendChild(item);
    });
  }

  function updateTranscript() {
    util.clear(refs.transcript);
    const entries = session.log.slice(-2);
    entries.forEach(function (entry, index) {
      const isCurrent = index === entries.length - 1 && !entry.bad;
      let node;
      if (entry.bad) {
        node = h("p", { class: "ivr-line ivr-line--bad" }, [
          h("span", { class: "ivr-line__icon", html: icons.svg("alert", { size: 16 }) }),
          h("span", {}, entryText(entry)),
        ]);
      } else {
        node = h(
          "p",
          { class: "ivr-line " + (isCurrent ? "ivr-line--current" : "ivr-line--prev") },
          entryText(entry)
        );
      }
      refs.transcript.appendChild(node);
    });
    refs.transcript.scrollTop = refs.transcript.scrollHeight;
  }

  function updateBody() {
    const done = session.state === "done";
    refs.keysWrap.hidden = done;
    refs.success.hidden = !done;
    if (done) buildSuccess();
    else util.clear(refs.success);
  }

  function buildSuccess() {
    util.clear(refs.success);
    const booking = session.booking;
    if (!booking) return;

    refs.success.appendChild(
      h("div", { class: "ivr-success__head" }, [
        h("span", { class: "ivr-success__badge", "aria-hidden": "true", html: icons.svg("check-circle", { size: 24 }) }),
        h("h2", { class: "ivr-success__title" }, t("booking.confirmedTitle")),
      ])
    );

    refs.success.appendChild(
      h("div", { class: "ivr-success__number" }, [
        h("span", { class: "ivr-success__number-label" }, t("booking.bookingNumber")),
        h("strong", { class: "ltr-nums" }, booking.number),
      ])
    );

    refs.success.appendChild(
      h("div", { class: "ivr-sms" }, [
        h("div", { class: "ivr-sms__head" }, [
          h("span", { html: icons.svg("message", { size: 14 }) }),
          h("span", {}, t("ivr.smsTitle")),
        ]),
        h(
          "p",
          { class: "ivr-sms__body" },
          t("ivr.smsBody", {
            date: util.longDate(booking.date, lang()),
            time: booking.time,
            branch: Mawid.i18n.branch(booking.branchId, "short"),
            number: booking.number,
          })
        ),
      ])
    );

    refs.success.appendChild(
      Mawid.ui.summary([
        { key: t("booking.branchLabel"), value: Mawid.i18n.branch(booking.branchId, "name") },
        { key: t("booking.serviceLabel"), value: t("service.names." + booking.serviceId) },
        { key: t("booking.dateLabel"), value: util.longDate(booking.date, lang()) },
        { key: t("booking.timeLabel"), value: booking.time },
      ])
    );

    refs.success.appendChild(
      h("div", { class: "ivr-actions" }, [
        h(
          "button",
          { class: "btn btn-primary", type: "button", onclick: restartCall },
          t("ivr.restart")
        ),
        h("a", { class: "btn btn-secondary", href: "#/home" }, t("booking.backHome")),
      ])
    );
  }

  function updateVoice() {
    const supported = canSpeak();
    refs.voiceBtn.disabled = !supported;
    refs.voiceBtn.setAttribute("aria-pressed", String(session.listen && supported));
    refs.voiceNote.hidden = supported;
  }

  function updateAll() {
    updateStatus();
    updateSteps();
    updateTranscript();
    updateBody();
    updateVoice();
  }

  /* --- Clock --------------------------------------------------------------- */
  function stopClock() {
    if (clockTimer) {
      clearInterval(clockTimer);
      clockTimer = null;
    }
  }

  function startClock() {
    stopClock();
    updateStatus();
    if (session.state === "done") return;
    clockTimer = setInterval(function () {
      if (refs.statusTime && !refs.statusTime.hidden) {
        refs.statusTime.textContent = elapsedText();
      }
    }, 1000);
  }

  /* --- Voice --------------------------------------------------------------- */
  function speakLatest() {
    if (!session.listen || !canSpeak()) return;
    Mawid.util.speak(entryText(currentPrompt()), lang());
  }

  function toggleVoice() {
    session.listen = !session.listen;
    listenPref = session.listen;
    if (!session.listen) Mawid.util.stopSpeaking();
    else speakLatest();
    updateVoice();
  }

  /* --- Transitions --------------------------------------------------------- */
  function selectLanguage(code) {
    session.state = "branch";
    pushEntry({ key: "ivr.chooseBranch" });
    Mawid.i18n.setLang(code);
    /* setLang re-renders the whole view; the module session survives it. */
    speakLatest();
    if (refs.keypad) refs.keypad.focus({ preventScroll: true });
  }

  function selectBranch(branchId) {
    session.branchId = branchId;
    session.state = "service";
    pushEntry({ key: "ivr.chooseService" });
    updateAll();
    speakLatest();
  }

  function selectService(serviceId) {
    if (!branchOffers(session.branchId, serviceId)) {
      pushEntry({ key: "service.unavailable", bad: true });
      pushEntry({ key: "ivr.chooseService" });
      updateAll();
      speakLatest();
      return;
    }
    const first = scheduling.earliest({ branchId: session.branchId, serviceId: serviceId });
    if (!first) {
      pushEntry({ key: "booking.earliestNone", bad: true });
      pushEntry({ key: "ivr.chooseService" });
      updateAll();
      speakLatest();
      return;
    }
    session.serviceId = serviceId;
    session.slot = { iso: first.iso, time: first.time };
    session.state = "time";
    pushEntry({ key: "ivr.propose", params: { iso: first.iso, time: first.time } });
    updateAll();
    speakLatest();
  }

  function confirmProposal() {
    session.state = "confirm";
    pushEntry({ key: "ivr.askConfirm" });
    updateAll();
    speakLatest();
  }

  function nextProposal() {
    const next = nextSlot(session.slot);
    if (!next) {
      pushEntry({ key: "booking.earliestNone", bad: true });
      pushEntry(currentPrompt());
    } else {
      session.slot = next;
      pushEntry(currentPrompt());
    }
    updateAll();
    speakLatest();
  }

  function finalize() {
    if (!session.booking) {
      session.booking = store.addAppointment({
        branchId: session.branchId,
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
    session.endedAt = Date.now();
    session.state = "done";
    pushEntry({ key: "ivr.confirmed" });
    stopClock();
    updateAll();
    speakLatest();
    const primary = refs.success.querySelector(".btn-primary");
    if (primary) primary.focus({ preventScroll: true });
  }

  function restartCall() {
    session = freshSession();
    stopClock();
    updateAll();
    startClock();
    speakLatest();
    if (refs.keypad) refs.keypad.focus({ preventScroll: true });
  }

  function repeatPrompt() {
    pushEntry(currentPrompt());
    updateAll();
    speakLatest();
  }

  function invalid() {
    pushEntry({ key: "ivr.invalid", bad: true });
    pushEntry(currentPrompt());
    updateAll();
    speakLatest();
  }

  /* --- Input --------------------------------------------------------------- */
  function flashKey(btn) {
    if (!btn) return;
    btn.classList.remove("is-pressed");
    /* Force a reflow so repeated presses restart the keyframe. */
    void btn.offsetWidth;
    btn.classList.add("is-pressed");
    const timer = setTimeout(function () {
      btn.classList.remove("is-pressed");
      const index = pressTimers.indexOf(timer);
      if (index > -1) pressTimers.splice(index, 1);
    }, 280);
    pressTimers.push(timer);
  }

  function handleKey(key, btn) {
    flashKey(btn);

    if (key === "*") {
      repeatPrompt();
      return;
    }
    if (key === "9") {
      restartCall();
      return;
    }
    if (session.state === "done") return;

    if (session.state === "language") {
      if (key === "1") selectLanguage("ar");
      else if (key === "2") selectLanguage("fr");
      else invalid();
      return;
    }

    if (session.state === "branch") {
      const branchId = BRANCH_CHOICES[key];
      if (branchId) selectBranch(branchId);
      else invalid();
      return;
    }

    if (session.state === "service") {
      const serviceId = SERVICE_CHOICES[key];
      if (serviceId) selectService(serviceId);
      else invalid();
      return;
    }

    if (session.state === "time") {
      if (key === "1") confirmProposal();
      else if (key === "2") nextProposal();
      else invalid();
      return;
    }

    if (session.state === "confirm") {
      if (key === "1") finalize();
      else invalid();
    }
  }

  function onKeydown(event) {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
    const target = event.target;
    if (target && target.closest && target.closest("input, textarea, select, [contenteditable]")) return;

    const key = event.key;
    if (key.length !== 1 || KEYS.indexOf(key) === -1) return;
    event.preventDefault();

    const btn = refs.keypad
      ? refs.keypad.querySelector('.ivr-key[data-key="' + key + '"]')
      : null;
    handleKey(key, btn);
  }

  function bindKeyboard() {
    if (keyHandler) return;
    keyHandler = onKeydown;
    document.addEventListener("keydown", keyHandler);
  }

  function unbindKeyboard() {
    if (!keyHandler) return;
    document.removeEventListener("keydown", keyHandler);
    keyHandler = null;
  }

  /* --- View ---------------------------------------------------------------- */
  Mawid.views = Mawid.views || {};

  Mawid.views.ivr = {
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
      startClock();
      bindKeyboard();
    },

    destroy: function () {
      stopClock();
      unbindKeyboard();
      pressTimers.splice(0).forEach(clearTimeout);
      Mawid.util.stopSpeaking();

      if (discardTimer) clearTimeout(discardTimer);
      discardTimer = setTimeout(function () {
        session = null;
        discardTimer = null;
      }, 400);

      void rootEl;
    },
  };
})((window.Mawid = window.Mawid || {}));
