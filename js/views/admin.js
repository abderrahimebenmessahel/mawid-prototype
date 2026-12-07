/* ==========================================================================
   Branch admin dashboard — counter timeline, KPIs, heatmap, settings.
   Desktop-first, usable at 360px. All numbers are fake.
   ========================================================================== */
(function (Mawid) {
  "use strict";

  const util = Mawid.util;
  const h = util.h;
  const icons = Mawid.icons;
  const t = function () {
    return Mawid.i18n.t.apply(null, arguments);
  };
  const data = Mawid.data;
  const ui = Mawid.ui;

  const DAY_START = 8 * 60;
  const DAY_END = 16 * 60;
  const DAY_SPAN = DAY_END - DAY_START;

  const state = {
    tab: "overview",
    counters: 5,
    duration: 20,
    slot: 20,
    open: "08:00",
    close: "16:00",
    walkIns: [],
  };

  let panelHost = null;

  /* --- Chrome --------------------------------------------------------------- */
  function brandLockup() {
    return h("a", { class: "adm-brand", href: "#/home", "aria-label": t("brand.name") }, [
      h("span", { class: "adm-brand__mark", "aria-hidden": "true" }, h("span", {
        html:
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" width="21" height="21">' +
          '<rect x="3" y="5.5" width="18" height="13" rx="3.2"/>' +
          '<path d="M9.5 5.5v13" stroke-dasharray="1.6 2.2"/>' +
          '<circle cx="15.4" cy="12" r="1.5" fill="currentColor" stroke="none"/></svg>',
      })),
      h("span", { class: "adm-brand__text" }, [
        h("span", { class: "adm-brand__name" }, t("brand.name")),
        h("span", { class: "adm-brand__sub" }, t("admin.title")),
      ]),
    ]);
  }

  function langSwitch() {
    const group = h("div", { class: "lang-switch", role: "group", "aria-label": t("common.language") });
    [
      { code: "ar", label: "AR" },
      { code: "fr", label: "FR" },
    ].forEach(function (item) {
      group.appendChild(
        h("button", {
          type: "button",
          "aria-pressed": String(Mawid.i18n.lang === item.code),
          onclick: function () {
            if (Mawid.i18n.lang !== item.code) Mawid.i18n.setLang(item.code);
          },
        }, item.label)
      );
    });
    return group;
  }

  function themeButton() {
    const theme = Mawid.store.get().theme || "system";
    const icon = theme === "dark" ? "moon" : theme === "light" ? "sun" : "monitor";
    return h("button", {
      class: "icon-btn icon-btn--outline",
      type: "button",
      "aria-label": t("common.theme"),
      html: icons.svg(icon, { size: 18 }),
      onclick: function () {
        const order = ["system", "light", "dark"];
        Mawid.shell.applyTheme(order[(order.indexOf(theme) + 1) % order.length]);
        Mawid.router.refresh();
      },
    });
  }

  function topbar() {
    const bar = h("header", { class: "adm-bar" });
    const inner = h("div", { class: "adm-bar__inner" }, [
      brandLockup(),
      h("span", { class: "adm-bar__divider", "aria-hidden": "true" }),
      h("div", { class: "adm-bar__titles" }, [
        h("h1", { class: "adm-bar__title" }, t("admin.title")),
        h("p", { class: "adm-bar__sub" }, t("admin.subtitle")),
      ]),
      h("span", { class: "grow" }),
      h("div", { class: "adm-bar__meta" }, [
        h("span", { class: "chip chip--outline" }, [
          h("span", { html: icons.svg("calendar", { size: 15 }) }),
          util.longDate(util.todayISO(), Mawid.i18n.lang),
        ]),
        h("span", { class: "chip chip--ok" }, [
          h("span", { class: "dot", "aria-hidden": "true" }),
          t("admin.live"),
        ]),
      ]),
      h("div", { class: "adm-bar__actions" }, [
        langSwitch(),
        themeButton(),
        h("a", {
          class: "icon-btn icon-btn--outline",
          href: "#/home",
          "aria-label": t("nav.home"),
          html: icons.svg("home", { size: 18 }),
        }),
      ]),
    ]);
    bar.appendChild(inner);

    const tabs = h("nav", { class: "adm-tabs", role: "tablist", "aria-label": t("admin.nav") });
    [
      { id: "overview", icon: "grid" },
      { id: "schedule", icon: "list" },
      { id: "settings", icon: "settings" },
    ].forEach(function (tab) {
      tabs.appendChild(
        h("button", {
          class: "adm-tab",
          type: "button",
          role: "tab",
          id: "adm-tab-" + tab.id,
          "aria-selected": String(state.tab === tab.id),
          "aria-controls": "adm-panel",
          onclick: function (event) {
            state.tab = tab.id;
            Array.prototype.forEach.call(tabs.children, function (child) {
              child.setAttribute("aria-selected", String(child === event.currentTarget));
            });
            renderPanel();
          },
        }, [h("span", { html: icons.svg(tab.icon, { size: 17 }) }), t("admin." + tab.id)])
      );
    });
    bar.appendChild(tabs);
    return bar;
  }

  /* --- KPI ------------------------------------------------------------------ */
  function sparkline(values) {
    const width = 132;
    const height = 34;
    const pad = 3;
    const max = Math.max.apply(null, values);
    const min = Math.min.apply(null, values);
    const span = max - min || 1;
    const points = values.map(function (value, index) {
      return [
        pad + (index * (width - pad * 2)) / (values.length - 1),
        height - pad - ((value - min) / span) * (height - pad * 2),
      ];
    });
    const line = points
      .map(function (point, index) {
        return (index ? "L" : "M") + point[0].toFixed(1) + " " + point[1].toFixed(1);
      })
      .join(" ");
    const area = line + " L" + (width - pad) + " " + height + " L" + pad + " " + height + " Z";
    const last = points[points.length - 1];
    return (
      '<svg class="adm-spark" viewBox="0 0 ' + width + " " + height +
      '" preserveAspectRatio="none" aria-hidden="true">' +
      '<path d="' + area + '" fill="var(--brand-tint)"/>' +
      '<path d="' + line + '" fill="none" stroke="var(--brand)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="' + last[0] + '" cy="' + last[1] + '" r="2.5" fill="var(--brand)"/>' +
      "</svg>"
    );
  }

  function kpiCard(options) {
    const card = h("article", { class: "adm-kpi" });
    card.appendChild(h("span", { class: "adm-kpi__label" }, options.label));
    card.appendChild(
      h("div", { class: "adm-kpi__row" }, [
        h("strong", { class: "adm-kpi__value num" }, options.value),
        options.delta
          ? h("span", { class: "chip chip--" + (options.deltaTone || "ok") }, [
              h("span", { "aria-hidden": "true" }, options.deltaArrow || ""),
              options.delta,
            ])
          : null,
      ])
    );
    if (options.spark) {
      card.appendChild(h("span", { class: "adm-kpi__spark", html: sparkline(options.spark) }));
    }
    if (options.foot) card.appendChild(h("span", { class: "adm-kpi__foot" }, options.foot));
    return card;
  }

  function kpiGrid() {
    const kpis = data.ADMIN_KPIS;
    const grid = h("div", { class: "adm-kpis" });
    grid.appendChild(
      kpiCard({
        label: t("admin.kpiBookings"),
        value: String(kpis.bookings),
        delta: t("admin.deltaUp", { n: kpis.bookingsDelta }),
        deltaArrow: "↑ ",
        spark: kpis.hourly,
        foot: t("admin.vsYesterday"),
      })
    );
    grid.appendChild(
      kpiCard({
        label: t("admin.kpiNoShow"),
        value: util.formatNumber(kpis.noShowRate, Mawid.i18n.lang) + "%",
        delta: "−0.6",
        foot: t("admin.vsYesterday"),
      })
    );
    grid.appendChild(
      kpiCard({
        label: t("admin.kpiWait"),
        value: util.formatNumber(kpis.avgWaitMin, Mawid.i18n.lang) + " " + t("admin.minutesShort"),
        delta: t("admin.deltaDown", { n: Math.abs(kpis.waitDelta) }),
        deltaArrow: "↓ ",
        foot: t("admin.vsYesterday"),
      })
    );
    grid.appendChild(
      kpiCard({
        label: t("admin.kpiPeak"),
        value: kpis.peakHour,
        foot: t("admin.heatmapHint"),
      })
    );
    return grid;
  }

  /* --- Timeline ------------------------------------------------------------- */
  function blockPosition(block) {
    const start = util.minutesFromTime(block.start) - DAY_START;
    const offset = util.clamp((start / DAY_SPAN) * 100, 0, 100);
    const width = util.clamp((block.minutes / DAY_SPAN) * 100, 0.9, 100 - offset);
    return { offset: offset, width: width };
  }

  function timelineBlock(block) {
    const pos = blockPosition(block);
    const serviceName = block.priority
      ? t("admin.priorityCounter") + " — " + t("service.names." + block.service)
      : t("service.names." + block.service);
    return h("button", {
      class: "adm-block" + (block.priority ? " is-priority" : "") + (block.minutes <= 20 ? " is-short" : ""),
      type: "button",
      style: "--start:" + pos.offset + "%; --len:" + pos.width + "%",
      title: block.start + " · " + serviceName + " · " + block.ref,
      "aria-label": block.start + " — " + serviceName + " — " + block.ref,
      onclick: function () {
        Mawid.shell.toast(block.start + " · " + serviceName + " · " + block.ref, { icon: "info" });
      },
    }, [
      h("span", { class: "adm-block__time num" }, block.start),
      h("span", { class: "adm-block__label" }, serviceName),
    ]);
  }

  function nowPosition() {
    const now = new Date();
    const minutes = now.getHours() * 60 + now.getMinutes();
    return { minutes: minutes, inside: minutes >= DAY_START && minutes <= DAY_END };
  }

  function timelinePanel() {
    const panel = h("section", { class: "adm-panel" });
    panel.appendChild(
      h("div", { class: "adm-panel__head" }, [
        h("div", {}, [
          h("h2", { class: "adm-panel__title" }, t("admin.timelineTitle")),
          h("p", { class: "adm-panel__sub" }, t("admin.timelineHint")),
        ]),
        h("div", { class: "adm-legend" }, [
          h("span", { class: "adm-legend__item" }, [h("span", { class: "adm-legend__swatch" }), t("admin.legendBooked")]),
          h("span", { class: "adm-legend__item" }, [
            h("span", { class: "adm-legend__swatch is-priority" }),
            t("admin.legendPriority"),
          ]),
          h("span", { class: "adm-legend__item" }, [h("span", { class: "adm-legend__line" }), t("admin.legendNow")]),
        ]),
      ])
    );

    const now = nowPosition();
    if (!now.inside) {
      panel.appendChild(ui.notice({ tone: "warn", icon: "clock", body: t("admin.nowOutside") }));
    }

    const timeline = h("div", { class: "adm-timeline" });
    timeline.appendChild(
      h("div", { class: "adm-timeline__head" }, [
        h("span", { class: "adm-timeline__corner" }),
        h("div", { class: "adm-hours" }, ["08", "10", "12", "14", "16"].map(function (hour) {
          return h("span", { class: "adm-hour num" }, hour + ":00");
        })),
      ])
    );

    const body = h("div", { class: "adm-timeline__body" });
    data.ADMIN_COUNTERS.forEach(function (counter) {
      const row = h("div", { class: "adm-row" + (counter.priority ? " is-priority" : "") });
      row.appendChild(
        h("div", { class: "adm-row__label" }, [
          h("span", { class: "adm-row__code" }, counter.label),
          h("span", { class: "adm-row__service" }, counter.priority ? t("admin.priorityCounter") : t("service.names." + counter.service)),
        ])
      );
      const track = h("div", { class: "adm-track" });
      data.ADMIN_SCHEDULE.filter(function (block) {
        return block.counter === counter.id;
      }).forEach(function (block) {
        track.appendChild(timelineBlock(block));
      });
      row.appendChild(track);
      body.appendChild(row);
    });

    const offset = util.clamp(((now.minutes - DAY_START) / DAY_SPAN) * 100, 0, 100);
    body.appendChild(
      h("div", { class: "adm-now-layer" + (now.inside ? "" : " is-outside"), "aria-hidden": "true" }, [
        h("div", { class: "adm-now-track" }, [
          h("div", { class: "adm-now", style: "--now:" + offset }),
        ]),
      ])
    );

    timeline.appendChild(body);
    panel.appendChild(h("div", { class: "adm-timeline-scroll" }, timeline));
    panel.appendChild(h("p", { class: "adm-hint" }, t("admin.blockHint")));
    return panel;
  }

  /* --- Heatmap -------------------------------------------------------------- */
  function heatColor(value) {
    const pct = util.clamp(Math.round(value), 4, 92);
    return "color-mix(in srgb, var(--brand) " + pct + "%, var(--surface-2))";
  }

  function heatmapPanel() {
    const days = t("admin.heatmapDays").split("|");
    const hours = ["08", "09", "10", "11", "12", "13", "14", "15", "16"];
    const panel = h("section", { class: "adm-panel" });
    panel.appendChild(
      h("div", { class: "adm-panel__head" }, [
        h("div", {}, [
          h("h2", { class: "adm-panel__title" }, t("admin.heatmapTitle")),
          h("p", { class: "adm-panel__sub" }, t("admin.heatmapHint")),
        ]),
        h("div", { class: "adm-scale", "aria-hidden": "true" }, [
          h("span", {}, t("admin.heatmapLow")),
          h("span", { class: "adm-scale__bar" }),
          h("span", {}, t("admin.heatmapHigh")),
        ]),
      ])
    );

    const grid = h("div", { class: "adm-heat" });
    grid.appendChild(h("span", { class: "adm-heat__corner" }));
    hours.forEach(function (hour) {
      grid.appendChild(h("span", { class: "adm-heat__hour num" }, hour));
    });

    data.ADMIN_HEATMAP.forEach(function (row, rowIndex) {
      grid.appendChild(h("span", { class: "adm-heat__day" }, days[rowIndex] || String(rowIndex + 1)));
      row.forEach(function (value, colIndex) {
        const label = (days[rowIndex] || "") + " " + hours[colIndex] + ":00 — " + value + "%";
        grid.appendChild(
          h("span", {
            class: "adm-heat__cell" + (value > 70 ? " is-hot" : ""),
            style: "background:" + heatColor(value),
            title: label,
            "aria-label": label,
            role: "img",
          })
        );
      });
    });
    panel.appendChild(grid);
    return panel;
  }

  /* --- Table ---------------------------------------------------------------- */
  function tablePanel() {
    const panel = h("section", { class: "adm-panel" });
    panel.appendChild(
      h("div", { class: "adm-panel__head" }, [
        h("div", {}, [
          h("h2", { class: "adm-panel__title" }, t("admin.tableTitle")),
          h("p", { class: "adm-panel__sub" }, t("admin.demoNote")),
        ]),
        h("button", {
          class: "btn btn-secondary btn--sm",
          type: "button",
          html: icons.svg("plus", { size: 16 }) + "<span>" + t("admin.addWalkIn") + "</span>",
          onclick: function () {
            const now = new Date();
            state.walkIns.unshift({
              time: util.timeFromMinutes(now.getHours() * 60 + now.getMinutes()),
              customer: t("admin.walkInCustomer"),
              service: "advice",
              counter: "G5",
              status: "arrived",
            });
            renderPanel();
            Mawid.shell.toast(t("admin.walkInToast"), { tone: "ok", icon: "check" });
          },
        }),
      ])
    );

    const rows = state.walkIns.concat(data.ADMIN_TABLE);
    const table = h("table", { class: "adm-table" }, [
      h("thead", {}, [
        h("tr", {}, [
          h("th", { scope: "col" }, t("admin.colTime")),
          h("th", { scope: "col" }, t("admin.colCustomer")),
          h("th", { scope: "col" }, t("admin.colService")),
          h("th", { scope: "col" }, t("admin.colCounter")),
          h("th", { scope: "col" }, t("admin.colStatus")),
        ]),
      ]),
    ]);
    const tbody = h("tbody", {});
    if (!rows.length) {
      tbody.appendChild(h("tr", {}, h("td", { colspan: "5", class: "adm-table__empty" }, t("admin.tableEmpty"))));
    }
    rows.forEach(function (row) {
      tbody.appendChild(
        h("tr", {}, [
          h("td", { class: "num" }, row.time),
          h("td", { class: "adm-table__customer" }, row.customer),
          h("td", {}, t("service.names." + row.service)),
          h("td", { class: "num" }, row.counter),
          h("td", {}, ui.statusPill(row.status)),
        ])
      );
    });
    table.appendChild(tbody);
    panel.appendChild(h("div", { class: "adm-table-wrap" }, table));
    return panel;
  }

  /* --- Settings ------------------------------------------------------------- */
  function stepper(label, value, min, max, onChange) {
    return h("div", { class: "adm-field" }, [
      h("span", { class: "adm-field__label" }, label),
      h("div", { class: "adm-stepper" }, [
        h("button", {
          type: "button",
          class: "adm-stepper__btn",
          "aria-label": t("a11y.decrease"),
          disabled: value <= min,
          onclick: function () {
            onChange(value - 1);
          },
        }, "−"),
        h("strong", { class: "adm-stepper__value num" }, String(value)),
        h("button", {
          type: "button",
          class: "adm-stepper__btn",
          "aria-label": t("a11y.increase"),
          disabled: value >= max,
          onclick: function () {
            onChange(value + 1);
          },
        }, "+"),
      ]),
    ]);
  }

  function choiceRow(label, hint, options, value, onChange) {
    return h("div", { class: "adm-field", role: "group", "aria-label": label }, [
      h("span", { class: "adm-field__label" }, label),
      hint ? h("span", { class: "adm-field__hint" }, hint) : null,
      h("div", { class: "segmented" }, options.map(function (option) {
        return h("button", {
          class: "segmented__btn",
          type: "button",
          "aria-pressed": String(option.value === value),
          onclick: function () {
            onChange(option.value);
          },
        }, option.label);
      })),
    ]);
  }

  function settingsPanel() {
    const panel = h("section", { class: "adm-panel adm-panel--settings" });
    panel.appendChild(
      h("div", { class: "adm-panel__head" }, [
        h("div", {}, [
          h("h2", { class: "adm-panel__title" }, t("admin.settingsTitle")),
          h("p", { class: "adm-panel__sub" }, t("admin.settingsHint")),
        ]),
        h("span", { class: "chip chip--warn" }, t("admin.settingsApplied")),
      ])
    );

    const form = h("div", { class: "adm-settings" });
    form.appendChild(
      h("div", { class: "adm-settings__col" }, [
        stepper(t("admin.countersLabel"), state.counters, 3, 8, function (value) {
          state.counters = value;
          renderPanel();
        }),
        h("p", { class: "adm-field__hint" }, t("admin.countersHint")),
        choiceRow(
          t("admin.durationLabel"),
          t("admin.durationHint"),
          [15, 20, 30, 45].map(function (value) {
            return { value: value, label: value + " " + t("common.min") };
          }),
          state.duration,
          function (value) {
            state.duration = value;
            renderPanel();
          }
        ),
        choiceRow(
          t("admin.slotLabel"),
          t("admin.slotHint"),
          [10, 15, 20, 30].map(function (value) {
            return { value: value, label: value + " " + t("common.min") };
          }),
          state.slot,
          function (value) {
            state.slot = value;
            renderPanel();
          }
        ),
      ])
    );

    const hours = h("div", { class: "adm-settings__col" });
    hours.appendChild(
      h("div", { class: "adm-field" }, [
        h("span", { class: "adm-field__label" }, t("admin.hoursLabel")),
        h("span", { class: "adm-field__hint" }, t("admin.hoursHint")),
        h("div", { class: "adm-hours-field" }, [
          h("label", { class: "adm-hours-field__item" }, [
            h("span", {}, t("admin.openLabel")),
            h("select", {
              class: "select",
              onchange: function (event) {
                state.open = event.currentTarget.value;
              },
            }, ["08:00", "08:30", "09:00", "10:00"].map(function (value) {
              return h("option", { value: value, selected: state.open === value }, value);
            })),
          ]),
          h("label", { class: "adm-hours-field__item" }, [
            h("span", {}, t("admin.closeLabel")),
            h("select", {
              class: "select",
              onchange: function (event) {
                state.close = event.currentTarget.value;
              },
            }, ["14:00", "15:00", "16:00", "17:00"].map(function (value) {
              return h("option", { value: value, selected: state.close === value }, value);
            })),
          ]),
        ]),
      ])
    );

    const capacity = state.counters * Math.max(1, Math.round(((16 - 8) * 60) / state.slot));
    hours.appendChild(
      h("div", { class: "adm-capacity" }, [
        h("span", { class: "adm-capacity__label" }, t("admin.capacity")),
        h("strong", { class: "adm-capacity__value num" }, util.formatNumber(capacity, Mawid.i18n.lang)),
        h("span", { class: "adm-capacity__unit" }, t("admin.perDay")),
        h("span", { class: "adm-capacity__hint" }, state.counters + " " + t("admin.ofCounters")),
      ])
    );

    hours.appendChild(
      h("div", { class: "actions" }, [
        h("button", {
          class: "btn btn-primary",
          type: "button",
          html: icons.svg("check", { size: 18 }) + "<span>" + t("admin.save") + "</span>",
          onclick: function () {
            Mawid.shell.toast(t("admin.saved"), { tone: "ok", icon: "check" });
          },
        }),
        h("button", {
          class: "btn btn-secondary",
          type: "button",
          html: icons.svg("refresh", { size: 18 }) + "<span>" + t("admin.reset") + "</span>",
          onclick: function () {
            state.counters = 5;
            state.duration = 20;
            state.slot = 20;
            state.open = "08:00";
            state.close = "16:00";
            renderPanel();
          },
        }),
      ])
    );

    form.appendChild(hours);
    panel.appendChild(form);
    return panel;
  }

  /* --- Compose -------------------------------------------------------------- */
  function panelFor(tab) {
    if (tab === "schedule") {
      return h("div", { class: "adm-stack" }, [timelinePanel(), tablePanel()]);
    }
    if (tab === "settings") return settingsPanel();
    return h("div", { class: "adm-stack" }, [
      kpiGrid(),
      timelinePanel(),
      h("div", { class: "adm-grid-2" }, [heatmapPanel(), tablePanel()]),
    ]);
  }

  function renderPanel() {
    if (!panelHost) return;
    util.clear(panelHost);
    panelHost.setAttribute("aria-labelledby", "adm-tab-" + state.tab);
    panelHost.appendChild(panelFor(state.tab));
  }

  Mawid.views.admin = {
    render: function (root) {
      root.classList.add("view-admin");
      const wrap = h("div", { class: "admin" }, [
        topbar(),
        h("div", {
          class: "adm-content",
          id: "adm-panel",
          role: "tabpanel",
          "aria-labelledby": "adm-tab-" + state.tab,
        }),
        h("footer", { class: "adm-foot" }, [
          h("span", { class: "demo-flag" }, t("admin.demoNote")),
          h("span", {}, t("brand.name") + " · " + t("help.version")),
        ]),
      ]);
      root.appendChild(wrap);
      panelHost = wrap.querySelector(".adm-content");
      renderPanel();
    },
    destroy: function () {
      panelHost = null;
    },
  };

  void DAY_END;
})((window.Mawid = window.Mawid || {}));
