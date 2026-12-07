/* ==========================================================================
   Help — FAQ accordion, contact channels, priority policy, demo notice.
   ========================================================================== */
(function (Mawid) {
  "use strict";

  const util = Mawid.util;
  const h = util.h;
  const t = function () {
    return Mawid.i18n.t.apply(null, arguments);
  };
  const icons = Mawid.icons;
  const ui = Mawid.ui;

  const CALL_NUMBER = "+213 21 63 30 00";
  const CALL_HREF = "tel:+21321633000";

  let instance = null;

  function sectionHead(title, sub) {
    const head = h("div", { class: "hp-section__head" }, [
      h("h2", { class: "hp-section__title" }, title),
    ]);
    if (sub) head.appendChild(h("p", { class: "hp-section__sub" }, sub));
    return head;
  }

  function faq() {
    const section = h("section", { class: "hp-section", "aria-labelledby": "hp-faq-title" });
    const head = sectionHead(t("help.faqTitle"));
    head.querySelector("h2").id = "hp-faq-title";
    section.appendChild(head);

    const list = h("div", { class: "hp-faq" });
    for (let i = 1; i <= 5; i++) {
      const item = h("details", { class: "hp-faq__item" });
      item.appendChild(
        h("summary", { class: "hp-faq__question" }, [
          h("span", {}, t("help.q" + i)),
          h("span", {
            class: "hp-faq__icon",
            html: icons.svg("chevron-down", { size: 18 }),
          }),
        ])
      );
      item.appendChild(h("p", { class: "hp-faq__answer" }, t("help.a" + i)));
      list.appendChild(item);
    }
    section.appendChild(list);
    return section;
  }

  function contact() {
    const section = h("section", {
      class: "hp-section",
      "aria-labelledby": "hp-contact-title",
    });
    const head = sectionHead(t("help.contactTitle"));
    head.querySelector("h2").id = "hp-contact-title";
    section.appendChild(head);

    const card = h("div", { class: "card hp-contact" });

    card.appendChild(
      h(
        "a",
        {
          class: "hp-contact__row",
          href: CALL_HREF,
        },
        [
          h("span", {
            class: "hp-contact__media",
            html: icons.svg("phone", { size: 20 }),
          }),
          h("span", { class: "hp-contact__body" }, [
            h("span", { class: "hp-contact__label" }, t("help.callCenter")),
            h("span", { class: "hp-contact__value num ltr-nums" }, CALL_NUMBER),
            h("span", { class: "hp-contact__hint" }, t("help.callCenterHours")),
          ]),
          h("span", {
            class: "hp-contact__trail",
            html: icons.svg("chevron-right", { size: 18, className: "icon-dir" }),
          }),
        ]
      )
    );

    card.appendChild(
      h(
        "a",
        {
          class: "hp-contact__row",
          href: "mailto:" + t("help.emailValue"),
        },
        [
          h("span", {
            class: "hp-contact__media",
            html: icons.svg("message", { size: 20 }),
          }),
          h("span", { class: "hp-contact__body" }, [
            h("span", { class: "hp-contact__label" }, t("help.email")),
            h("span", { class: "hp-contact__value mono" }, t("help.emailValue")),
            h("span", { class: "hp-contact__hint" }, t("common.fakeData")),
          ]),
          h("span", {
            class: "hp-contact__trail",
            html: icons.svg("chevron-right", { size: 18, className: "icon-dir" }),
          }),
        ]
      )
    );

    section.appendChild(card);
    return section;
  }

  function otherWays() {
    const section = h("section", {
      class: "hp-section",
      "aria-labelledby": "hp-ways-title",
    });
    const head = sectionHead(t("help.otherWays"), t("help.otherWaysBody"));
    head.querySelector("h2").id = "hp-ways-title";
    section.appendChild(head);

    const channels = [
      { id: "ivr", href: "#/ivr", icon: "phone" },
      { id: "sms", href: "#/sms", icon: "message" },
      { id: "kiosk", href: "#/kiosk", icon: "ticket" },
    ];
    const list = h("div", { class: "hp-channels" });
    channels.forEach(function (channel) {
      list.appendChild(
        h(
          "a",
          {
            class: "hp-channel",
            href: channel.href,
          },
          [
            h("span", {
              class: "hp-channel__media",
              html: icons.svg(channel.icon, { size: 20 }),
            }),
            h("span", { class: "hp-channel__body" }, [
              h("span", { class: "hp-channel__title" }, t("channels." + channel.id)),
              h("span", { class: "hp-channel__meta" }, t("channels." + channel.id + "Body")),
            ]),
            h("span", {
              class: "hp-channel__trail",
              html: icons.svg("chevron-right", { size: 18, className: "icon-dir" }),
            }),
          ]
        )
      );
    });
    section.appendChild(list);
    section.appendChild(
      h("p", { class: "hp-note small muted" }, t("channels.note"))
    );
    return section;
  }

  function priority() {
    return ui.notice({
      tone: "accent",
      icon: "accessibility",
      title: t("help.priorityTitle"),
      body: t("help.priorityBody"),
    });
  }

  function legal() {
    const section = h("section", {
      class: "hp-section",
      "aria-labelledby": "hp-legal-title",
    });
    const card = h("div", { class: "card hp-about" });
    card.appendChild(
      h("div", { class: "hp-about__head" }, [
        h("span", {
          class: "hp-about__media",
          html: icons.svg("shield", { size: 20 }),
        }),
        h("div", {}, [
          h("h2", { class: "hp-about__title", id: "hp-legal-title" }, t("help.legalTitle")),
          h("p", { class: "hp-about__body" }, t("help.legalBody")),
        ]),
      ])
    );
    card.appendChild(
      h("div", { class: "hp-about__meta" }, [
        h("span", { class: "chip chip--outline" }, t("help.version")),
        h("span", { class: "chip chip--outline" }, t("common.fakeData")),
      ])
    );
    section.appendChild(card);
    return section;
  }

  function create(root) {
    root.classList.add("view-account", "view-help");
    const state = { disposed: false };
    const wrap = h("div", { class: "hp-page" });
    root.appendChild(wrap);

    wrap.appendChild(
      ui.pageHead({
        title: t("help.title"),
        sub: t("help.subtitle"),
      })
    );

    wrap.appendChild(faq());
    wrap.appendChild(contact());
    wrap.appendChild(priority());
    wrap.appendChild(otherWays());
    wrap.appendChild(legal());

    return {
      destroy: function () {
        state.disposed = true;
      },
    };
  }

  Mawid.views = Mawid.views || {};

  Mawid.views.help = {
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
