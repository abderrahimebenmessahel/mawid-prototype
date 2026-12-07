/* Placeholder — replaced during the build. */
(function (Mawid) {
  "use strict";
  Mawid.views = Mawid.views || {};

  Mawid.views.branches = {
    render: function (root) {
      root.appendChild(
        Mawid.ui.empty({
          icon: "info",
          title: Mawid.i18n.t("nav.branches"),
          body: "Placeholder screen",
        })
      );
    },
  };
})(window.Mawid);
