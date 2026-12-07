/* ==========================================================================
   Branches — wilaya filter, schematic map with pins, branch cards.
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

  let instance = null;

  function telHref(phone) {
    return "tel:" + String(phone || "").replace(/[^\d+]/g, "");
  }

  function mapArt() {
    return (
      '<svg class="br-map__art" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">' +
      '<defs><pattern id="mawid-brmap-grid" width="8" height="8" patternUnits="userSpaceOnUse">' +
      '<path d="M8 0H0V8" fill="none" stroke="currentColor" stroke-opacity="0.09" stroke-width="0.4"/>' +
      "</pattern></defs>" +
      '<rect width="100" height="100" fill="url(#mawid-brmap-grid)"/>' +
      '<path class="br-map__coast" d="M0 22C16 24 25 33 37 39S55 44 64 58 77 76 100 81V100H0Z"/>' +
      '<path class="br-map__road" d="M8 90C28 78 36 62 52 54S76 41 92 12"/>' +
      '<path class="br-map__road" d="M12 30C31 42 52 40 68 46S84 61 91 78"/>' +
      '<path class="br-map__road br-map__road--soft" d="M22 12C33 30 44 36 58 34S82 32 96 40"/>' +
      "</svg>"
    );
  }

  function wilayaGroups() {
    const order = [];
    const counts = {};
    Mawid.data.BRANCHES.forEach(function (branch) {
      const name = Mawid.i18n.branch(branch.id, "wilaya");
      if (!counts[name]) {
        counts[name] = 0;
        order.push(name);
      }
      counts[name] += 1;
    });
    return { order: order, counts: counts };
  }

  function create(root) {
    Mawid.shell.setLayout({ wide: true });
    root.classList.add("view-account", "view-branches");

    const groups = wilayaGroups();
    const state = {
      filter: "all",
      disposed: false,
      flashTimer: null,
      chips: [],
      cards: null,
      pins: [],
      map: null,
    };

    const wrap = h("div", { class: "br-page" });
    root.appendChild(wrap);

    wrap.appendChild(
      ui.pageHead({
        title: t("branches.title"),
        sub: t("branches.subtitle", {
          count: util.formatNumber(Mawid.data.BRANCHES.length, Mawid.i18n.lang),
          wilayas: util.formatNumber(groups.order.length, Mawid.i18n.lang),
        }),
      })
    );

    /* --- Map ------------------------------------------------------------- */
    const mapPanel = h("section", {
      class: "card br-map",
      "aria-labelledby": "br-map-title",
    });
    mapPanel.appendChild(
      h("div", { class: "br-map__head" }, [
        h("div", {}, [
          h("h2", { class: "br-map__title", id: "br-map-title" }, t("branches.mapTitle")),
          h("p", { class: "br-map__hint small muted" }, t("branches.mapHint")),
        ]),
        h("span", { class: "br-map__badge chip chip--outline" }, [
          h("span", { html: icons.svg("map", { size: 14 }) }),
          t("branches.title"),
        ]),
      ])
    );

    const canvas = h("div", {
      class: "br-map__canvas",
      role: "group",
      "aria-label": t("branches.mapTitle"),
      html: mapArt(),
    });
    state.map = canvas;

    Mawid.data.BRANCHES.forEach(function (branch) {
      const pin = h(
        "button",
        {
          class: "br-pin",
          type: "button",
          style: "left:" + branch.coords.x + "%;top:" + branch.coords.y + "%",
          "aria-label": Mawid.i18n.branch(branch.id, "name"),
          "aria-pressed": "false",
          "aria-controls": "branch-card-" + branch.id,
          dataset: { branch: branch.id },
          onclick: function () {
            selectBranch(branch);
          },
        },
        [
          h("span", { class: "br-pin__dot", "aria-hidden": "true" }),
          h("span", { class: "br-pin__label", "aria-hidden": "true" }, Mawid.i18n.branch(branch.id, "short")),
        ]
      );
      state.pins.push(pin);
      canvas.appendChild(pin);
    });

    mapPanel.appendChild(canvas);
    wrap.appendChild(mapPanel);

    /* --- List column ------------------------------------------------------ */
    const column = h("div", { class: "br-column" });
    wrap.appendChild(column);

    const filterRow = h("div", {
      class: "br-filter",
      role: "group",
      "aria-label": t("branches.filterLabel"),
    });

    function addChip(value, label, count) {
      const chip = h(
        "button",
        {
          class: "br-chip",
          type: "button",
          "aria-pressed": String(state.filter === value),
          dataset: { wilaya: value },
          onclick: function () {
            setFilter(value);
          },
        },
        [
          h("span", {}, label),
          h("span", { class: "br-chip__count num" }, String(count)),
        ]
      );
      state.chips.push({ value: value, el: chip });
      filterRow.appendChild(chip);
    }

    addChip("all", t("branches.allWilayas"), Mawid.data.BRANCHES.length);
    groups.order.forEach(function (name) {
      addChip(name, name, groups.counts[name]);
    });
    column.appendChild(filterRow);

    const cardsHost = h("div", { class: "br-cards" });
    state.cards = cardsHost;
    column.appendChild(cardsHost);

    function syncChips() {
      state.chips.forEach(function (chip) {
        chip.el.setAttribute("aria-pressed", String(chip.value === state.filter));
      });
    }

    function setFilter(value) {
      if (state.filter === value) return;
      state.filter = value;
      syncChips();
      paintCards();
    }

    function highlightPin(branchId) {
      let active = null;
      state.pins.forEach(function (pin) {
        const on = pin.dataset.branch === branchId;
        pin.setAttribute("aria-pressed", String(on));
        if (on) active = pin;
      });
      return active;
    }

    function flashCard(card) {
      if (!card) return;
      if (state.flashTimer) window.clearTimeout(state.flashTimer);
      card.classList.remove("is-flash");
      void card.offsetWidth;
      card.classList.add("is-flash");
      state.flashTimer = window.setTimeout(function () {
        state.flashTimer = null;
        card.classList.remove("is-flash");
      }, 1600);
    }

    function selectBranch(branch) {
      highlightPin(branch.id);
      const wilaya = Mawid.i18n.branch(branch.id, "wilaya");
      if (state.filter !== "all" && state.filter !== wilaya) {
        state.filter = "all";
        syncChips();
        paintCards();
      }
      const card = document.getElementById("branch-card-" + branch.id);
      if (!card) return;
      flashCard(card);
      card.scrollIntoView({
        behavior: util.prefersReducedMotion() ? "auto" : "smooth",
        block: "center",
        inline: "nearest",
      });
    }

    function openOnMap(branch) {
      highlightPin(branch.id);
      if (state.map) {
        state.map.scrollIntoView({
          behavior: util.prefersReducedMotion() ? "auto" : "smooth",
          block: "center",
          inline: "nearest",
        });
      }
    }

    function branchCard(branch, today) {
      const load = scheduling.branchLoad(branch.id);
      const nowMinutes = util.nowMinutes();
      const open = !today.closed && nowMinutes >= today.openMin && nowMinutes < today.closeMin;

      const hoursText = today.closed
        ? t("booking.closedDay") + " — " + t(today.closedKey)
        : t("branch.todayHours", {
            open: util.timeFromMinutes(today.openMin),
            close: util.timeFromMinutes(today.closeMin),
          });

      const card = h("article", {
        class: "card br-card",
        id: "branch-card-" + branch.id,
        dataset: { branch: branch.id },
      });

      card.appendChild(
        h("div", { class: "br-card__head" }, [
          h("span", {
            class: "br-card__media",
            html: icons.svg("pin", { size: 22 }),
          }),
          h("div", { class: "br-card__body" }, [
            h("h3", { class: "br-card__name" }, Mawid.i18n.branch(branch.id, "name")),
            h("p", { class: "br-card__addr" }, Mawid.i18n.branch(branch.id, "address")),
          ]),
          h("span", { class: "chip chip--" + (open ? "ok" : "outline") + " br-card__state" }, [
            h("span", { class: "dot", "aria-hidden": "true" }),
            open ? t("branches.openNow") : t("branches.closedNow"),
          ]),
        ])
      );

      const meta = h("div", { class: "br-card__meta" }, [
        h("span", { class: "chip chip--outline" }, [
          h("span", { html: icons.svg("pin", { size: 14 }) }),
          t("branch.distance", {
            km: util.formatNumber(branch.distanceKm, Mawid.i18n.lang),
          }),
        ]),
        h("span", { class: "br-card__load" }, [
          h("span", { class: "br-card__label" }, t("branches.load")),
          ui.loadChip(load),
        ]),
      ]);
      card.appendChild(meta);

      card.appendChild(
        h("p", { class: "br-card__hours" }, [
          h("span", { html: icons.svg("clock", { size: 16 }) }),
          h("span", { class: "br-card__label" }, t("branches.hours")),
          h("strong", { class: "br-card__hours-value" }, hoursText),
        ])
      );

      card.appendChild(
        h("div", { class: "br-card__phone-row" }, [
          h("span", { class: "br-card__label" }, t("branches.phone")),
          h(
            "a",
            {
              class: "br-card__phone",
              href: telHref(branch.phone),
              "aria-label": t("branches.phone") + " — " + branch.phone,
            },
            [
              h("span", { html: icons.svg("phone", { size: 15 }) }),
              h("span", { class: "mono ltr-nums" }, branch.phone),
            ]
          ),
          h(
            "button",
            {
              class: "br-card__map-link",
              type: "button",
              onclick: function () {
                openOnMap(branch);
              },
            },
            [
              h("span", { html: icons.svg("map", { size: 15 }) }),
              t("branches.viewOnMap"),
            ]
          ),
        ])
      );

      const services = branch.services || [];
      if (services.length) {
        const chips = h("div", { class: "br-card__services" });
        services.slice(0, 4).forEach(function (id) {
          chips.appendChild(h("span", { class: "chip chip--outline" }, t("service.names." + id)));
        });
        if (services.length > 4) {
          const rest = services.slice(4).map(function (id) {
            return t("service.names." + id);
          });
          chips.appendChild(
            h("span", { class: "chip chip--outline br-card__more" }, [
              "+" + (services.length - 4),
              h("span", { class: "visually-hidden" }, " — " + rest.join(", ")),
            ])
          );
        }
        card.appendChild(
          h("div", { class: "br-card__services-block" }, [
            h("span", { class: "br-card__label" }, t("branches.services")),
            chips,
          ])
        );
      }

      card.appendChild(
        h("div", { class: "br-card__actions" }, [
          h(
            "a",
            {
              class: "btn btn-primary",
              href: "#/book/branch",
              onclick: function () {
                store.setDraft({ branchId: branch.id });
              },
            },
            [
              h("span", { html: icons.svg("calendar-plus", { size: 18 }) }),
              t("branches.bookHere"),
            ]
          ),
          h(
            "a",
            {
              class: "btn btn-secondary",
              href: telHref(branch.phone),
            },
            [
              h("span", { html: icons.svg("phone", { size: 18 }) }),
              t("branches.call"),
            ]
          ),
        ])
      );

      return card;
    }

    function paintCards() {
      util.clear(cardsHost);
      const today = scheduling.dayInfo(util.todayISO(), {
        ramadanPreview: store.get().ramadanPreview,
      });
      const visible = Mawid.data.BRANCHES.filter(function (branch) {
        return (
          state.filter === "all" ||
          Mawid.i18n.branch(branch.id, "wilaya") === state.filter
        );
      });

      if (!visible.length) {
        cardsHost.appendChild(
          ui.empty({
            icon: "pin",
            title: t("branches.noResults"),
            body: t("branches.noResultsBody"),
            action: {
              label: t("branches.allWilayas"),
              onClick: function () {
                setFilter("all");
              },
            },
          })
        );
        return;
      }

      const list = h("div", { class: "br-list" });
      visible.forEach(function (branch) {
        list.appendChild(branchCard(branch, today));
      });
      cardsHost.appendChild(list);
    }

    paintCards();

    return {
      destroy: function () {
        state.disposed = true;
        if (state.flashTimer) window.clearTimeout(state.flashTimer);
        state.flashTimer = null;
      },
    };
  }

  Mawid.views = Mawid.views || {};

  Mawid.views.branches = {
    render: function (root) {
      if (instance) instance.destroy();
      instance = create(root);
    },
    destroy: function () {
      if (instance) {
        instance.destroy();
        instance = null;
      }
    },
  };
})((window.Mawid = window.Mawid || {}));
