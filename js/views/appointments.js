/* Placeholder — replaced during the build. */
(function (Mawid) {
  "use strict";
  Mawid.views = Mawid.views || {};

  Mawid.views.appointments = {
    render: function (root) {
      root.appendChild(
        Mawid.ui.empty({
          icon: "info",
          title: Mawid.i18n.t("nav.appointments"),
          body: "Placeholder screen",
        })
      );
    },
  };
})(window.Mawid);

(function (Mawid) {
  Mawid.views.appointmentDetail = {
    render: function (root) {
      root.appendChild(Mawid.ui.empty({ icon: "calendar", title: "Detail", body: "Placeholder" }));
    },
  };
})(window.Mawid);
