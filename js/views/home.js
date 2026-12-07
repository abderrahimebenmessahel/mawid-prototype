/* ==========================================================================
   Home — greeting, next appointment, three big actions, nearest branch,
   other booking channels and the priority note.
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

  const CALL_NUMBER = "+213 21 63 30 00";
  const CALL_HREF = "tel:+21321633000";

  /** Sunday–Thursday, 08:00–16:00. */
  function openState() {
    const now = new Date();
    const weekday = now.getDay();
    const minutes = now.getHours() * 60 + now.getMinutes();
    const workingDay = weekday !== 5 && weekday !== 6;
    const withinHours = minutes >= 8 * 60 && minutes < 16 * 60;
    return {
      open: workingDay && withinHours,
      closeTime: util.timeFromMinutes(16 * 60),
    };
  }

  function nextAppointment() {
    const upcoming = store.upcoming();
    return upcoming.length ? upcoming[0] : null;
  }

  function nextCard(appointment) {
    const card = h("a", {
      class: "next-card",
      href: "#/appointments/" + encodeURIComponent(appointment.id),
    });
    card.appendChild(
      h("span", { class: "next-card__top" }, [
        h("span", { class: "eyebrow" }, t("home.nextTitle")),
        h("span", { class: "next-card__statuses" }, [
          appointment.priority
            ? h("span", { class: "chip chip--accent" }, t("appointments.priorityTag"))
            : null,
          ui.statusPill(appointment.status),
        ]),
      ])
    );
    card.appendChild(
      h("span", { class: "next-card__title" }, t("service.names." + appointment.serviceId))
    );
    card.appendChild(
      h("span", { class: "next-card__branch" }, Mawid.i18n.branch(appointment.branchId, "name"))
    );
    if (!appointment.forSelf && appointment.guestName) {
      card.appendChild(
        h("span", { class: "next-card__guest" }, t("appointments.guest", { name: appointment.guestName }))
      );
    }
    card.appendChild(
      h("span", { class: "next-card__when" }, [
        h("span", { html: icons.svg("calendar", { size: 18 }) }),
        h("span", {}, util.longDate(appointment.date, Mawid.i18n.lang)),
        h("span", { class: "next-card__dot", "aria-hidden": "true" }, "·"),
        h("strong", { class: "num" }, appointment.time),
      ])
    );
    card.appendChild(
      h("span", { class: "next-card__foot" }, [
        h("span", { class: "next-card__code" }, [
          t("appointments.code"),
          h("strong", { class: "mono" }, appointment.number),
        ]),
        h("span", { class: "next-card__link" }, [
          t("appointments.viewDetails"),
          h("span", { html: icons.svg("chevron-right", { size: 16, className: "icon-dir" }) }),
        ]),
      ])
    );
    return card;
  }

  function emptyNextCard() {
    return h("div", { class: "card next-empty" }, [
      ui.empty({
        icon: "calendar",
        title: t("home.noNextTitle"),
        body: t("home.noNextBody"),
        action: { href: "#/book/branch", label: t("home.emptyAction") },
      }),
    ]);
  }

  function actionRow(options) {
    const tag = options.href ? "a" : "button";
    const node = h(
      tag,
      {
        class: "home-action",
        href: options.href || null,
        type: options.href ? null : "button",
        onclick: options.onClick || null,
      },
      [
        h("span", { class: "home-action__media", html: icons.svg(options.icon, { size: 26 }) }),
        h("span", { class: "home-action__body" }, [
          h("span", { class: "home-action__title" }, options.title),
          h("span", { class: "home-action__sub" }, options.sub),
        ]),
        h("span", { class: "home-action__trail", html: icons.svg("chevron-right", { size: 20, className: "icon-dir" }) }),
      ]
    );
    return node;
  }

  function simpleSwitch() {
    const input = h("input", {
      id: "home-simple-mode",
      type: "checkbox",
      checked: !!store.get().simple,
      onchange: function (event) {
        if (event.currentTarget.checked) {
          Mawid.shell.applySimple(true);
          router.go("/simple");
        } else {
          Mawid.shell.applySimple(false);
        }
      },
    });
    return h("label", { class: "switch home-simple", for: "home-simple-mode" }, [
      h("span", { class: "switch__text" }, [
        h("span", { class: "switch__title" }, t("home.simpleTitle")),
        h("span", { class: "switch__sub" }, t("home.simpleBody")),
      ]),
      input,
      h("span", { class: "switch__track", "aria-hidden": "true" }),
    ]);
  }

  function nearestBranchCard() {
    const branches = Mawid.data.BRANCHES.slice().sort(function (a, b) {
      return a.distanceKm - b.distanceKm;
    });
    const branch = branches[0];
    const state = openState();
    const load = scheduling.branchLoad(branch.id);
    const loadNode = ui.loadChip(load);
    loadNode.title = t("home.loadTitle");
    const card = h("div", { class: "card branch-mini" });
    card.appendChild(
      h("div", { class: "branch-mini__head" }, [
        h("span", { class: "eyebrow" }, t("home.nearest")),
        h("span", { class: "chip chip--" + (state.open ? "ok" : "outline") }, [
          h("span", { class: "dot", "aria-hidden": "true" }),
          state.open ? t("home.openNow") : t("home.closedNow"),
        ]),
      ])
    );
    card.appendChild(
      h("h2", { class: "branch-mini__name" }, Mawid.i18n.branch(branch.id, "name"))
    );
    card.appendChild(
      h("p", { class: "branch-mini__addr" }, Mawid.i18n.branch(branch.id, "address"))
    );
    card.appendChild(
      h("div", { class: "branch-mini__meta" }, [
        h("span", { class: "chip chip--outline" }, t("branch.distance", { km: util.formatNumber(branch.distanceKm, Mawid.i18n.lang) })),
        loadNode,
      ])
    );
    card.appendChild(
      h("div", { class: "branch-mini__hours" }, [
        h("span", { html: icons.svg("clock", { size: 17 }) }),
        h("span", {}, t("branch.openHours") + " · " + t("schedule.openHours")),
      ])
    );
    if (state.open) {
      card.appendChild(
        h("p", { class: "branch-mini__closes" }, t("home.closesAt", { time: state.closeTime }))
      );
    }
    card.appendChild(
      h("a", { class: "branch-mini__link", href: "#/branches" }, [
        h("span", {}, t("nav.branches")),
        h("span", { html: icons.svg("chevron-right", { size: 18, className: "icon-dir" }) }),
      ])
    );
    return card;
  }

  function channelList(close) {
    const channels = [
      { id: "ivr", href: "/ivr", icon: "phone" },
      { id: "sms", href: "/sms", icon: "message" },
      { id: "kiosk", href: "/kiosk", icon: "ticket" },
    ];
    const list = h("div", { class: "sheet-stack" });
    channels.forEach(function (channel) {
      list.appendChild(
        h(
          "button",
          {
            class: "channel-card",
            type: "button",
            onclick: function () {
              if (close) close();
              router.go(channel.href);
            },
          },
          [
            h("span", { class: "channel-card__media", html: icons.svg(channel.icon, { size: 22 }) }),
            h("span", { class: "channel-card__body" }, [
              h("span", { class: "channel-card__title" }, t("channels." + channel.id)),
              h("span", { class: "channel-card__meta" }, t("channels." + channel.id + "Body")),
            ]),
            h("span", { class: "channel-card__trail", html: icons.svg("chevron-right", { size: 18, className: "icon-dir" }) }),
          ]
        )
      );
    });
    return list;
  }

  function openCallSheet() {
    let dialog = null;
    const body = h("div", { class: "sheet-stack" }, [
      h(
        "a",
        { class: "btn btn-primary btn--block btn--lg tel-link", href: CALL_HREF },
        [
          h("span", { html: icons.svg("phone", { size: 22 }) }),
          h("span", { class: "tel-link__num", dir: "ltr" }, CALL_NUMBER),
        ]
      ),
      h("p", { class: "sheet-note" }, t("help.callCenterHours")),
      h("div", { class: "sheet-sep" }, [
        h("span", { class: "eyebrow" }, t("channels.title")),
      ]),
      channelList(function () {
        if (dialog) dialog.close();
      }),
      h("p", { class: "sheet-note sheet-note--small" }, t("channels.note")),
    ]);
    dialog = Mawid.shell.openSheet({
      title: t("help.callCenter"),
      subtitle: CALL_NUMBER,
      body: body,
    });
  }

  function openChannelsSheet() {
    let dialog = null;
    const body = h("div", { class: "sheet-stack" }, [
      channelList(function () {
        if (dialog) dialog.close();
      }),
      h("p", { class: "sheet-note sheet-note--small" }, t("channels.note")),
    ]);
    dialog = Mawid.shell.openSheet({
      title: t("channels.title"),
      subtitle: t("channels.subtitle"),
      body: body,
    });
  }

  Mawid.views.home = {
    render: function (root) {
      root.classList.add("view-home");
      const wrap = h("div", { class: "home" });
      const appointment = nextAppointment();

      wrap.appendChild(
        h("div", { class: "home-top" }, [
          h("div", { class: "home-hero" }, [
            h("span", { class: "eyebrow" }, t("home.greeting")),
            h("h1", { class: "home-hero__title" }, t("home.title")),
            h("p", { class: "home-hero__sub" }, t("home.subtitle")),
          ]),
          appointment ? nextCard(appointment) : emptyNextCard(),
        ])
      );

      wrap.appendChild(
        h("div", { class: "home-actions" }, [
          actionRow({
            href: "#/book/branch",
            icon: "calendar-plus",
            title: t("home.book"),
            sub: t("home.bookSub"),
          }),
          actionRow({
            href: "#/appointments",
            icon: "calendar",
            title: t("home.appointments"),
            sub: t("home.appointmentsSub"),
          }),
          actionRow({
            icon: "phone",
            title: t("home.call"),
            sub: t("home.callSub"),
            onClick: openCallSheet,
          }),
        ])
      );

      wrap.appendChild(simpleSwitch());
      wrap.appendChild(nearestBranchCard());

      wrap.appendChild(
        h(
          "button",
          {
            class: "home-row",
            type: "button",
            onclick: openChannelsSheet,
          },
          [
            h("span", { class: "home-row__media", html: icons.svg("globe", { size: 22 }) }),
            h("span", { class: "home-row__body" }, [
              h("span", { class: "home-row__title" }, t("home.otherWays")),
              h("span", { class: "home-row__meta" }, t("home.otherWaysBody")),
            ]),
            h("span", { class: "home-row__trail", html: icons.svg("chevron-right", { size: 18, className: "icon-dir" }) }),
          ]
        )
      );

      wrap.appendChild(
        ui.notice({
          tone: "accent",
          icon: "accessibility",
          body: t("booking.priorityNotice"),
        })
      );

      root.appendChild(wrap);
    },
    destroy: function () {
      util.stopSpeaking();
    },
  };
})((window.Mawid = window.Mawid || {}));
