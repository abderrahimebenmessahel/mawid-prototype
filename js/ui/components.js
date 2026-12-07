/* ==========================================================================
   Shared render helpers used across the customer flow and channels.
   Each returns a DOM node so views stay declarative.
   ========================================================================== */
(function (Mawid) {
  "use strict";

  const util = Mawid.util;
  const h = util.h;
  const icons = Mawid.icons;
  const store = Mawid.store;

  const t = function () {
    return Mawid.i18n.t.apply(null, arguments);
  };

  function pageHead(opts) {
    const options = opts || {};
    const head = h("header", {
      class: "page-head" + (options.compact ? " page-head--compact" : ""),
    });
    if (options.back) {
      head.appendChild(
        h("a", {
          class: "icon-btn page-head__back",
          href: "#" + options.back,
          "aria-label": options.backLabel || t("a11y.back"),
          html: icons.svg("arrow-left", { size: 22, className: "icon-dir" }),
        })
      );
    }
    const body = h("div", { class: "page-head__body" });
    if (options.eyebrow) body.appendChild(h("span", { class: "eyebrow" }, options.eyebrow));
    if (options.title) body.appendChild(h("h1", { class: "page-head__title" }, options.title));
    if (options.sub) body.appendChild(h("p", { class: "page-head__sub" }, options.sub));
    head.appendChild(body);
    if (options.actions) {
      head.appendChild(h("div", { class: "page-head__actions" }, options.actions));
    }
    return head;
  }

  function stepper(opts) {
    const options = opts || {};
    const total = options.total || 5;
    const current = options.current || 1;
    const labels = options.labels || [
      t("booking.steps.branch"),
      t("booking.steps.service"),
      t("booking.steps.time"),
      t("booking.steps.details"),
      t("booking.steps.confirm"),
    ];
    const list = h("ol", { class: "steps", style: "--steps:" + total, "aria-label": t("booking.stepLabel") });
    for (let i = 1; i <= total; i++) {
      const state = i < current ? "is-done" : i === current ? "is-current" : "";
      const item = h("li", { class: "steps__item " + state }, [
        h("span", { class: "steps__bar", "aria-hidden": "true" }),
        h("span", { class: "steps__label" }, labels[i - 1] || String(i)),
      ]);
      if (i === current) item.setAttribute("aria-current", "step");
      list.appendChild(item);
    }
    return list;
  }

  function notice(opts) {
    const options = opts || {};
    const node = h("div", {
      class: "notice" + (options.tone ? " notice--" + options.tone : ""),
      role: options.role || null,
    });
    if (options.icon) {
      node.appendChild(h("span", { class: "notice__icon", html: icons.svg(options.icon, { size: 20 }) }));
    }
    const body = h("div", { class: "notice__body" });
    if (options.title) {
      body.appendChild(h("strong", { class: "notice__title" }, options.title + (options.body ? " — " : "")));
    }
    if (options.body) body.appendChild(h("span", {}, options.body));
    if (options.html) body.appendChild(h("span", { html: options.html }));
    node.appendChild(body);
    return node;
  }

  function empty(opts) {
    const options = opts || {};
    const node = h("div", { class: "empty" + (options.compact ? " empty--compact" : "") }, [
      h("span", { class: "empty__art", html: icons.svg(options.icon || "calendar", { size: 34 }) }),
      h("h3", {}, options.title || ""),
      options.body ? h("p", {}, options.body) : null,
    ]);
    if (options.action) {
      node.appendChild(
        h(options.action.href ? "a" : "button", {
          class: "btn btn-primary mt-4",
          href: options.action.href || null,
          type: options.action.href ? null : "button",
          onclick: options.action.onClick || null,
        }, options.action.label)
      );
    }
    return node;
  }

  function loadChip(load) {
    const key = load === "high" ? "high" : load === "medium" ? "medium" : "low";
    const tone = key === "high" ? "warn" : key === "medium" ? "accent" : "ok";
    return h("span", { class: "chip chip--" + tone }, [
      h("span", { class: "dot", "aria-hidden": "true" }),
      t("home.load" + key.charAt(0).toUpperCase() + key.slice(1)),
    ]);
  }

  function serviceChoice(service, opts) {
    const options = opts || {};
    const name = t("service.names." + service.id);
    const node = h("button", {
      class:
        "choice" +
        (options.variant === "compact" ? " choice--compact" : "") +
        (options.variant === "grid" ? " choice--grid" : "") +
        (options.selected ? " is-selected" : "") +
        (options.disabled ? " is-disabled" : ""),
      type: "button",
      "aria-pressed": options.selected ? "true" : "false",
      "aria-describedby": options.describedBy || null,
      title: options.disabled && options.disabledReason ? options.disabledReason : null,
      disabled: options.disabled ? true : null,
      onclick: options.onSelect || null,
    }, [
      h("span", { class: "choice__media", html: icons.svg(service.icon, { size: 22 }) }),
      h("span", { class: "choice__body" }, [
        h("span", { class: "choice__title" }, name),
        h("span", { class: "choice__meta" }, options.meta || t("service.desc." + service.id)),
      ]),
      h("span", { class: "choice__trail" }, [
        h("span", { class: "chip" }, t("service.duration", { n: service.duration })),
        options.selected
          ? h("span", { html: icons.svg("check-circle", { size: 20 }) })
          : h("span", { html: icons.svg("chevron-right", { size: 18, className: "icon-dir" }) }),
      ]),
    ]);
    return node;
  }

  function branchChoice(branch, opts) {
    const options = opts || {};
    const name = Mawid.i18n.branch(branch.id, "name");
    const address = Mawid.i18n.branch(branch.id, "address");
    const load = options.load || Mawid.scheduling.branchLoad(branch.id);
    const node = h("button", {
      class:
        "choice branch-choice" +
        (options.selected ? " is-selected" : "") +
        (options.disabled ? " is-disabled" : ""),
      type: "button",
      "aria-pressed": options.selected ? "true" : "false",
      "aria-describedby": options.describedBy || null,
      disabled: options.disabled ? true : null,
      onclick: options.onSelect || null,
    }, [
      h("span", { class: "choice__media", html: icons.svg("pin", { size: 22 }) }),
      h("span", { class: "choice__body" }, [
        h("span", { class: "choice__title" }, name),
        h("span", { class: "choice__meta" }, address),
        h("span", { class: "branch-choice__meta" }, [
          h("span", { class: "chip chip--outline" }, t("branch.distance", { km: util.formatNumber(branch.distanceKm, Mawid.i18n.lang) })),
          loadChip(load),
        ]),
      ]),
      h("span", { class: "choice__trail" }, [
        options.selected
          ? h("span", { html: icons.svg("check-circle", { size: 20 }) })
          : h("span", { html: icons.svg("chevron-right", { size: 18, className: "icon-dir" }) }),
      ]),
    ]);
    return node;
  }

  function dayInfoFor(iso) {
    return Mawid.scheduling.dayInfo(iso, { ramadanPreview: store.get().ramadanPreview });
  }

  function dayStrip(opts) {
    const options = opts || {};
    const days = options.days || [];
    const wrap = h("div", { class: "day-strip", role: "group", "aria-label": t("booking.dateLabel") });
    const scroller = h("div", { class: "day-strip__scroll" });
    days.forEach(function (iso) {
      const info = dayInfoFor(iso);
      const selected = options.selected === iso;
      const isToday = iso === util.todayISO();
      const labelParts = [util.longDate(iso, Mawid.i18n.lang)];
      if (isToday) labelParts.push(t("common.today"));
      if (info.closed) labelParts.push(t(info.closedKey));
      if (info.holiday) labelParts.push(t(info.holiday.nameKey));
      const btn = h(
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
          "aria-label": labelParts.join(" — "),
          title: info.closed ? t(info.closedKey) : null,
          "data-iso": iso,
          onclick: function () {
            if (options.onSelect) options.onSelect(iso);
          },
        },
        [
          h("span", { class: "day__weekday" }, util.weekdayShort(iso, Mawid.i18n.lang)),
          h("span", { class: "day__num num" }, String(util.fromISO(iso).getDate())),
          h("span", { class: "day__month" }, util.monthShort(iso, Mawid.i18n.lang)),
          h("span", { class: "day__flag", "aria-hidden": "true" }, isToday ? t("common.today") : info.holiday ? t("booking.closedShort") : info.closed ? t("booking.closedShort") : ""),
        ]
      );
      scroller.appendChild(btn);
      if (selected) {
        setTimeout(function () {
          btn.scrollIntoView({ inline: "center", block: "nearest", behavior: "auto" });
        }, 20);
      }
    });
    wrap.appendChild(scroller);
    return wrap;
  }

  function slotGrid(opts) {
    const options = opts || {};
    const slots = options.slots || [];
    const wrap = h("div", { class: "slot-wrap" });
    const baseId = util.uid("slots");
    const groups = [
      { key: "morning", label: t("slot.morning"), test: function (slot) { return util.minutesFromTime(slot.time) < 12 * 60; } },
      { key: "afternoon", label: t("slot.afternoon"), test: function (slot) { return util.minutesFromTime(slot.time) >= 12 * 60; } },
    ];

    groups.forEach(function (group) {
      const groupSlots = slots.filter(group.test);
      if (!groupSlots.length) return;
      const titleId = baseId + "-" + group.key;
      const section = h("div", { class: "slot-group", role: "group", "aria-labelledby": titleId }, [
        h("h3", { class: "slot-group__title", id: titleId }, group.label),
      ]);
      const grid = h("div", { class: "slot-grid" });
      groupSlots.forEach(function (slot) {
        const disabled = slot.status !== "open";
        const selected = options.selected === slot.time;
        const reason = slot.reason ? t(slot.reason) : "";
        grid.appendChild(
          h(
            "button",
            {
              class: "slot" + (selected ? " is-selected" : "") + (disabled ? " is-disabled" : ""),
              type: "button",
              disabled: disabled,
              "aria-pressed": selected ? "true" : "false",
              "aria-label":
                slot.time + " — " + (disabled ? reason || t("booking.slotFull") : t("a11y.slotAvailable")),
              title: disabled ? reason || t("booking.slotFull") : null,
              "data-time": slot.time,
              onclick: function () {
                if (options.onSelect) options.onSelect(slot.time);
              },
            },
            [
              h("span", { class: "slot__time num" }, slot.time),
              disabled
                ? h("span", { class: "slot__meta" }, slot.status === "full" ? t("booking.slotFull") : reason)
                : h("span", { class: "slot__meta" }, t("common.free")),
            ]
          )
        );
      });
      section.appendChild(grid);
      wrap.appendChild(section);
    });

    if (!slots.length) {
      wrap.appendChild(
        empty({
          icon: "clock",
          title: options.emptyTitle || t("booking.noSlots"),
          body: options.emptyBody || t("booking.noSlotsHint"),
        })
      );
    }
    return wrap;
  }

  function summary(rows, opts) {
    const options = opts || {};
    const list = rows || [];
    const wrap = h("div", {
      class: "kv-list" + (options.className ? " " + options.className : ""),
      role: "group",
      "aria-label": options.label || null,
    });
    list.forEach(function (row) {
      if (!row) return;
      wrap.appendChild(
        h("div", { class: "kv" + (row.className ? " " + row.className : "") }, [
          h("span", { class: "kv__key" }, row.key),
          h("span", { class: "kv__value" }, valueNode(row.value)),
        ])
      );
    });
    return wrap;
  }

  function statusPill(status) {
    const map = {
      upcoming: { tone: "ok", key: "appointments.statusUpcoming" },
      past: { tone: "outline", key: "appointments.statusPast" },
      cancelled: { tone: "danger", key: "appointments.statusCancelled" },
      confirmed: { tone: "ok", key: "admin.statusConfirmed" },
      arrived: { tone: "brand", key: "admin.statusArrived" },
      served: { tone: "outline", key: "admin.statusServed" },
      noShow: { tone: "danger", key: "admin.statusNoShow" },
    };
    const item = map[status] || map.upcoming;
    return h("span", { class: "chip chip--" + item.tone }, t(item.key));
  }

  function qrBlock(text, opts) {
    const options = opts || {};
    const encoded = Mawid.qr.encode(text);
    const svg = Mawid.qr.toSVG(encoded, { moduleSize: 4, dark: "#0e1f1b", light: "#ffffff" });
    const frame = h("div", { class: "qr-frame", html: svg });
    frame.setAttribute("role", "img");
    frame.setAttribute("aria-label", options.label || t("booking.qrHint"));
    const wrap = h("div", { class: "qr-card" }, [frame]);
    if (options.caption) wrap.appendChild(h("p", { class: "qr-card__caption" }, options.caption));
    return wrap;
  }

  const PRIORITIES = ["senior", "disability", "pregnant"];

  /* Arabic-script detection: a value with no Arabic but digits and neutral
     separators (phone numbers, time ranges, codes) must stay LTR even when the
     page is RTL, otherwise bidi reorders the groups. */
  const ARABIC_SCRIPT = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFC]/;

  function plainNumeric(value) {
    return typeof value === "string" && /[0-9]/.test(value) && !ARABIC_SCRIPT.test(value);
  }

  function valueNode(value) {
    if (plainNumeric(value)) return h("span", { class: "ltr-nums" }, value);
    return value;
  }

  function priorityOptions(selected, onSelect) {
    const wrap = h("div", { class: "priority-grid", role: "group", "aria-label": t("booking.priorityTitle") });
    PRIORITIES.forEach(function (key) {
      const icon = key === "senior" ? "senior" : key === "disability" ? "accessibility" : "heart";
      wrap.appendChild(
        h(
          "button",
          {
            class: "priority-option" + (selected === key ? " is-selected" : ""),
            type: "button",
            "aria-pressed": selected === key ? "true" : "false",
            "data-priority": key,
            onclick: function () {
              if (onSelect) onSelect(selected === key ? null : key);
            },
          },
          [
            h("span", { class: "priority-option__icon", html: icons.svg(icon, { size: 22 }) }),
            h("span", {}, t("booking.priority" + key.charAt(0).toUpperCase() + key.slice(1))),
          ]
        )
      );
    });
    return wrap;
  }

  /** A responsive service picker built from the shared choice row. */
  function serviceGrid(services, opts) {
    const options = opts || {};
    const wrap = h("div", {
      class: "service-grid",
      role: "group",
      "aria-label": options.label || t("service.eyebrow"),
    });
    (services || []).forEach(function (service) {
      let disabled = false;
      if (Array.isArray(options.disabled)) disabled = options.disabled.indexOf(service.id) > -1;
      else if (typeof options.disabled === "function") disabled = !!options.disabled(service);
      wrap.appendChild(
        serviceChoice(service, {
          variant: "grid",
          selected: options.selected === service.id,
          disabled: disabled,
          disabledReason: options.disabledReason || null,
          meta: options.meta ? options.meta(service) : null,
          onSelect: options.onSelect
            ? function () {
                options.onSelect(service.id);
              }
            : null,
        })
      );
    });
    return wrap;
  }

  /** Icon + label + value row. Anchor when href is set, button when onClick is. */
  function infoRow(opts) {
    const options = opts || {};
    const interactive = !!(options.href || options.onClick);
    const tag = options.href ? "a" : options.onClick ? "button" : "div";
    const node = h(tag, {
      class: "info-row" + (interactive ? " info-row--link" : "") + (options.className ? " " + options.className : ""),
      href: options.href || null,
      type: !options.href && options.onClick ? "button" : null,
      onclick: options.onClick || null,
    });
    if (options.icon) {
      node.appendChild(h("span", { class: "info-row__icon", html: icons.svg(options.icon, { size: 20 }) }));
    }
    node.appendChild(
      h("span", { class: "info-row__body" }, [
        options.label ? h("span", { class: "info-row__label" }, options.label) : null,
        h("span", { class: "info-row__value" }, options.value === undefined || options.value === null ? "" : valueNode(options.value)),
      ])
    );
    if (options.trail) {
      node.appendChild(h("span", { class: "info-row__trail" }, options.trail));
    } else if (interactive) {
      node.appendChild(
        h("span", { class: "info-row__trail", html: icons.svg("chevron-right", { size: 18, className: "icon-dir" }) })
      );
    }
    return node;
  }

  /** Compact metric card for the branch dashboard and next-appointment summaries. */
  function kpi(opts) {
    const options = opts || {};
    const card = h("div", {
      class: "kpi card card--tight" + (options.className ? " " + options.className : ""),
      role: "group",
      "aria-label": options.label || null,
    });
    card.appendChild(
      h("div", { class: "kpi__head" }, [
        h("span", { class: "kpi__label" }, options.label || ""),
        options.icon ? h("span", { class: "kpi__icon", html: icons.svg(options.icon, { size: 18 }) }) : null,
      ])
    );
    const value = h("div", { class: "kpi__value num" }, valueNode(String(options.value === undefined || options.value === null ? "" : options.value)));
    if (options.live) value.setAttribute("aria-live", "polite");
    card.appendChild(value);
    if (options.meta || options.delta) {
      const meta = h("div", { class: "kpi__meta" });
      if (options.delta) {
        const tone = options.deltaTone === "warn" || options.deltaTone === "danger" ? options.deltaTone : "ok";
        meta.appendChild(
          h("span", { class: "kpi__delta kpi__delta--" + tone }, [
            h("span", { html: icons.svg(options.deltaDown ? "chevron-down" : "chevron-up", { size: 14 }) }),
            h("span", { class: "ltr-nums" }, String(options.delta)),
          ])
        );
      }
      if (options.meta) meta.appendChild(h("span", {}, options.meta));
      card.appendChild(meta);
    }
    return card;
  }

  function daysFrom(startIso, count) {
    const days = [];
    for (let i = 0; i < count; i++) days.push(util.addDays(startIso, i));
    return days;
  }

  function sectionHead(title, action) {
    return h("div", { class: "section__head" }, [
      h("h2", {}, title),
      action || null,
    ]);
  }

  function formError(id, message) {
    return h("p", { class: "field__error", id: id, role: "alert" }, [h("span", { html: icons.svg("alert", { size: 16 }) }), message]);
  }

  function isValidDzPhone(value) {
    const digits = String(value || "").replace(/[^\d]/g, "");
    if (digits.length === 10) return /^0(5|6|7)\d{8}$/.test(digits);
    if (digits.length === 12 && digits.indexOf("213") === 0) {
      return /^213(5|6|7)\d{8}$/.test(digits);
    }
    return false;
  }

  Mawid.ui = {
    pageHead,
    stepper,
    notice,
    empty,
    loadChip,
    serviceChoice,
    branchChoice,
    dayStrip,
    slotGrid,
    summary,
    statusPill,
    qrBlock,
    priorityOptions,
    serviceGrid,
    infoRow,
    kpi,
    daysFrom,
    dayInfoFor,
    sectionHead,
    formError,
    isValidDzPhone,
    PRIORITIES,
  };
})((window.Mawid = window.Mawid || {}));
