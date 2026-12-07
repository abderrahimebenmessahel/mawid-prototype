/* ==========================================================================
   Simple mode — one question per screen, oversized targets, spoken help.
   Four steps (service → branch → time → person) then a large confirmation.
   ========================================================================== */
(function (Mawid) {
  "use strict";

  Mawid.views = Mawid.views || {};

  const util = Mawid.util;
  const h = util.h;
  const t = function () {
    return Mawid.i18n.t.apply(null, arguments);
  };
  const icons = Mawid.icons;
  const ui = Mawid.ui;
  const store = Mawid.store;
  const router = Mawid.router;
  const scheduling = Mawid.scheduling;
  const data = Mawid.data;

  const TOTAL = 4;
  const CALL_NUMBER = "+213 21 63 30 00";
  const CALL_HREF = "tel:+21321633000";

  let resultId = null;

  function currentDraft() {
    return store.get().draft || {};
  }

  function resultAppointment() {
    return resultId ? store.appointmentById(resultId) : null;
  }

  function entryTarget(step) {
    const draft = currentDraft();
    if (step === "branch") return draft.serviceId ? null : "service";
    if (step === "time") {
      if (!draft.serviceId) return "service";
      if (!draft.branchId || !scheduling.branchById(draft.branchId)) return "branch";
      return null;
    }
    if (step === "person") {
      if (!draft.serviceId) return "service";
      if (!draft.branchId || !scheduling.branchById(draft.branchId)) return "branch";
      if (!draft.date || !draft.time) return "time";
      return null;
    }
    if (step === "done") return resultAppointment() ? null : "hub";
    return null;
  }

  function stepHead(index, backPath, title) {
    return h("header", { class: "simple-head" }, [
      h("button", {
        class: "icon-btn simple-head__back",
        type: "button",
        "aria-label": t("a11y.back"),
        html: icons.svg("arrow-left", { size: 24, className: "icon-dir" }),
        onclick: function () {
          router.go(backPath);
        },
      }),
      h("div", { class: "simple-head__body" }, [
        h("span", { class: "simple-progress" }, t("booking.stepOf", { current: index, total: TOTAL })),
        h("h1", { class: "simple-title" }, title),
      ]),
    ]);
  }

  function contextChips(items) {
    const row = h("div", { class: "simple-context" });
    items.forEach(function (item) {
      if (!item) return;
      row.appendChild(
        h("span", { class: "simple-context__item" }, [
          h("span", { class: "simple-context__icon", html: icons.svg(item.icon, { size: 18 }) }),
          h("span", {}, item.label),
        ])
      );
    });
    return row;
  }

  function optionCard(options) {
    const tag = options.href ? "a" : "button";
    const node = h(
      tag,
      {
        class: "simple-option" + (options.selected ? " is-selected" : ""),
        href: options.href || null,
        type: options.href ? null : "button",
        onclick: options.onClick || null,
        "aria-pressed": options.onClick ? (options.selected ? "true" : "false") : null,
      },
      [
        h("span", { class: "simple-option__media", html: icons.svg(options.icon, { size: 30 }) }),
        h("span", { class: "simple-option__body" }, [
          h("span", { class: "simple-option__title" }, options.title),
          options.meta ? h("span", { class: "simple-option__meta" }, options.meta) : null,
        ]),
        h("span", { class: "simple-option__trail" }, [
          options.selected
            ? h("span", { html: icons.svg("check-circle", { size: 24 }) })
            : h("span", { html: icons.svg("chevron-right", { size: 24, className: "icon-dir" }) }),
        ]),
      ]
    );
    return node;
  }

  function openCallSheet() {
    const body = h("div", { class: "sheet-stack" }, [
      h(
        "a",
        { class: "btn btn-primary btn--block btn--lg tel-link", href: CALL_HREF },
        [
          h("span", { html: icons.svg("phone", { size: 24 }) }),
          h("span", { class: "tel-link__num", dir: "ltr" }, CALL_NUMBER),
        ]
      ),
      h("p", { class: "sheet-note" }, t("help.callCenterHours")),
      h("p", { class: "sheet-note sheet-note--small" }, t("channels.note")),
    ]);
    Mawid.shell.openSheet({
      title: t("simple.call"),
      subtitle: t("help.callCenter"),
      body: body,
    });
  }

  /* --- Hub ----------------------------------------------------------------- */
  function renderHub(root) {
    const wrap = h("div", { class: "simple-hub" });

    wrap.appendChild(
      h("div", { class: "simple-hero" }, [
        h("h1", { class: "simple-hero__greeting" }, t("simple.greeting")),
        h("p", { class: "simple-hero__prompt" }, t("simple.prompt")),
        h("p", { class: "simple-hint" }, t("simple.bigHint")),
      ])
    );

    const upcoming = store.upcoming();
    if (upcoming.length) {
      const appointment = upcoming[0];
      wrap.appendChild(
        h("a", { class: "simple-next", href: "#/appointments/" + encodeURIComponent(appointment.id) }, [
          h("span", { class: "simple-next__eyebrow" }, t("simple.alreadyBooked")),
          h("span", { class: "simple-next__title" }, t("service.names." + appointment.serviceId)),
          h("span", { class: "simple-next__meta" }, Mawid.i18n.branch(appointment.branchId, "name")),
          h("span", { class: "simple-next__when" }, [
            h("span", { html: icons.svg("calendar", { size: 22 }) }),
            h("span", {}, util.longDate(appointment.date, Mawid.i18n.lang)),
            h("span", { "aria-hidden": "true" }, "·"),
            h("strong", { class: "num" }, appointment.time),
          ]),
          h("span", { class: "simple-next__foot" }, [
            h("span", { class: "simple-next__code" }, [
              t("booking.bookingNumber") + " ",
              h("strong", { class: "mono" }, appointment.number),
            ]),
            h("span", { html: icons.svg("chevron-right", { size: 24, className: "icon-dir" }) }),
          ]),
        ])
      );
    }

    const options = h("div", { class: "simple-options" }, [
      optionCard({
        icon: "calendar-plus",
        title: t("simple.book"),
        onClick: function () {
          router.go("/simple/service");
        },
      }),
      optionCard({
        icon: "calendar",
        title: t("simple.appointments"),
        href: "#/appointments",
      }),
      optionCard({
        icon: "phone",
        title: t("simple.call"),
        onClick: openCallSheet,
      }),
    ]);
    wrap.appendChild(options);

    const canSpeak =
      "speechSynthesis" in window && typeof window.SpeechSynthesisUtterance !== "undefined";
    if (canSpeak) {
      let speaking = false;
      const label = h("span", {}, t("simple.readAloud"));
      const button = h("button", { class: "simple-voice", type: "button", "aria-pressed": "false" }, [
        h("span", { class: "simple-voice__icon", html: icons.svg("volume", { size: 26 }) }),
        label,
      ]);
      function update() {
        button.setAttribute("aria-pressed", speaking ? "true" : "false");
        label.textContent = speaking ? t("simple.stopReading") : t("simple.readAloud");
      }
      button.addEventListener("click", function () {
        if (speaking) {
          util.stopSpeaking();
          speaking = false;
        } else {
          const script = [
            t("simple.greeting"),
            t("simple.prompt"),
            t("simple.book"),
            t("simple.appointments"),
            t("simple.call"),
          ].join(". ");
          speaking = util.speak(script, Mawid.i18n.lang);
        }
        update();
      });
      wrap.appendChild(button);
    }
    wrap.appendChild(h("p", { class: "simple-note" }, t("simple.voiceNote")));

    root.appendChild(wrap);
  }

  /* --- Step 1: service ----------------------------------------------------- */
  function chooseService(serviceId) {
    const draft = currentDraft();
    const patch = { serviceId: serviceId };
    if (draft.serviceId !== serviceId) {
      patch.date = null;
      patch.time = null;
    }
    const branch = draft.branchId ? scheduling.branchById(draft.branchId) : null;
    if (branch && branch.services.indexOf(serviceId) === -1) {
      patch.branchId = null;
    }
    store.setDraft(patch);
    router.go("/simple/branch");
  }

  function renderServiceStep(root) {
    const draft = currentDraft();
    const wrap = h("div", { class: "simple-step" }, [
      stepHead(1, "/simple", t("simple.stepService")),
      h("p", { class: "simple-sub" }, t("simple.chooseService")),
    ]);
    const list = h("div", { class: "simple-options" });
    data.SERVICES.forEach(function (service) {
      list.appendChild(
        optionCard({
          icon: service.icon,
          title: t("service.names." + service.id),
          meta:
            t("service.duration", { n: service.duration }) +
            " · " +
            t("service.desc." + service.id),
          selected: draft.serviceId === service.id,
          onClick: function () {
            chooseService(service.id);
          },
        })
      );
    });
    wrap.appendChild(list);
    root.appendChild(wrap);
  }

  /* --- Step 2: branch ------------------------------------------------------ */
  function chooseBranch(branchId) {
    const draft = currentDraft();
    const patch = { branchId: branchId };
    if (draft.branchId !== branchId) {
      patch.date = null;
      patch.time = null;
    }
    store.setDraft(patch);
    router.go("/simple/time");
  }

  function renderBranchStep(root) {
    const draft = currentDraft();
    const service = scheduling.serviceById(draft.serviceId);
    const wrap = h("div", { class: "simple-step" }, [
      stepHead(2, "/simple/service", t("simple.stepBranch")),
    ]);
    if (service) {
      wrap.appendChild(
        contextChips([{ icon: service.icon, label: t("service.names." + service.id) }])
      );
    }
    const branches = data.BRANCHES.filter(function (branch) {
      return branch.services.indexOf(draft.serviceId) > -1;
    })
      .slice()
      .sort(function (a, b) {
        return a.distanceKm - b.distanceKm;
      });
    const list = h("div", { class: "simple-options" });
    branches.forEach(function (branch) {
      list.appendChild(
        optionCard({
          icon: "pin",
          title: Mawid.i18n.branch(branch.id, "name"),
          meta:
            Mawid.i18n.branch(branch.id, "address") +
            " · " +
            t("branch.distance", { km: util.formatNumber(branch.distanceKm, Mawid.i18n.lang) }),
          selected: draft.branchId === branch.id,
          onClick: function () {
            chooseBranch(branch.id);
          },
        })
      );
    });
    wrap.appendChild(list);
    root.appendChild(wrap);
  }

  /* --- Step 3: time -------------------------------------------------------- */
  function renderTimeStep(root) {
    const draft = currentDraft();
    const service = scheduling.serviceById(draft.serviceId);
    const branch = scheduling.branchById(draft.branchId);
    const days = ui.daysFrom(util.todayISO(), 3);

    let chosenDate = draft.date && days.indexOf(draft.date) > -1 ? draft.date : null;
    if (!chosenDate) {
      chosenDate =
        days.find(function (iso) {
          return !ui.dayInfoFor(iso).closed;
        }) || days[0];
    }

    const wrap = h("div", { class: "simple-step" }, [
      stepHead(3, "/simple/branch", t("simple.stepTime")),
    ]);
    wrap.appendChild(
      contextChips([
        service ? { icon: service.icon, label: t("service.names." + service.id) } : null,
        branch ? { icon: "pin", label: Mawid.i18n.branch(branch.id, "short") } : null,
      ])
    );

    const host = h("div", { class: "simple-time" });
    wrap.appendChild(host);
    root.appendChild(wrap);

    function paint() {
      util.clear(host);
      const current = currentDraft();
      const selectedTime = current.date === chosenDate ? current.time : null;
      const result = scheduling.slotsFor({
        branchId: current.branchId,
        serviceId: current.serviceId,
        iso: chosenDate,
        opts: {
          ramadanPreview: store.get().ramadanPreview,
          slotMinutes: store.get().settings.slotMinutes,
        },
      });
      const open = result.slots.filter(function (slot) {
        return slot.status === "open";
      });
      const visible = open.slice(0, 6);

      host.appendChild(h("p", { class: "simple-sub" }, t("simple.chooseDay")));
      const dayRow = h("div", { class: "simple-day-row", role: "group" });
      days.forEach(function (iso) {
        const info = ui.dayInfoFor(iso);
        const selected = iso === chosenDate;
        dayRow.appendChild(
          h(
            "button",
            {
              class: "simple-day",
              type: "button",
              disabled: info.closed,
              "aria-pressed": selected ? "true" : "false",
              "aria-label":
                util.longDate(iso, Mawid.i18n.lang) +
                (info.closed ? " — " + t(info.closedKey) : ""),
              onclick: function () {
                if (info.closed) return;
                chosenDate = iso;
                store.setDraft({ date: iso, time: null });
                paint();
              },
            },
            [
              h("span", { class: "simple-day__weekday" }, util.weekdayShort(iso, Mawid.i18n.lang)),
              h("span", { class: "simple-day__num num" }, String(util.fromISO(iso).getDate())),
              h("span", { class: "simple-day__month" }, util.monthShort(iso, Mawid.i18n.lang)),
              h("span", { class: "simple-day__flag" }, iso === util.todayISO() ? t("common.today") : ""),
            ]
          )
        );
      });
      host.appendChild(dayRow);

      host.appendChild(h("p", { class: "simple-sub" }, t("simple.chooseTime")));
      if (!open.length) {
        host.appendChild(h("p", { class: "simple-empty" }, t("simple.noSlots")));
        return;
      }
      const grid = h("div", { class: "simple-slot-grid" });
      visible.forEach(function (slot) {
        grid.appendChild(
          h(
            "button",
            {
              class: "simple-slot" + (selectedTime === slot.time ? " is-selected" : ""),
              type: "button",
              "aria-pressed": selectedTime === slot.time ? "true" : "false",
              onclick: function () {
                store.setDraft({ date: chosenDate, time: slot.time });
                router.go("/simple/person");
              },
            },
            [h("span", { class: "num" }, slot.time)]
          )
        );
      });
      host.appendChild(grid);
    }

    paint();
  }

  /* --- Step 4: person ------------------------------------------------------ */
  function renderPersonStep(root) {
    const draft = currentDraft();
    const service = scheduling.serviceById(draft.serviceId);
    const branch = scheduling.branchById(draft.branchId);

    const wrap = h("div", { class: "simple-step" }, [
      stepHead(4, "/simple/time", t("simple.stepPerson")),
    ]);
    wrap.appendChild(
      contextChips([
        service ? { icon: service.icon, label: t("service.names." + service.id) } : null,
        branch ? { icon: "pin", label: Mawid.i18n.branch(branch.id, "short") } : null,
        draft.date
          ? {
              icon: "clock",
              label: util.longDate(draft.date, Mawid.i18n.lang) + " · " + draft.time,
            }
          : null,
      ])
    );

    const nameInput = h("input", {
      class: "input simple-input",
      id: "simple-name",
      type: "text",
      autocomplete: "name",
      required: true,
      "aria-required": "true",
      value: draft.name || "",
    });
    const nameError = h("p", { class: "simple-error", id: "simple-name-error", role: "alert" }, [
      h("span", { html: icons.svg("alert", { size: 22 }) }),
      h("span", {}, t("booking.nameError")),
    ]);
    nameError.hidden = true;

    const phoneInput = h("input", {
      class: "input simple-input ltr-nums",
      id: "simple-phone",
      type: "tel",
      inputmode: "tel",
      autocomplete: "tel",
      required: true,
      "aria-required": "true",
      "aria-describedby": "simple-phone-hint",
      dir: "ltr",
      value: draft.phone || "",
    });
    const phoneError = h("p", { class: "simple-error", id: "simple-phone-error", role: "alert" }, [
      h("span", { html: icons.svg("alert", { size: 22 }) }),
      h("span", {}, t("booking.phoneError")),
    ]);
    phoneError.hidden = true;

    const submit = h(
      "button",
      { class: "btn btn-primary btn--block btn--lg", type: "submit" },
      t("simple.confirm")
    );

    nameInput.addEventListener("input", function () {
      if (nameInput.value.trim()) {
        nameError.hidden = true;
        nameInput.setAttribute("aria-invalid", "false");
        nameInput.removeAttribute("aria-describedby");
      }
    });
    phoneInput.addEventListener("input", function () {
      if (ui.isValidDzPhone(phoneInput.value)) {
        phoneError.hidden = true;
        phoneInput.setAttribute("aria-invalid", "false");
        phoneInput.setAttribute("aria-describedby", "simple-phone-hint");
      }
    });

    const form = h("form", { class: "simple-form", novalidate: true }, [
      h("div", { class: "simple-field" }, [
        h("label", { class: "simple-field__label", for: "simple-name" }, t("simple.nameLabel")),
        nameInput,
        nameError,
      ]),
      h("div", { class: "simple-field" }, [
        h("label", { class: "simple-field__label", for: "simple-phone" }, t("simple.phoneLabel")),
        phoneInput,
        h("span", { class: "field__hint", id: "simple-phone-hint" }, t("simple.phoneHint")),
        phoneError,
      ]),
      submit,
    ]);

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      const nameValue = nameInput.value.trim();
      const phoneValue = phoneInput.value.trim();
      const nameOk = nameValue.length > 0;
      const phoneOk = ui.isValidDzPhone(phoneValue);

      nameError.hidden = nameOk;
      nameInput.setAttribute("aria-invalid", nameOk ? "false" : "true");
      if (nameOk) nameInput.removeAttribute("aria-describedby");
      else nameInput.setAttribute("aria-describedby", "simple-name-error");

      phoneError.hidden = phoneOk;
      phoneInput.setAttribute("aria-invalid", phoneOk ? "false" : "true");
      phoneInput.setAttribute(
        "aria-describedby",
        phoneOk ? "simple-phone-hint" : "simple-phone-hint simple-phone-error"
      );

      if (!nameOk || !phoneOk) {
        const first = !nameOk ? nameInput : phoneInput;
        first.focus();
        first.scrollIntoView({ block: "center", behavior: "smooth" });
        return;
      }

      store.setDraft({
        name: nameValue,
        phone: phoneValue,
        forSelf: true,
        guestName: "",
        note: "",
        priority: null,
      });
      const appointment = store.addAppointment(store.get().draft);
      resultId = appointment.id;
      submit.disabled = true;
      router.go("/simple/done");
    });

    wrap.appendChild(form);
    root.appendChild(wrap);
  }

  /* --- Done ---------------------------------------------------------------- */
  function renderDone(root) {
    const appointment = resultAppointment();
    if (!appointment) {
      router.replace("/simple");
      return;
    }
    const wrap = h("div", { class: "simple-done" }, [
      h("span", { class: "simple-done__art", html: icons.svg("check-circle", { size: 52 }) }),
      h("h1", { class: "simple-done__title" }, t("simple.doneTitle")),
      h("p", { class: "simple-done__body" }, t("simple.doneBody")),
    ]);

    const ticket = h("div", { class: "simple-ticket" }, [
      h("span", { class: "simple-ticket__label" }, t("booking.bookingNumber")),
      h("strong", { class: "simple-ticket__number mono" }, appointment.number),
      h("p", { class: "simple-ticket__line" }, t("service.names." + appointment.serviceId)),
      h(
        "p",
        { class: "simple-ticket__line" },
        Mawid.i18n.branch(appointment.branchId, "name")
      ),
      h("p", { class: "simple-ticket__when" }, [
        h("span", { html: icons.svg("calendar", { size: 22 }) }),
        h("span", {}, util.longDate(appointment.date, Mawid.i18n.lang)),
        h("span", { "aria-hidden": "true" }, "·"),
        h("strong", { class: "num" }, appointment.time),
      ]),
    ]);
    if (appointment.priority) {
      ticket.appendChild(
        h("p", { class: "simple-ticket__line" }, [
          h("span", { class: "chip chip--accent" }, t("booking.priorityApplied")),
        ])
      );
    }
    wrap.appendChild(ticket);

    wrap.appendChild(
      h("a", { class: "btn btn-primary btn--block btn--lg", href: "#/home" }, t("simple.backHome"))
    );
    wrap.appendChild(h("p", { class: "simple-note" }, t("simple.needHelp")));
    root.appendChild(wrap);
  }

  Mawid.views.simple = {
    render: function (root, params) {
      root.classList.add("view-simple");
      Mawid.shell.setLayout({ header: "brand", tabs: false, footer: false });
      Mawid.shell.applySimple(true);

      const options = params || {};
      const known = ["service", "branch", "time", "person", "done"].indexOf(options.step) > -1;
      const step = known ? options.step : "hub";

      if (step !== "hub") {
        const target = entryTarget(step);
        if (target) {
          router.replace(target === "hub" ? "/simple" : "/simple/" + target);
          return;
        }
      }

      switch (step) {
        case "service":
          renderServiceStep(root);
          break;
        case "branch":
          renderBranchStep(root);
          break;
        case "time":
          renderTimeStep(root);
          break;
        case "person":
          renderPersonStep(root);
          break;
        case "done":
          renderDone(root);
          break;
        default:
          renderHub(root);
          break;
      }
    },
    destroy: function () {
      util.stopSpeaking();
      Mawid.shell.applySimple(false);
      const hash = String(window.location.hash || "");
      if (hash.indexOf("/simple/done") === -1) {
        resultId = null;
      }
    },
  };
})((window.Mawid = window.Mawid || {}));
