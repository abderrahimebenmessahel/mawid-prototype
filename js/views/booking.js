/* ==========================================================================
   Booking wizard — branch → service → time → details → confirmation.
   Answers live in store.draft so Back never loses a selection.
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

  const STEPS = ["branch", "service", "time", "details", "confirm"];
  const TOTAL = STEPS.length;

  let branchSeen = false;
  let skeletonTimer = null;
  let resultId = null;
  let toastId = null;

  function currentDraft() {
    return store.get().draft || {};
  }

  function resultAppointment() {
    return resultId ? store.appointmentById(resultId) : null;
  }

  function completeDraft(draft) {
    return !!(
      draft &&
      draft.branchId &&
      draft.serviceId &&
      draft.date &&
      draft.time &&
      String(draft.name || "").trim() &&
      ui.isValidDzPhone(draft.phone)
    );
  }

  function matchesDraft(appointment, draft) {
    return (
      appointment &&
      appointment.branchId === draft.branchId &&
      appointment.serviceId === draft.serviceId &&
      appointment.date === draft.date &&
      appointment.time === draft.time
    );
  }

  /** First step that is missing, or null when the step can render. */
  function entryTarget(step) {
    if (step === "branch") return null;
    if (step === "confirm") {
      return completeDraft(currentDraft()) || resultAppointment() ? null : "branch";
    }
    const draft = currentDraft();
    if (!draft.branchId || !scheduling.branchById(draft.branchId)) return "branch";
    if (step === "service") return null;
    if (!draft.serviceId || !scheduling.serviceById(draft.serviceId)) return "service";
    if (step === "time") return null;
    if (!draft.date || !draft.time) return "time";
    if (step === "details") return null;
    return null;
  }

  function wizardHead(step) {
    const index = STEPS.indexOf(step) + 1;
    const previous = index === 1 ? "/home" : "/book/" + STEPS[index - 2];
    return h("header", { class: "wizard-head" }, [
      h("div", { class: "wizard-head__top" }, [
        h("button", {
          class: "icon-btn wizard-head__back",
          type: "button",
          "aria-label": t("a11y.back"),
          html: icons.svg("arrow-left", { size: 22, className: "icon-dir" }),
          onclick: function () {
            router.go(previous);
          },
        }),
        h("div", { class: "wizard-head__titles" }, [
          h("span", { class: "wizard-head__step" }, t("booking.stepOf", { current: index, total: TOTAL })),
          step === "confirm" ? null : h("h1", { class: "wizard-head__title" }, t("booking.titles." + step)),
        ]),
        h("button", {
          class: "icon-btn wizard-head__exit",
          type: "button",
          "aria-label": t("booking.exit"),
          title: t("booking.exit"),
          html: icons.svg("x", { size: 20 }),
          onclick: function () {
            store.clearDraft();
            resultId = null;
            toastId = null;
            router.go("/home");
          },
        }),
      ]),
      step === "confirm" ? null : h("p", { class: "wizard-head__sub" }, t("booking.subs." + step)),
      h("div", { class: "wizard-head__progress" }, [
        ui.stepper({ current: index, total: TOTAL }),
      ]),
    ]);
  }

  /* --- Step 1: branch ------------------------------------------------------ */
  function normalise(value) {
    return String(value || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
      .replace(/[أإآٱ]/g, "ا")
      .replace(/ى/g, "ي")
      .replace(/ة/g, "ه")
      .replace(/\s+/g, " ")
      .trim();
  }

  /** Search both the Arabic and the French display copy. */
  function bilingualBranchText(branch) {
    const original = Mawid.i18n.lang;
    const fields = ["name", "address", "wilaya", "commune", "short"];
    const parts = [branch.id, branch.phone || "", String(branch.distanceKm)];
    try {
      ["ar", "fr"].forEach(function (lang) {
        Mawid.i18n.setLang(lang, { announce: false });
        fields.forEach(function (field) {
          parts.push(Mawid.i18n.branch(branch.id, field));
        });
      });
    } finally {
      Mawid.i18n.setLang(original, { announce: false });
    }
    return normalise(parts.join(" "));
  }

  function branchRow(branch, selected, suggested) {
    const row = h("div", { class: "branch-row" });
    if (suggested) {
      row.appendChild(
        h("div", { class: "branch-row__flag" }, [
          h("span", { class: "chip chip--accent" }, t("branch.suggested")),
        ])
      );
    }
    row.appendChild(
      ui.branchChoice(branch, {
        selected: selected,
        onSelect: function () {
          chooseBranch(branch.id);
        },
      })
    );
    return row;
  }

  function chooseBranch(branchId) {
    const branch = scheduling.branchById(branchId);
    if (!branch) return;
    const draft = currentDraft();
    const patch = { branchId: branchId };
    if (draft.branchId !== branchId) {
      patch.serviceId = null;
      patch.date = null;
      patch.time = null;
    } else if (draft.serviceId && branch.services.indexOf(draft.serviceId) === -1) {
      patch.serviceId = null;
      patch.date = null;
      patch.time = null;
    }
    store.setDraft(patch);
    router.go("/book/service");
  }

  function renderBranch(body) {
    const draft = currentDraft();
    if (!draft.branchId) {
      store.setDraft({ branchId: "b1" });
    }

    const branches = data.BRANCHES.slice().sort(function (a, b) {
      return a.distanceKm - b.distanceKm;
    });
    const nearestId = branches[0].id;
    const haystacks = {};
    branches.forEach(function (branch) {
      haystacks[branch.id] = bilingualBranchText(branch);
    });

    const input = h("input", {
      class: "input search-input",
      id: "booking-branch-search",
      type: "search",
      autocomplete: "off",
      placeholder: t("branch.searchPlaceholder"),
      "aria-label": t("branch.searchLabel"),
    });

    body.appendChild(
      h("div", { class: "search-field" }, [
        h("label", { class: "visually-hidden", for: "booking-branch-search" }, t("branch.searchLabel")),
        h("span", { class: "search-field__icon", html: icons.svg("search", { size: 20 }) }),
        input,
      ])
    );

    const countLine = h("p", { class: "small muted branch-count" });
    body.appendChild(countLine);

    const list = h("div", { class: "branch-list stack stack--sm", "aria-busy": "true" });
    body.appendChild(list);

    function paint() {
      const query = normalise(input.value);
      const tokens = query ? query.split(" ").filter(Boolean) : [];
      const matches = branches.filter(function (branch) {
        if (!tokens.length) return true;
        const hay = haystacks[branch.id];
        return tokens.every(function (token) {
          return hay.indexOf(token) > -1;
        });
      });
      const selectedId = (store.get().draft || {}).branchId;

      list.setAttribute("aria-busy", "false");
      util.clear(list);
      countLine.textContent =
        query || matches.length !== branches.length
          ? t("branch.resultsCount", { count: matches.length })
          : "";

      if (!matches.length) {
        list.appendChild(
          ui.empty({
            icon: "pin",
            title: t("branch.noResults"),
            body: t("branch.noResultsHint"),
          })
        );
        return;
      }

      matches.forEach(function (branch) {
        list.appendChild(branchRow(branch, branch.id === selectedId, branch.id === nearestId));
      });
    }

    input.addEventListener("input", function () {
      if (skeletonTimer) {
        clearTimeout(skeletonTimer);
        skeletonTimer = null;
      }
      branchSeen = true;
      paint();
    });

    if (!branchSeen) {
      list.appendChild(Mawid.shell.skeleton(3, "card"));
      list.appendChild(h("span", { class: "visually-hidden" }, t("common.loading")));
      skeletonTimer = setTimeout(function () {
        skeletonTimer = null;
        branchSeen = true;
        paint();
      }, 200);
    } else {
      paint();
    }
  }

  /* --- Step 2: service ----------------------------------------------------- */
  function contextLine(items) {
    const row = h("div", { class: "wizard-context" });
    items.forEach(function (item, index) {
      if (index > 0) {
        row.appendChild(h("span", { class: "wizard-context__dot", "aria-hidden": "true" }, "·"));
      }
      row.appendChild(
        h("span", { class: "wizard-context__item" }, [
          h("span", { class: "wizard-context__icon", html: icons.svg(item.icon, { size: 16 }) }),
          h("span", {}, item.label),
        ])
      );
      if (item.href) {
        row.appendChild(
          h("a", { class: "wizard-context__change", href: "#" + item.href }, item.changeLabel || t("common.change"))
        );
      }
    });
    return row;
  }

  function renderService(body) {
    const draft = currentDraft();
    const branch = scheduling.branchById(draft.branchId);
    if (!branch) return;
    body.appendChild(
      contextLine([
        {
          icon: "pin",
          label: Mawid.i18n.branch(branch.id, "name"),
          href: "/book/branch",
          changeLabel: t("booking.changeBranch"),
        },
      ])
    );

    const offered = branch.services
      .map(function (id) {
        return scheduling.serviceById(id);
      })
      .filter(Boolean);

    if (offered.length < data.SERVICES.length) {
      body.appendChild(
        ui.notice({
          tone: "brand",
          icon: "info",
          body: t("service.unavailableHint"),
        })
      );
    }

    const grid = h("div", { class: "service-grid service-grid--after-note" });
    offered.forEach(function (service) {
      grid.appendChild(
        ui.serviceChoice(service, {
          variant: "grid",
          selected: draft.serviceId === service.id,
          onSelect: function () {
            const current = currentDraft();
            const patch = { serviceId: service.id };
            if (current.serviceId !== service.id) {
              patch.date = null;
              patch.time = null;
            }
            store.setDraft(patch);
            router.go("/book/time");
          },
        })
      );
    });
    body.appendChild(grid);
  }

  /* --- Step 3: time -------------------------------------------------------- */
  function legend() {
    return h("div", { class: "legend" }, [
      h("span", { class: "legend__item" }, [
        h("span", { class: "legend__swatch legend__swatch--open", "aria-hidden": "true" }),
        t("booking.legendOpen"),
      ]),
      h("span", { class: "legend__item" }, [
        h("span", { class: "legend__swatch legend__swatch--full", "aria-hidden": "true" }),
        t("booking.legendFull"),
      ]),
      h("span", { class: "legend__item" }, [
        h("span", { class: "legend__swatch legend__swatch--closed", "aria-hidden": "true" }),
        t("booking.legendClosed"),
      ]),
    ]);
  }

  /* Local day strip so closed flags use booking.closedShort (i18n.js has no
     common.closedShort, which the shared helper references). */
  function dayStrip(options) {
    const wrap = h("div", {
      class: "day-strip",
      role: "group",
      "aria-label": t("booking.dateLabel"),
    });
    const scroller = h("div", { class: "day-strip__scroll" });
    options.days.forEach(function (iso) {
      const info = ui.dayInfoFor(iso);
      const selected = options.selected === iso;
      const isToday = iso === util.todayISO();
      const flag = isToday
        ? t("common.today")
        : info.holiday || info.closed
          ? t("booking.closedShort")
          : "";
      const button = h(
        "button",
        {
          class:
            "day" +
            (selected ? " is-selected" : "") +
            (info.closed ? " is-closed" : "") +
            (info.holiday ? " is-holiday" : ""),
          type: "button",
          disabled: info.closed,
          "aria-pressed": selected ? "true" : "false",
          "aria-label":
            util.longDate(iso, Mawid.i18n.lang) +
            (info.closed ? " — " + t(info.closedKey) : "") +
            (info.holiday ? " — " + t(info.holiday.nameKey) : ""),
          onclick: function () {
            if (options.onSelect) options.onSelect(iso);
          },
        },
        [
          h("span", { class: "day__weekday" }, util.weekdayShort(iso, Mawid.i18n.lang)),
          h("span", { class: "day__num num" }, String(util.fromISO(iso).getDate())),
          h("span", { class: "day__month" }, util.monthShort(iso, Mawid.i18n.lang)),
          h("span", { class: "day__flag", "aria-hidden": "true" }, flag),
        ]
      );
      scroller.appendChild(button);
      if (selected) {
        setTimeout(function () {
          button.scrollIntoView({ inline: "center", block: "nearest", behavior: "auto" });
        }, 20);
      }
    });
    wrap.appendChild(scroller);
    return wrap;
  }

  function slotOptions() {
    const state = store.get();
    return {
      ramadanPreview: state.ramadanPreview,
      slotMinutes: state.settings.slotMinutes,
    };
  }

  function upcomingHoliday(days) {
    for (let i = 0; i < Math.min(days.length, 7); i += 1) {
      const info = ui.dayInfoFor(days[i]);
      if (info.holiday) return info;
    }
    return null;
  }

  function renderTime(body) {
    const draft = currentDraft();
    const branch = scheduling.branchById(draft.branchId);
    const service = scheduling.serviceById(draft.serviceId);
    if (!branch || !service) return;

    function paint() {
      util.clear(body);
      build();
    }

    function build() {
      const current = currentDraft();
      const days = ui.daysFrom(util.todayISO(), 30);
      let selectedDate =
        current.date && days.indexOf(current.date) > -1 ? current.date : null;
      if (!selectedDate) {
        selectedDate =
          days.find(function (iso) {
            return !ui.dayInfoFor(iso).closed;
          }) || days[0];
      }
      const selectedInfo = ui.dayInfoFor(selectedDate);
      const selectedTime = current.date === selectedDate ? current.time : null;
      const result = scheduling.slotsFor({
        branchId: current.branchId,
        serviceId: current.serviceId,
        iso: selectedDate,
        opts: slotOptions(),
      });
      const slots = result.slots;
      const openCount = slots.filter(function (slot) {
        return slot.status === "open";
      }).length;
      const selectedSlot = slots.find(function (slot) {
        return slot.time === selectedTime && slot.status === "open";
      });

      body.appendChild(
        contextLine([
          {
            icon: "pin",
            label: Mawid.i18n.branch(current.branchId, "name"),
            href: "/book/branch",
            changeLabel: t("booking.changeBranch"),
          },
          {
            icon: service.icon,
            label: t("service.names." + service.id),
          },
        ])
      );

      if (store.get().ramadanPreview) {
        body.appendChild(
          ui.notice({
            tone: "brand",
            icon: "clock",
            body: t("booking.ramadanBanner"),
          })
        );
      }

      if (selectedInfo.closed) {
        body.appendChild(
          ui.notice({
            tone: "warn",
            icon: "alert",
            body: selectedInfo.holiday
              ? t("booking.holidayBanner", {
                  name: t(selectedInfo.holiday.nameKey),
                })
              : t("schedule.weekendClosed"),
          })
        );
      } else {
        const holiday = upcomingHoliday(days);
        if (holiday) {
          body.appendChild(
            ui.notice({
              tone: "accent",
              icon: "calendar",
              body:
                t("booking.holidayBanner", { name: t(holiday.holiday.nameKey) }) +
                " · " +
                util.longDate(holiday.iso, Mawid.i18n.lang),
            })
          );
        }
      }

      body.appendChild(
        h("div", { class: "time-toolbar" }, [
          h("span", { class: "small muted" }, t("booking.dateHint")),
          h(
            "button",
            {
              class: "btn btn-secondary btn--sm time-toolbar__earliest",
              type: "button",
              onclick: function () {
                const found = scheduling.earliest({
                  branchId: current.branchId,
                  serviceId: current.serviceId,
                  opts: slotOptions(),
                });
                if (!found) {
                  Mawid.shell.toast(t("booking.earliestNone"), { tone: "warn", icon: "alert" });
                  return;
                }
                store.setDraft({ date: found.iso, time: found.time });
                paint();
                Mawid.shell.toast(
                  t("booking.earliestFound", {
                    date: util.longDate(found.iso, Mawid.i18n.lang),
                    time: found.time,
                  }),
                  { tone: "ok", icon: "check" }
                );
              },
            },
            [
              h("span", { html: icons.svg("clock-fast", { size: 18 }) }),
              h("span", {}, t("booking.earliest")),
            ]
          ),
        ])
      );

      body.appendChild(
        dayStrip({
          days: days,
          selected: selectedDate,
          onSelect: function (iso) {
            if (ui.dayInfoFor(iso).closed) return;
            const latest = currentDraft();
            store.setDraft({
              date: iso,
              time: latest.date === iso ? latest.time : null,
            });
            paint();
          },
        })
      );

      body.appendChild(
        h("div", { class: "slots-head" }, [
          h("h2", {}, util.longDate(selectedDate, Mawid.i18n.lang)),
          h("span", { class: "chip chip--outline num" }, t("booking.slotsCount", { count: openCount })),
        ])
      );

      body.appendChild(
        ui.slotGrid({
          slots: slots,
          selected: selectedSlot ? selectedSlot.time : null,
          onSelect: function (time) {
            store.setDraft({ date: selectedDate, time: time });
            paint();
          },
        })
      );

      if (slots.length && !openCount) {
        body.appendChild(
          h("div", { class: "mt-4" }, [
            ui.notice({
              tone: "warn",
              icon: "alert",
              title: t("booking.noSlots"),
              body: t("booking.noSlotsHint"),
            }),
          ])
        );
      }

      body.appendChild(h("div", { class: "mt-4" }, [legend()]));

      body.appendChild(
        h("div", { class: "wizard-actions" }, [
          h(
            "button",
            {
              class: "btn btn-primary btn--block btn--lg",
              type: "button",
              disabled: !selectedSlot,
              onclick: function () {
                const latest = currentDraft();
                if (!latest.date || !latest.time) return;
                router.go("/book/details");
              },
            },
            t("common.continue")
          ),
        ])
      );
    }

    build();
  }

  /* --- Step 4: details ----------------------------------------------------- */
  function renderDetails(body) {
    const draft = currentDraft();
    const branch = scheduling.branchById(draft.branchId);
    const service = scheduling.serviceById(draft.serviceId);
    if (!branch || !service) return;

    body.appendChild(
      contextLine([
        { icon: "pin", label: Mawid.i18n.branch(branch.id, "name") },
        { icon: service.icon, label: t("service.names." + service.id) },
        { icon: "clock", label: util.longDate(draft.date, Mawid.i18n.lang) + " · " + draft.time },
      ])
    );

    const nameInput = h("input", {
      class: "input",
      id: "booking-name",
      name: "name",
      type: "text",
      autocomplete: "name",
      required: true,
      "aria-required": "true",
      value: draft.name || "",
      placeholder: t("booking.namePlaceholder"),
    });
    const nameError = ui.formError("booking-name-error", t("booking.nameError"));
    nameError.hidden = true;

    const phoneInput = h("input", {
      class: "input ltr-nums",
      id: "booking-phone",
      name: "phone",
      type: "tel",
      inputmode: "tel",
      autocomplete: "tel",
      required: true,
      "aria-required": "true",
      "aria-describedby": "booking-phone-hint",
      dir: "ltr",
      value: draft.phone || "",
      placeholder: t("booking.phonePlaceholder"),
    });
    const phoneError = ui.formError("booking-phone-error", t("booking.phoneError"));
    phoneError.hidden = true;

    const guestInput = h("input", {
      class: "input",
      id: "booking-guest-name",
      name: "guestName",
      type: "text",
      autocomplete: "off",
      value: draft.guestName || "",
      placeholder: t("booking.guestPlaceholder"),
    });
    const guestField = h("div", { class: "field form__full guest-field" }, [
      h("label", { class: "field__label", for: "booking-guest-name" }, t("booking.guestName")),
      guestInput,
    ]);
    guestField.hidden = draft.forSelf !== false;

    const guestToggle = h("input", {
      id: "booking-for-someone",
      type: "checkbox",
      checked: draft.forSelf === false,
      onchange: function (event) {
        const checked = event.currentTarget.checked;
        guestField.hidden = !checked;
        persist();
        if (checked) guestInput.focus();
      },
    });

    const noteInput = h("textarea", {
      class: "textarea",
      id: "booking-note",
      name: "note",
      maxlength: "280",
      placeholder: t("booking.notePlaceholder"),
      "aria-describedby": "booking-note-hint",
    });
    noteInput.value = draft.note || "";

    function persist() {
      store.setDraft({
        name: nameInput.value,
        phone: phoneInput.value,
        forSelf: !guestToggle.checked,
        guestName: guestToggle.checked ? guestInput.value : "",
        note: noteInput.value,
      });
      if (nameInput.value.trim()) {
        nameError.hidden = true;
        nameInput.setAttribute("aria-invalid", "false");
        nameInput.removeAttribute("aria-describedby");
      }
      if (ui.isValidDzPhone(phoneInput.value)) {
        phoneError.hidden = true;
        phoneInput.setAttribute("aria-invalid", "false");
        phoneInput.setAttribute("aria-describedby", "booking-phone-hint");
      }
    }

    nameInput.addEventListener("input", persist);
    phoneInput.addEventListener("input", persist);
    guestInput.addEventListener("input", persist);
    noteInput.addEventListener("input", persist);

    const priorityHost = h("div", { class: "priority-host" });
    function paintPriority() {
      const selected = currentDraft().priority || null;
      util.clear(priorityHost);
      priorityHost.appendChild(
        ui.priorityOptions(selected, function (key) {
          store.setDraft({ priority: key });
          paintPriority();
        })
      );
    }
    paintPriority();

    const form = h("form", { class: "form form--two details-form", novalidate: true }, [
      h("div", { class: "field" }, [
        h("label", { class: "field__label", for: "booking-name" }, [
          t("booking.nameLabel"),
          h("span", { class: "field__req", "aria-hidden": "true" }, " *"),
        ]),
        nameInput,
        nameError,
      ]),
      h("div", { class: "field" }, [
        h("label", { class: "field__label", for: "booking-phone" }, [
          t("booking.phoneLabel"),
          h("span", { class: "field__req", "aria-hidden": "true" }, " *"),
        ]),
        phoneInput,
        h("span", { class: "field__hint", id: "booking-phone-hint" }, t("booking.phoneHint")),
        phoneError,
      ]),
      h("div", { class: "switch-field form__full" }, [
        h("label", { class: "switch", for: "booking-for-someone" }, [
          h("span", { class: "switch__text" }, [
            h("span", { class: "switch__title" }, t("booking.forSomeone")),
            h("span", { class: "switch__sub" }, t("booking.forSomeoneHint")),
          ]),
          guestToggle,
          h("span", { class: "switch__track", "aria-hidden": "true" }),
        ]),
      ]),
      guestField,
      h("div", { class: "form__full priority-field" }, [
        h("p", { class: "field__label" }, t("booking.priorityTitle")),
        h("p", { class: "field__hint priority-field__hint" }, t("booking.priorityHint")),
        priorityHost,
        h("div", { class: "mt-3" }, [
          ui.notice({
            tone: "accent",
            icon: "accessibility",
            body: t("booking.priorityNotice"),
          }),
        ]),
      ]),
      h("div", { class: "field form__full" }, [
        h("label", { class: "field__label", for: "booking-note" }, [
          t("booking.noteLabel"),
          h("span", { class: "field__hint field__hint--inline" }, " (" + t("common.optional") + ")"),
        ]),
        noteInput,
        h("span", { class: "field__hint", id: "booking-note-hint" }, t("booking.noteHint")),
      ]),
      h("div", { class: "form__full" }, [
        h(
          "button",
          { class: "btn btn-primary btn--block btn--lg", type: "submit" },
          t("booking.submit")
        ),
      ]),
    ]);

    function validate(event) {
      if (event) event.preventDefault();
      const nameValue = nameInput.value.trim();
      const phoneValue = phoneInput.value.trim();
      const nameOk = nameValue.length > 0;
      const phoneOk = ui.isValidDzPhone(phoneValue);

      nameError.hidden = nameOk;
      nameInput.setAttribute("aria-invalid", nameOk ? "false" : "true");
      if (nameOk) nameInput.removeAttribute("aria-describedby");
      else nameInput.setAttribute("aria-describedby", "booking-name-error");

      phoneError.hidden = phoneOk;
      phoneInput.setAttribute("aria-invalid", phoneOk ? "false" : "true");
      phoneInput.setAttribute(
        "aria-describedby",
        phoneOk ? "booking-phone-hint" : "booking-phone-hint booking-phone-error"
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
        forSelf: !guestToggle.checked,
        guestName: guestToggle.checked ? guestInput.value.trim() : "",
        note: noteInput.value.trim(),
        priority: currentDraft().priority || null,
      });
      router.go("/book/confirm");
    }

    form.addEventListener("submit", validate);
    body.appendChild(form);
  }

  /* --- Step 5: confirmation ------------------------------------------------ */
  function confirmTicket(appointment) {
    const card = h("div", { class: "ticket confirm-ticket" });
    const stub = h("div", { class: "ticket__stub" });
    stub.appendChild(
      h("div", { class: "row row--between" }, [
        h("span", { class: "eyebrow" }, t("booking.summary")),
        ui.statusPill(appointment.status),
      ])
    );
    stub.appendChild(
      h("div", { class: "ticket__number" }, [
        h("span", { class: "ticket__number-label" }, t("booking.bookingNumber")),
        h("strong", { class: "ticket__num mono" }, appointment.number),
      ])
    );
    stub.appendChild(
      h("h2", { class: "ticket__service" }, t("service.names." + appointment.serviceId))
    );
    stub.appendChild(
      h("p", { class: "ticket__meta" }, Mawid.i18n.branch(appointment.branchId, "name"))
    );
    stub.appendChild(
      h("p", { class: "ticket__when" }, [
        h("span", { html: icons.svg("calendar", { size: 18 }) }),
        h("span", {}, util.longDate(appointment.date, Mawid.i18n.lang)),
        h("span", { class: "ticket__dot", "aria-hidden": "true" }, "·"),
        h("strong", { class: "num" }, appointment.time),
      ])
    );
    stub.appendChild(
      h("div", { class: "ticket__tags" }, [
        h(
          "span",
          { class: "chip" },
          t("service.duration", {
            n: (scheduling.serviceById(appointment.serviceId) || { duration: 20 }).duration,
          })
        ),
        appointment.priority
          ? h("span", { class: "chip chip--accent" }, t("booking.priorityApplied"))
          : null,
      ])
    );
    card.appendChild(stub);
    card.appendChild(
      h("div", { class: "ticket__perf" }, [
        h("span", { class: "ticket__notch-label" }, t("booking.qrHint")),
      ])
    );
    const body = h("div", { class: "ticket__body" });
    body.appendChild(
      ui.qrBlock(
        "MAWID:" +
          appointment.number +
          ":" +
          appointment.branchId +
          ":" +
          appointment.serviceId +
          ":" +
          appointment.date +
          "T" +
          appointment.time,
        { caption: t("booking.arriveEarly") }
      )
    );
    card.appendChild(body);
    return card;
  }

  function documentList(serviceId) {
    const keys = data.DOCUMENTS[serviceId] || [];
    const list = h("ul", { class: "doc-list", role: "list" });
    keys.forEach(function (key) {
      list.appendChild(
        h("li", {}, [
          h("span", { class: "doc-list__check", html: icons.svg("check-circle", { size: 20 }) }),
          h("span", {}, t("documents." + key)),
        ])
      );
    });
    return list;
  }

  function renderConfirm(body) {
    const draft = currentDraft();
    let appointment = null;

    if (completeDraft(draft)) {
      const lastId = store.get().lastBookingId;
      const last = lastId ? store.appointmentById(lastId) : null;
      if (last && matchesDraft(last, draft)) {
        appointment = last;
      } else {
        if (last && last.createdAt) store.removeAppointment(last.id);
        if (resultId && (!last || resultId !== last.id)) {
          const previous = store.appointmentById(resultId);
          if (previous && previous.createdAt) store.removeAppointment(previous.id);
        }
        appointment = store.addAppointment(draft);
      }
      resultId = appointment.id;
    } else {
      appointment = resultAppointment();
    }

    if (!appointment) {
      router.replace("/book/branch");
      return;
    }

    if (toastId !== appointment.id) {
      toastId = appointment.id;
      Mawid.shell.toast(t("booking.smsToast", { phone: appointment.phone }), {
        tone: "ok",
        icon: "message",
      });
    }

    const service = scheduling.serviceById(appointment.serviceId);
    const duration = service ? service.duration : 20;
    const serviceName = t("service.names." + appointment.serviceId);
    const branchName = Mawid.i18n.branch(appointment.branchId, "name");
    const address = Mawid.i18n.branch(appointment.branchId, "address");

    body.appendChild(
      h("div", { class: "success-head" }, [
        h("span", { class: "success-head__art", html: icons.svg("check-circle", { size: 40 }) }),
        h("h2", { class: "success-head__title" }, t("booking.confirmedTitle")),
        h("p", { class: "success-head__sub" }, t("booking.confirmedSub")),
      ])
    );

    const docsBlock = h("section", { class: "docs" }, [
      h("h2", { class: "confirm-heading" }, t("booking.docsTitle")),
      h("p", { class: "small muted docs__sub" }, t("booking.docsSub")),
      documentList(appointment.serviceId),
    ]);

    const actions = h("div", { class: "confirm-actions" }, [
      h("a", { class: "btn btn-primary btn--block btn--lg", href: "#/appointments" }, t("booking.viewAppointments")),
      h(
        "button",
        {
          class: "btn btn-secondary btn--block",
          type: "button",
          onclick: function () {
            Mawid.ics.download(appointment, {
              lang: Mawid.i18n.lang,
              duration: duration,
              serviceName: serviceName,
              branchName: branchName,
              address: address,
            });
          },
        },
        [
          h("span", { html: icons.svg("download", { size: 20 }) }),
          h("span", {}, t("booking.addCalendar")),
        ]
      ),
      h("p", { class: "small muted confirm-actions__hint" }, t("booking.addCalendarHint")),
      h(
        "button",
        {
          class: "btn btn-ghost btn--block",
          type: "button",
          onclick: function () {
            store.clearDraft();
            resultId = null;
            toastId = null;
            router.go("/book/branch");
          },
        },
        [h("span", { html: icons.svg("plus", { size: 20 }) }), h("span", {}, t("booking.bookAnother"))]
      ),
    ]);

    body.appendChild(
      h("div", { class: "confirm-layout" }, [
        h("div", { class: "confirm-col" }, [confirmTicket(appointment)]),
        h("div", { class: "confirm-col" }, [docsBlock, actions]),
      ])
    );
  }

  Mawid.views.booking = {
    render: function (root, params) {
      root.classList.add("view-booking");
      Mawid.shell.setLayout({ header: "brand", tabs: false, footer: false, wide: true });

      const options = params || {};
      const step = STEPS.indexOf(options.step) > -1 ? options.step : null;
      if (!options.step || !step) {
        router.replace("/book/branch");
        return;
      }
      const target = entryTarget(step);
      if (target && target !== step) {
        router.replace("/book/" + target);
        return;
      }

      const wrap = h("div", { class: "wizard" });
      /* The success step is not a review screen: the hero replaces the wizard head. */
      if (step !== "confirm") wrap.appendChild(wizardHead(step));
      const body = h("div", { class: "wizard-body" });
      wrap.appendChild(body);
      root.appendChild(wrap);

      switch (step) {
        case "branch":
          renderBranch(body);
          break;
        case "service":
          renderService(body);
          break;
        case "time":
          renderTime(body);
          break;
        case "details":
          renderDetails(body);
          break;
        case "confirm":
          renderConfirm(body);
          break;
        default:
          break;
      }
    },
    destroy: function () {
      if (skeletonTimer) {
        clearTimeout(skeletonTimer);
        skeletonTimer = null;
      }
      const hash = String(window.location.hash || "");
      if (hash.indexOf("/book/confirm") === -1) {
        resultId = null;
      }
    },
  };
})((window.Mawid = window.Mawid || {}));
