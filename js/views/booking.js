/* Placeholder — replaced during the build. */
(function (Mawid) {
  "use strict";
  Mawid.views = Mawid.views || {};

  Mawid.views.booking = {
    render: function (root) {
      root.appendChild(
        Mawid.ui.empty({
          icon: "info",
          title: Mawid.i18n.t("nav.home"),
          body: "Placeholder screen",
        })
      );
    },
  };
})(window.Mawid);
