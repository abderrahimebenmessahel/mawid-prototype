/* ==========================================================================
   Account screens — appointments list, appointment ticket, day-of arrival.
   Registers: Mawid.views.appointments / appointmentDetail / arrival.
   ========================================================================== */
(function (Mawid) {
  "use strict";

  const util = Mawid.util;
  const h = util.h;
  const t = function () {
    return Mawid.i18n.t.apply(null, arguments);
  };
  const icons = Mawid.icons;
  const store = Mawid.store;
  const scheduling = Mawid.scheduling;
  const ui = Mawid.ui;

  /* Fake queue: 4 people ahead ≈ 12 minutes, one place every 6 seconds. */
  const QUEUE_COUNTER = 3;
  const QUEUE_TICK_MS = 6000;
  const QUEUE_WAIT_STEP = 3;

  let appointmentsInstance = null;
  let detailInstance = null;
  let arrivalInstance = null;

  /* --- Shared helpers ------------------------------------------------------ */

  function lang() {
    return Mawid.i18n.lang;
  }

  function cap(value) {
    const text = String(value || "");
    return text ? text.charAt(0).toUpperCase() + text.slice(1) : "";
  }

  function branchName(id) {
    return Mawid.i18n.branch(id, "name");
  }

  function branchAddress(id) {
    return Mawid.i18n.branch(id, "address");
  }

  function serviceName(id) {
    return t("service.names." + id);
  }

  function serviceDuration(id) {
    const service = scheduling.serviceById(id);
    return service ? service.duration : 20;
  }

  function telHref(phone) {
    return "tel:" + String(phone || "").replace(/[^\d+]/g, "");
  }

  function qrPayload(appointment) {
    return (
      "MAWID:" +
      appointment.number +
      ":" +
      appointment.branchId +
      ":" +
      appointment.serviceId +
      ":" +
      appointment.date +
      "T" +
      appointment.time
    );
  }

  function priorityLabel(priority) {
    return t("booking.priority" + cap(priority));
  }

  function priorityIcon(priority) {
    if (priority === "senior") return "senior";
    if (priority === "disability") return "accessibility";
    return "heart";
  }

  function priorityChip(priority) {
    return h("span", { class: "chip chip--accent appt-priority" }, [
      h("span", { html: icons.svg(priorityIcon(priority), { size: 14 }) }),
      priorityLabel(priority),
    ]);
  }

  function guestText(appointment) {
    if (appointment.forSelf !== false) return null;
    const name = appointment.guestKey
      ? t(appointment.guestKey)
      : String(appointment.guestName || "").trim();
    return name ? t("appointments.guest", { name: name }) : null;
  }

  function relativeLabel(iso) {
    const days = util.diffDays(util.todayISO(), iso);
    if (days === 0) return t("appointments.todayLabel");
    if (days === 1) return t("appointments.tomorrowLabel");
    if (days > 1 && days < 14) return t("appointments.inDays", { n: days });
    return null;
  }

  function closeDialogs(list) {
    list.forEach(function (dialog) {
      if (dialog && dialog.open) dialog.close();
    });
    list.length = 0;
  }

  /** "أمامك {n} أشخاص" with the number in its own node for animation. */
  function richNumber(key, value, numberClass) {
    const holder = h("span");
    const marker = "\u0001";
    const raw = String(t(key, { n: marker }));
    raw.split(marker).forEach(function (part, index) {
      if (index > 0) {
        holder.appendChild(h("span", { class: numberClass || "num" }, String(value)));
      }
      if (part) holder.appendChild(document.createTextNode(part));
    });
    return holder;
  }

  /* --- Reminder preference (shared by the list screen) -------------------- */

  function reminderBlock() {
    const current = store.get().reminder || "sms";
    const options = [
      { value: "sms", label: t("appointments.reminderSms"), icon: "message" },
      { value: "notification", label: t("appointments.reminderNotification"), icon: "bell" },
      { value: "none", label: t("appointments.reminderNone"), icon: "x" },
    ];
    const section = h("section", {
      class: "card appt-reminder",
      "aria-labelledby": "appt-reminder-title",
    });
    section.appendChild(
      h("h2", { class: "appt-reminder__title", id: "appt-reminder-title" }, t("appointments.reminderTitle"))
    );
    section.appendChild(h("p", { class: "appt-reminder__body" }, t("appointments.reminderBody")));

    const group = h("fieldset", { class: "appt-reminder__group" });
    group.appendChild(h("legend", { class: "visually-hidden" }, t("appointments.reminderTitle")));

    options.forEach(function (option) {
      const input = h("input", {
        type: "radio",
        name: "mawid-reminder",
        value: option.value,
        checked: current === option.value,
      });
      input.addEventListener("change", function () {
        if (!input.checked) return;
        store.set({ reminder: option.value });
        Mawid.shell.toast(t("appointments.reminderSaved"), { tone: "ok", icon: "check" });
      });
      group.appendChild(
        h("label", { class: "appt-reminder__option" }, [
          input,
          h("span", { class: "appt-reminder__mark", "aria-hidden": "true" }),
          h("span", { class: "appt-reminder__label" }, option.label),
          h("span", { class: "appt-reminder__icon", html: icons.svg(option.icon, { size: 18 }) }),
        ])
      );
    });

    section.appendChild(group);
    return section;
  }

  /* --- Cancel flow (shared by list + detail) ------------------------------ */

  function cancelFlow(appointment, onDone) {
    Mawid.shell
      .confirm({
        title: t("appointments.cancelTitle"),
        body: t("appointments.cancelBody"),
        confirmLabel: t("appointments.cancelConfirm"),
        cancelLabel: t("appointments.cancelKeep"),
        tone: "danger",
      })
      .then(function (ok) {
        if (!ok) return;
        store.cancelAppointment(appointment.id);
        Mawid.shell.toast(t("appointments.cancelledToast"), { tone: "ok", icon: "check" });
        if (onDone) onDone();
      });
  }

  /* --- Reschedule sheet (shared by list + detail) ------------------------- */

  function openReschedule(appointment, onDone, tracked) {
    const opts = { ramadanPreview: store.get().ramadanPreview };
    const days = ui.daysFrom(util.todayISO(), 14);
    let selectedDay = null;
    let selectedTime = null;
    let dialog = null;

    function slotsFor(iso) {
      return scheduling.slotsFor({
        branchId: appointment.branchId,
        serviceId: appointment.serviceId,
        iso: iso,
        opts: opts,
      }).slots;
    }

    function firstDay() {
      let fallback = null;
      for (let i = 0; i < days.length; i++) {
        const slots = slotsFor(days[i]);
        if (slots.some(function (slot) { return slot.status === "open"; })) return days[i];
        if (!fallback && !scheduling.dayInfo(days[i], opts).closed) fallback = days[i];
      }
      return fallback || days[0];
    }

    const body = h("div", { class: "resched" });
    body.appendChild(
      h("div", { class: "resched__meta" }, [
        h("span", { class: "chip chip--brand" }, t("appointments.sameBranch")),
        h("span", { class: "resched__branch" }, branchName(appointment.branchId)),
        h("span", { class: "resched__dot", "aria-hidden": "true" }, "·"),
        h("span", { class: "resched__service" }, serviceName(appointment.serviceId)),
      ])
    );

    const dayHost = h("div", { class: "resched__days" });
    const slotHost = h("div", { class: "resched__slots" });
    const confirmBtn = h(
      "button",
      {
        class: "btn btn-primary btn--block resched__confirm",
        type: "button",
        disabled: true,
        onclick: commit,
      },
      t("appointments.rescheduleConfirm")
    );

    const dayStrip = ui.dayStrip({
      days: days,
      selected: null,
      onSelect: function (iso) {
        const index = days.indexOf(iso);
        selectDay(iso, index);
      },
    });

    function selectDay(iso, index) {
      selectedDay = iso;
      selectedTime = null;
      const buttons = util.qsa(".day", dayStrip);
      buttons.forEach(function (button, i) {
        const on = i === index;
        button.classList.toggle("is-selected", on);
        button.setAttribute("aria-pressed", String(on));
      });
      renderSlots();
      updateConfirm();
      if (buttons[index]) buttons[index].focus({ preventScroll: true });
    }

    function renderSlots(focusTime) {
      util.clear(slotHost);
      if (!selectedDay) {
        slotHost.appendChild(h("p", { class: "small muted" }, t("appointments.noSlots")));
        return;
      }
      const slots = slotsFor(selectedDay);
      if (!slots.length) {
        slotHost.appendChild(
          ui.empty({ icon: "clock", title: t("appointments.noSlots") })
        );
        return;
      }
      if (!slots.some(function (slot) { return slot.status === "open"; })) {
        slotHost.appendChild(ui.notice({ icon: "clock", body: t("appointments.noSlots") }));
      }
      const grid = ui.slotGrid({
        slots: slots,
        selected: selectedTime,
        onSelect: function (time) {
          selectedTime = time;
          renderSlots(time);
          updateConfirm();
        },
      });
      slotHost.appendChild(grid);
      if (focusTime) {
        const target = util.qsa(".slot", grid).find(function (button) {
          const label = button.querySelector(".slot__time");
          return label && label.textContent === focusTime;
        });
        if (target) target.focus({ preventScroll: true });
      }
    }

    function updateConfirm() {
      confirmBtn.disabled = !(selectedDay && selectedTime);
    }

    function commit() {
      if (!selectedDay || !selectedTime) return;
      store.updateAppointment(appointment.id, {
        date: selectedDay,
        time: selectedTime,
        status: "upcoming",
      });
      const message = t("appointments.rescheduledToast", {
        date: util.longDate(selectedDay, lang()),
        time: selectedTime,
      });
      if (dialog) dialog.close();
      Mawid.shell.toast(message, { tone: "ok", icon: "check" });
      if (onDone) onDone();
    }

    selectedDay = firstDay();

    body.appendChild(
      h("div", { class: "resched__section" }, [
        h("h3", { class: "resched__section-title" }, t("booking.dateLabel")),
        dayHost,
      ])
    );
    body.appendChild(
      h("div", { class: "resched__section" }, [
        h("h3", { class: "resched__section-title" }, t("booking.timeLabel")),
        slotHost,
      ])
    );
    body.appendChild(h("p", { class: "resched__hint small muted" }, t("appointments.reschedulePick")));
    body.appendChild(confirmBtn);

    dayHost.appendChild(dayStrip);

    /* Component workaround: ui.dayStrip writes t("common.closedShort"), a key
       that does not exist (booking.closedShort does). Localise it here until
       the shared component is fixed. */
    util.qsa(".day__flag", dayStrip).forEach(function (flag) {
      if (flag.textContent === "common.closedShort") {
        flag.textContent = t("booking.closedShort");
      }
    });

    /* Redraw the strip's selected state after it is in the DOM. */
    const initialIndex = days.indexOf(selectedDay);
    const dayButtons = util.qsa(".day", dayStrip);
    dayButtons.forEach(function (button, i) {
      const on = i === initialIndex;
      button.classList.toggle("is-selected", on);
      button.setAttribute("aria-pressed", String(on));
    });
    renderSlots();
    updateConfirm();

    dialog = Mawid.shell.openSheet({
      title: t("appointments.rescheduleTitle"),
      subtitle: branchName(appointment.branchId),
      body: body,
    });
    if (tracked) tracked.push(dialog);
  }

  /* --- Appointments list --------------------------------------------------- */

  function emptyUpcoming() {
    return ui.empty({
      icon: "calendar",
      title: t("appointments.emptyTitle"),
      body: t("appointments.emptyBody"),
      action: { label: t("appointments.bookNow"), href: "#/book/branch" },
    });
  }

  function emptyPast() {
    return ui.empty({
      icon: "clock",
      title: t("appointments.emptyPast"),
      body: t("appointments.emptyPastBody"),
    });
  }

  function createAppointments(root) {
    root.classList.add("view-account", "view-appointments");

    const state = {
      tab: "upcoming",
      ready: false,
      timer: null,
      timeouts: [],
      sheets: [],
      tabs: [],
      disposed: false,
    };

    function later(fn, ms) {
      const id = window.setTimeout(function () {
        const index = state.timeouts.indexOf(id);
        if (index > -1) state.timeouts.splice(index, 1);
        if (!state.disposed) fn();
      }, ms);
      state.timeouts.push(id);
      return id;
    }

    const wrap = h("div", { class: "appt-page" });
    root.appendChild(wrap);

    wrap.appendChild(
      ui.pageHead({
        title: t("appointments.title"),
        sub: t("appointments.subtitle"),
      })
    );

    const tabBar = h("div", {
      class: "segmented appt-tabs",
      role: "group",
      "aria-label": t("appointments.title"),
    });

    [
      { id: "upcoming", label: t("appointments.upcoming") },
      { id: "past", label: t("appointments.past") },
    ].forEach(function (def) {
      const count = h("span", { class: "appt-tabs__count" }, "0");
      const button = h(
        "button",
        {
          class: "segmented__btn appt-tab",
          type: "button",
          "aria-pressed": state.tab === def.id ? "true" : "false",
          dataset: { tab: def.id },
          onclick: function () {
            setTab(def.id);
          },
        },
        [h("span", {}, def.label), count]
      );
      state.tabs.push({ id: def.id, el: button, count: count });
      tabBar.appendChild(button);
    });

    wrap.appendChild(tabBar);

    const listHost = h("div", {
      class: "appt-list-host",
      id: "appt-list",
      "aria-busy": "true",
    });
    wrap.appendChild(listHost);

    const live = h("p", {
      class: "visually-hidden",
      role: "status",
      "aria-live": "polite",
      "aria-atomic": "true",
    });
    wrap.appendChild(live);
    wrap.appendChild(reminderBlock());

    function pastItems() {
      return store
        .get()
        .appointments.filter(function (item) {
          return item.status !== "upcoming";
        })
        .sort(function (a, b) {
          return (b.date + b.time).localeCompare(a.date + a.time);
        });
    }

    function tabCount(id) {
      return id === "upcoming" ? store.upcoming().length : pastItems().length;
    }

    function setCounts() {
      state.tabs.forEach(function (tab) {
        tab.count.textContent = String(tabCount(tab.id));
        tab.el.setAttribute("aria-pressed", String(state.tab === tab.id));
      });
    }

    function announce(message) {
      if (!message) return;
      live.textContent = "";
      later(function () {
        live.textContent = message;
      }, 30);
    }

    function announceTab() {
      announce(t("appointments." + state.tab) + " — " + tabCount(state.tab));
    }

    function focusTab() {
      const active = state.tabs.find(function (tab) {
        return tab.id === state.tab;
      });
      if (active) active.el.focus({ preventScroll: true });
    }

    function onChanged() {
      if (state.disposed) return;
      paintList();
      announceTab();
      focusTab();
    }

    function appointmentCard(appointment, past) {
      const service = scheduling.serviceById(appointment.serviceId);
      const card = h("article", {
        class: "appt-card" + (past ? " appt-card--past" : ""),
        role: "listitem",
        dataset: { id: appointment.id },
      });

      card.appendChild(
        h("div", { class: "appt-card__top" }, [
          h("span", {
            class: "appt-card__media",
            html: icons.svg(service ? service.icon : "calendar", { size: 22 }),
          }),
          h("div", { class: "appt-card__body" }, [
            h("h3", { class: "appt-card__service" }, serviceName(appointment.serviceId)),
            h("p", { class: "appt-card__branch" }, [
              h("span", { class: "appt-card__pin", html: icons.svg("pin", { size: 14 }) }),
              h("span", {}, branchName(appointment.branchId)),
            ]),
          ]),
          ui.statusPill(appointment.status),
        ])
      );

      const when = h("div", { class: "appt-card__when" }, [
        h("div", { class: "appt-card__when-main" }, [
          h("span", { class: "appt-card__date" }, util.longDate(appointment.date, lang())),
          h("span", { class: "appt-card__time num" }, appointment.time),
        ]),
      ]);
      if (!past) {
        const rel = relativeLabel(appointment.date);
        if (rel) when.appendChild(h("span", { class: "chip chip--brand appt-card__rel" }, rel));
      }
      card.appendChild(when);

      const meta = h("div", { class: "appt-card__meta" }, [
        h("span", { class: "appt-card__code" }, [
          h("span", { class: "appt-card__code-label" }, t("appointments.code")),
          h("span", { class: "mono ltr-nums appt-card__number" }, appointment.number),
        ]),
      ]);
      if (appointment.priority) meta.appendChild(priorityChip(appointment.priority));
      const guest = guestText(appointment);
      if (guest) meta.appendChild(h("span", { class: "chip chip--outline" }, guest));
      card.appendChild(meta);

      if (!past) {
        card.appendChild(
          h("div", { class: "appt-card__actions" }, [
            h(
              "a",
              {
                class: "btn btn-primary btn--sm appt-card__details",
                href: "#/appointments/" + encodeURIComponent(appointment.id),
              },
              [
                h("span", {}, t("appointments.viewDetails")),
                h("span", {
                  class: "appt-card__chevron",
                  html: icons.svg("chevron-right", { size: 16, className: "icon-dir" }),
                }),
              ]
            ),
            h(
              "button",
              {
                class: "btn btn-secondary btn--sm",
                type: "button",
                onclick: function () {
                  openReschedule(appointment, onChanged, state.sheets);
                },
              },
              [
                h("span", { html: icons.svg("calendar", { size: 16 }) }),
                t("appointments.reschedule"),
              ]
            ),
            h(
              "button",
              {
                class: "btn btn-quiet btn--sm appt-card__cancel",
                type: "button",
                onclick: function () {
                  cancelFlow(appointment, onChanged);
                },
              },
              [
                h("span", { html: icons.svg("x", { size: 16 }) }),
                t("appointments.cancel"),
              ]
            ),
          ])
        );
      } else {
        card.appendChild(
          h(
            "a",
            {
              class: "btn btn-quiet btn--sm btn--block appt-card__details appt-card__details--past",
              href: "#/appointments/" + encodeURIComponent(appointment.id),
            },
            [
              h("span", {}, t("appointments.viewDetails")),
              h("span", {
                class: "appt-card__chevron",
                html: icons.svg("chevron-right", { size: 16, className: "icon-dir" }),
              }),
            ]
          )
        );
      }

      return card;
    }

    function paintList() {
      setCounts();
      util.clear(listHost);

      if (state.tab === "upcoming") {
        const items = store.upcoming();
        if (!items.length) {
          listHost.appendChild(emptyUpcoming());
        } else {
          const list = h("div", { class: "appt-list", role: "list" });
          items.forEach(function (appointment) {
            list.appendChild(appointmentCard(appointment, false));
          });
          listHost.appendChild(list);
        }
      } else {
        const items = pastItems();
        if (!items.length) {
          listHost.appendChild(emptyPast());
        } else {
          const list = h("div", { class: "appt-list appt-list--past", role: "list" });
          items.forEach(function (appointment) {
            list.appendChild(appointmentCard(appointment, true));
          });
          listHost.appendChild(list);
        }
      }
    }

    function setTab(id) {
      if (state.tab === id) return;
      state.tab = id;
      setCounts();
      if (!state.ready) return;
      paintList();
      announceTab();
    }

    setCounts();
    listHost.appendChild(Mawid.shell.skeleton(2, "card"));
    state.timer = window.setTimeout(function () {
      state.timer = null;
      if (state.disposed) return;
      state.ready = true;
      listHost.removeAttribute("aria-busy");
      paintList();
    }, 200);

    return {
      destroy: function () {
        state.disposed = true;
        if (state.timer) window.clearTimeout(state.timer);
        state.timeouts.forEach(function (id) {
          window.clearTimeout(id);
        });
        state.timeouts.length = 0;
        closeDialogs(state.sheets);
      },
    };
  }

  /* --- Appointment detail -------------------------------------------------- */

  function createDetail(root, params) {
    root.classList.add("view-account", "view-appt-detail");

    const state = { id: params.id, disposed: false, sheets: [] };

    function focusBack() {
      const back = root.querySelector(".page-head__back");
      if (back) back.focus({ preventScroll: true });
    }

    function paint() {
      if (state.disposed) return;
      util.clear(root);

      const appointment = store.appointmentById(state.id);

      if (!appointment) {
        root.appendChild(
          ui.pageHead({ back: "/appointments", title: t("appointments.details") })
        );
        root.appendChild(
          ui.empty({
            icon: "calendar",
            title: t("appointments.emptyTitle"),
            body: t("appointments.emptyBody"),
            action: { label: t("booking.backHome"), href: "#/home" },
          })
        );
        return;
      }

      const service = scheduling.serviceById(appointment.serviceId);

      root.appendChild(
        ui.pageHead({
          back: "/appointments",
          title: t("appointments.details"),
          sub: serviceName(appointment.serviceId) + " · " + branchName(appointment.branchId),
        })
      );

      const ticket = h("article", {
        class:
          "ticket adt-ticket" +
          (appointment.status === "cancelled" ? " adt-ticket--cancelled" : ""),
      });

      const stub = h("div", { class: "ticket__stub adt-stub" });
      stub.appendChild(
        h("div", { class: "adt-stub__top" }, [
          h("span", { class: "eyebrow" }, t("appointments.code")),
          ui.statusPill(appointment.status),
        ])
      );
      stub.appendChild(
        h("p", { class: "adt-ticket__number num ltr-nums" }, appointment.number)
      );
      stub.appendChild(
        h("p", { class: "adt-ticket__service" }, serviceName(appointment.serviceId))
      );
      stub.appendChild(
        h("p", { class: "adt-ticket__branch" }, [
          h("span", { html: icons.svg("pin", { size: 15 }) }),
          h("span", {}, branchName(appointment.branchId)),
        ])
      );

      const badges = h("div", { class: "adt-badges" });
      if (appointment.priority) badges.appendChild(priorityChip(appointment.priority));
      const guest = guestText(appointment);
      if (guest) badges.appendChild(h("span", { class: "chip chip--outline" }, guest));
      if (badges.childNodes.length) stub.appendChild(badges);

      ticket.appendChild(stub);

      const perf = h("div", { class: "ticket__perf" });
      perf.appendChild(h("span", { class: "ticket__notch-label" }, t("brand.latin")));
      ticket.appendChild(perf);

      const body = h("div", { class: "ticket__body adt-body" });

      body.appendChild(
        ui.qrBlock(qrPayload(appointment), {
          label: t("booking.qrHint"),
          caption: t("booking.qrHint"),
        })
      );

      body.appendChild(
        ui.summary([
          {
            key: t("booking.branchLabel"),
            value: h("span", { class: "adt-branch" }, [
              h("span", { class: "adt-branch__name" }, branchName(appointment.branchId)),
              h("span", { class: "adt-branch__addr" }, branchAddress(appointment.branchId)),
            ]),
          },
          { key: t("booking.serviceLabel"), value: serviceName(appointment.serviceId) },
          {
            key: t("booking.durationLabel"),
            value: t("service.duration", { n: serviceDuration(appointment.serviceId) }),
          },
          { key: t("booking.dateLabel"), value: util.fullDate(appointment.date, lang()) },
          {
            key: t("booking.timeLabel"),
            value: h("span", { class: "num" }, appointment.time),
          },
          appointment.priority
            ? { key: t("appointments.priorityTag"), value: priorityLabel(appointment.priority) }
            : null,
        ])
      );

      if (appointment.note) {
        body.appendChild(
          h("div", { class: "adt-note" }, [
            h("span", { class: "adt-note__label" }, t("booking.noteLabel")),
            h("p", { class: "adt-note__text" }, appointment.note),
          ])
        );
      }

      const documents = Mawid.data.DOCUMENTS[appointment.serviceId] || [];
      if (documents.length) {
        const docs = h("section", { class: "adt-docs" });
        docs.appendChild(
          h("div", { class: "adt-docs__head" }, [
            h("h2", { class: "adt-docs__title" }, t("booking.docsTitle")),
            h("p", { class: "adt-docs__sub small muted" }, t("booking.docsSub")),
          ])
        );
        const list = h("ul", { class: "adt-doc-list" });
        documents.forEach(function (key) {
          list.appendChild(
            h("li", { class: "adt-doc" }, [
              h("span", {
                class: "adt-doc__check",
                html: icons.svg("check", { size: 14 }),
              }),
              h("span", {}, t("documents." + key)),
            ])
          );
        });
        docs.appendChild(list);
        body.appendChild(docs);
      }

      const calendar = h("div", { class: "adt-calendar" });
      calendar.appendChild(
        h(
          "button",
          {
            class: "btn btn-secondary btn--block",
            type: "button",
            onclick: function () {
              Mawid.ics.download(appointment, {
                lang: lang(),
                duration: serviceDuration(appointment.serviceId),
                serviceName: serviceName(appointment.serviceId),
                branchName: branchName(appointment.branchId),
                address: branchAddress(appointment.branchId),
              });
            },
          },
          [
            h("span", { html: icons.svg("calendar-plus", { size: 18 }) }),
            t("booking.addCalendar"),
          ]
        )
      );
      calendar.appendChild(
        h("p", { class: "adt-calendar__hint small muted" }, t("booking.addCalendarHint"))
      );
      body.appendChild(calendar);

      ticket.appendChild(body);
      root.appendChild(ticket);

      const actions = h("div", { class: "adt-actions" });

      if (appointment.status === "upcoming" && appointment.date === util.todayISO()) {
        actions.appendChild(
          h(
            "a",
            {
              class: "btn btn-primary adt-actions__full",
              href: "#/arrival/" + encodeURIComponent(appointment.id),
            },
            [
              h("span", { html: icons.svg("pin-user", { size: 20 }) }),
              t("appointments.iArrived"),
            ]
          )
        );
      }

      if (appointment.status !== "upcoming") {
        actions.appendChild(
          h(
            "a",
            {
              class: "btn btn-primary btn--block adt-actions__full",
              href: "#/book/branch",
            },
            [
              h("span", { html: icons.svg("calendar-plus", { size: 18 }) }),
              t("appointments.bookNow"),
            ]
          )
        );
      }

      if (appointment.status === "upcoming" || appointment.status === "cancelled") {
        actions.appendChild(
          h(
            "button",
            {
              class: "btn btn-secondary",
              type: "button",
              onclick: function () {
                openReschedule(
                  appointment,
                  function () {
                    paint();
                    focusBack();
                  },
                  state.sheets
                );
              },
            },
            [
              h("span", { html: icons.svg("calendar", { size: 18 }) }),
              t("appointments.reschedule"),
            ]
          )
        );
      }

      if (appointment.status === "upcoming") {
        actions.appendChild(
          h(
            "button",
            {
              class: "btn btn-danger",
              type: "button",
              onclick: function () {
                cancelFlow(appointment, function () {
                  paint();
                  focusBack();
                });
              },
            },
            [h("span", { html: icons.svg("x", { size: 18 }) }), t("appointments.cancel")]
          )
        );
      }

      const branch = scheduling.branchById(appointment.branchId);
      actions.appendChild(
        h(
          "a",
          {
            class: "btn btn-secondary adt-actions__full",
            href: telHref(branch ? branch.phone : ""),
          },
          [h("span", { html: icons.svg("phone", { size: 18 }) }), t("branch.call")]
        )
      );

      root.appendChild(actions);
      root.appendChild(
        h("p", { class: "adt-footnote small muted" }, t("appointments.branchChangeNote"))
      );
    }

    paint();

    return {
      destroy: function () {
        state.disposed = true;
        closeDialogs(state.sheets);
      },
    };
  }

  /* --- Day-of arrival ------------------------------------------------------ */

  function createArrival(root, params) {
    root.classList.add("view-account", "view-arrival");

    const appointment = store.appointmentById(params.id);
    const state = {
      disposed: false,
      checkedIn: false,
      at: null,
      position: Mawid.data.QUEUE_SEED.position,
      wait: Mawid.data.QUEUE_SEED.aheadMinutes,
      timer: null,
      refs: null,
    };

    if (!appointment) {
      root.appendChild(ui.pageHead({ back: "/appointments", title: t("arrival.title") }));
      root.appendChild(
        ui.empty({
          icon: "calendar",
          title: t("appointments.emptyTitle"),
          body: t("appointments.emptyBody"),
          action: { label: t("booking.backHome"), href: "#/home" },
        })
      );
      return {
        destroy: function () {
          state.disposed = true;
        },
      };
    }

    const service = scheduling.serviceById(appointment.serviceId);
    const wrap = h("div", { class: "arrv-page" });
    root.appendChild(wrap);

    wrap.appendChild(
      ui.pageHead({
        back: "/appointments",
        title: t("arrival.title"),
        sub: t("arrival.subtitle"),
      })
    );

    const ticket = h("article", { class: "ticket arrv-ticket" });
    const stub = h("div", { class: "ticket__stub arrv-stub" });
    stub.appendChild(
      h("div", { class: "arrv-stub__top" }, [
        h("span", { class: "eyebrow" }, t("arrival.ticket")),
        ui.statusPill(appointment.status),
      ])
    );
    stub.appendChild(
      h("p", { class: "arrv-ticket__number num ltr-nums" }, appointment.number)
    );
    stub.appendChild(h("p", { class: "arrv-ticket__label" }, t("arrival.yourNumber")));
    stub.appendChild(
      h("p", { class: "arrv-ticket__when" }, util.longDate(appointment.date, lang()))
    );
    stub.appendChild(
      h("div", { class: "arrv-ticket__meta" }, [
        h("span", { class: "chip chip--outline" }, [
          h("span", { html: icons.svg("pin", { size: 14 }) }),
          branchName(appointment.branchId),
        ]),
        h("span", { class: "chip chip--outline" }, serviceName(appointment.serviceId)),
        h("span", { class: "chip chip--outline num" }, appointment.time),
      ])
    );

    ticket.appendChild(stub);
    const perf = h("div", { class: "ticket__perf" });
    perf.appendChild(h("span", { class: "ticket__notch-label" }, t("brand.latin")));
    ticket.appendChild(perf);

    const body = h("div", { class: "ticket__body arrv-body" });
    body.appendChild(
      ui.qrBlock(qrPayload(appointment), {
        label: t("arrival.qrHint"),
        caption: t("arrival.qrHint"),
      })
    );
    body.appendChild(
      h("div", { class: "arrv-now" }, [
        h("span", { class: "arrv-now__label" }, t("arrival.nowServing")),
        h("strong", { class: "arrv-now__counter num" }, t("arrival.counter", { n: QUEUE_COUNTER })),
      ])
    );
    ticket.appendChild(body);
    wrap.appendChild(ticket);

    const checkHost = h("section", { class: "card arrv-checkin" });
    wrap.appendChild(checkHost);

    const notes = h("div", { class: "arrv-notes" });
    notes.appendChild(
      ui.notice({ tone: "brand", icon: "ticket", body: t("arrival.walkInNote") })
    );
    notes.appendChild(
      ui.notice({ tone: "warn", icon: "alert", body: t("arrival.lateNote") })
    );
    notes.appendChild(
      h("div", { class: "arrv-live" }, [
        h("span", { class: "chip chip--brand" }, [
          h("span", { class: "dot", "aria-hidden": "true" }),
          t("home.liveBadge"),
        ]),
        h("p", { class: "arrv-live__note small muted" }, t("arrival.liveNote")),
      ])
    );
    wrap.appendChild(notes);

    function stopTimer() {
      if (state.timer) {
        window.clearInterval(state.timer);
        state.timer = null;
      }
    }

    function bump(node) {
      if (!node || util.prefersReducedMotion()) return;
      node.classList.remove("is-tick");
      /* Restart the CSS animation on every tick. */
      void node.offsetWidth;
      node.classList.add("is-tick");
      node.addEventListener(
        "animationend",
        function () {
          node.classList.remove("is-tick");
        },
        { once: true }
      );
    }

    function tick() {
      if (state.disposed) return;
      if (state.position > 0) state.position -= 1;
      if (state.wait > 0) state.wait = Math.max(0, state.wait - QUEUE_WAIT_STEP);

      const refs = state.refs;
      if (!refs) return;
      if (refs.posNum) {
        refs.posNum.textContent = String(state.position);
        bump(refs.posNum);
      }
      if (refs.waitNum) {
        refs.waitNum.textContent = String(state.wait);
        bump(refs.waitNum);
      }

      if (state.position === 0) {
        if (refs.callout) refs.callout.hidden = false;
        if (refs.queue) refs.queue.classList.add("is-called");
        stopTimer();
      }
    }

    function startTimer() {
      stopTimer();
      if (state.position <= 0) return;
      state.timer = window.setInterval(tick, QUEUE_TICK_MS);
    }

    function queuePanel() {
      const queue = h("div", {
        class: "arrv-queue" + (state.position === 0 ? " is-called" : ""),
        role: "status",
        "aria-live": "polite",
        "aria-atomic": "true",
      });

      queue.appendChild(h("h2", { class: "arrv-queue__title" }, t("arrival.queueTitle")));

      const position = richNumber("arrival.position", state.position, "arrv-queue__num");
      const wait = richNumber("arrival.waitValue", state.wait, "arrv-queue__wait-value num");

      queue.appendChild(h("p", { class: "arrv-queue__position" }, position));
      queue.appendChild(
        h("div", { class: "arrv-queue__wait" }, [
          h("span", { class: "arrv-queue__wait-label" }, t("arrival.waitEstimate")),
          wait,
        ])
      );

      const callout = h(
        "div",
        { class: "arrv-queue__callout", hidden: state.position > 0 },
        [
          h("span", { html: icons.svg("check-circle", { size: 22 }) }),
          h("p", {}, t("arrival.goToCounter", { n: QUEUE_COUNTER })),
        ]
      );
      queue.appendChild(callout);

      state.refs = {
        queue: queue,
        posNum: position.querySelector(".arrv-queue__num"),
        waitNum: wait.querySelector(".arrv-queue__wait-value"),
        callout: callout,
      };

      return queue;
    }

    function renderCheckin() {
      util.clear(checkHost);

      if (!state.checkedIn) {
        checkHost.classList.add("arrv-checkin--idle");
        checkHost.appendChild(
          h("p", { class: "arrv-checkin__hint" }, t("appointments.arrivedHint"))
        );
        checkHost.appendChild(
          h(
            "button",
            {
              class: "btn btn-primary btn--lg btn--block",
              type: "button",
              onclick: checkIn,
            },
            [
              h("span", { html: icons.svg("check-circle", { size: 22 }) }),
              t("arrival.checkin"),
            ]
          )
        );
        return;
      }

      checkHost.classList.remove("arrv-checkin--idle");
      checkHost.appendChild(
        h("div", { class: "arrv-checkin__status" }, [
          h("span", { class: "chip chip--ok" }, [
            h("span", { html: icons.svg("check", { size: 14 }) }),
            t("arrival.checkedIn"),
          ]),
          h("span", { class: "arrv-checkin__time num ltr-nums" }, state.at),
        ])
      );
      checkHost.appendChild(queuePanel());
      startTimer();
    }

    function checkIn() {
      const now = new Date();
      state.at = util.pad2(now.getHours()) + ":" + util.pad2(now.getMinutes());
      state.checkedIn = true;
      renderCheckin();
      const queue = checkHost.querySelector(".arrv-queue");
      if (queue) {
        const title = checkHost.querySelector(".arrv-queue__title");
        if (title) {
          title.setAttribute("tabindex", "-1");
          title.focus({ preventScroll: true });
        }
        queue.scrollIntoView({
          behavior: util.prefersReducedMotion() ? "auto" : "smooth",
          block: "nearest",
          inline: "nearest",
        });
      }
    }

    renderCheckin();

    return {
      destroy: function () {
        state.disposed = true;
        stopTimer();
      },
    };
  }

  /* --- Registration -------------------------------------------------------- */

  Mawid.views = Mawid.views || {};

  Mawid.views.appointments = {
    render: function (root, params) {
      if (appointmentsInstance) appointmentsInstance.destroy();
      appointmentsInstance = createAppointments(root, params);
    },
    destroy: function () {
      if (appointmentsInstance) {
        appointmentsInstance.destroy();
        appointmentsInstance = null;
      }
    },
  };

  Mawid.views.appointmentDetail = {
    render: function (root, params) {
      if (detailInstance) detailInstance.destroy();
      detailInstance = createDetail(root, params);
    },
    destroy: function () {
      if (detailInstance) {
        detailInstance.destroy();
        detailInstance = null;
      }
    },
  };

  Mawid.views.arrival = {
    render: function (root, params) {
      if (arrivalInstance) arrivalInstance.destroy();
      arrivalInstance = createArrival(root, params);
    },
    destroy: function () {
      if (arrivalInstance) {
        arrivalInstance.destroy();
        arrivalInstance = null;
      }
    },
  };
})((window.Mawid = window.Mawid || {}));
