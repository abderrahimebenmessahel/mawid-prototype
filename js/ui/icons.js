/* ==========================================================================
   Inline SVG icon set — 24px grid, 1.75 stroke, no emoji.
   ========================================================================== */
(function (Mawid) {
  "use strict";

  const paths = {
    home: '<path d="M3 10.6 12 3l9 7.6"/><path d="M5.5 9.5V21h13V9.5"/><path d="M9.6 21v-5.4h4.8V21"/>',
    calendar:
      '<rect x="3.2" y="5" width="17.6" height="16" rx="3"/><path d="M8 3v4M16 3v4M3.2 10h17.6"/><path d="M8 14h2M8 18h2M14 14h2M14 18h2"/>',
    pin: '<path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11Z"/><circle cx="12" cy="10" r="2.6"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.3 9.2A2.9 2.9 0 0 1 12 6.6c1.7 0 3 1.1 3 2.6 0 1.9-2.9 2.3-2.9 4"/><path d="M12.1 17.2h.01"/>',
    "arrow-left": '<path d="M19 12H5"/><path d="m11 6-6 6 6 6"/>',
    "arrow-right": '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
    "chevron-right": '<path d="m9 5 7 7-7 7"/>',
    "chevron-left": '<path d="m15 5-7 7 7 7"/>',
    "chevron-down": '<path d="m6 9 6 6 6-6"/>',
    "chevron-up": '<path d="m6 15 6-6 6 6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4.3-4.3"/>',
    phone:
      '<path d="M7 3h3l2 5-2.4 1.5a12 12 0 0 0 5 5L16 12l5 2v3a2 2 0 0 1-2.2 2A17 17 0 0 1 5 5 2 2 0 0 1 7 3Z"/>',
    message:
      '<path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H8l-4 3v-5.4A8.5 8.5 0 0 1 11.5 3h1A8.5 8.5 0 0 1 21 11.5Z"/>',
    monitor: '<rect x="3" y="4" width="18" height="12" rx="2.5"/><path d="M8 20h8M12 16v4"/>',
    ticket:
      '<path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h11A2.5 2.5 0 0 1 20 8.5v1.2a2.3 2.3 0 0 0 0 4.6v1.2a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 15.5v-1.2a2.3 2.3 0 0 0 0-4.6Z"/><path d="M9 9.5v1M9 12.5v1M9 15.5v1" stroke-dasharray="1 1.5"/>',
    user: '<circle cx="12" cy="8" r="3.6"/><path d="M4.6 20.2a7.6 7.6 0 0 1 14.8 0"/>',
    users:
      '<circle cx="9.5" cy="8.5" r="3.2"/><path d="M3 19.6a6.7 6.7 0 0 1 13 0"/><path d="M16 5.6a3.2 3.2 0 0 1 0 6.2"/><path d="M18.4 14.4a6 6 0 0 1 2.6 5"/>',
    check: '<path d="m4.5 12.5 5 5L19.5 6.5"/>',
    "check-circle": '<circle cx="12" cy="12" r="9"/><path d="m8 12.3 2.7 2.7L16.4 9"/>',
    x: '<path d="m6 6 12 12M18 6 6 18"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7.4V12l3.1 2"/>',
    cash: '<rect x="2.6" y="6" width="18.8" height="12" rx="2.5"/><circle cx="12" cy="12" r="2.6"/><path d="M6.4 9.5h.01M17.6 14.5h.01"/>',
    deposit:
      '<path d="M12 3.5v10"/><path d="m8 9.8 4 4 4-4"/><path d="M4 15.5V18a2.5 2.5 0 0 0 2.5 2.5h11A2.5 2.5 0 0 0 20 18v-2.5"/>',
    account:
      '<rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="9" cy="10.4" r="2.1"/><path d="M6 16c.6-1.6 1.7-2.4 3-2.4s2.4.8 3 2.4"/><path d="M15 9.8h3.4M15 13.4h2.6"/>',
    loan: '<path d="M19 5 5 19"/><circle cx="7.6" cy="7.6" r="2.4"/><circle cx="16.4" cy="16.4" r="2.4"/>',
    card: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3 10h18"/><path d="M6.6 15h3.4"/>',
    cheque:
      '<path d="M6.5 3.5h11A2.5 2.5 0 0 1 20 6v15H7.5A3.5 3.5 0 0 1 4 17.5v-11a3 3 0 0 1 2.5-3Z"/><path d="M8 8h8M8 11.5h8M8 15h5"/>',
    islamic:
      '<rect x="6.2" y="6.2" width="11.6" height="11.6" rx="1.6"/><rect x="6.2" y="6.2" width="11.6" height="11.6" rx="1.6" transform="rotate(45 12 12)"/>',
    advice:
      '<path d="M4 5.5h16V16H9.5L4 20Z"/><path d="M8 9.4h8M8 12.4h5"/>',
    qr: '<rect x="3" y="3" width="6.5" height="6.5" rx="1.6"/><rect x="14.5" y="3" width="6.5" height="6.5" rx="1.6"/><rect x="3" y="14.5" width="6.5" height="6.5" rx="1.6"/><path d="M14.5 14.5h2.4v2.4h-2.4zM18.6 18.6h2.4v2.4h-2.4z"/>',
    download: '<path d="M12 3.5v11.5"/><path d="m7 10.7 5 5 5-5"/><path d="M4.5 20.5h15"/>',
    bell: '<path d="M18.2 16.5H5.8c1.3-1.5 1.7-3.2 1.7-5.4a4.5 4.5 0 0 1 9 0c0 2.2.4 3.9 1.7 5.4Z"/><path d="M10 19.4a2.2 2.2 0 0 0 4 0"/>',
    accessibility:
      '<circle cx="12" cy="4" r="1.9"/><path d="M4.5 9.2h15"/><path d="M12 9.2v4.4"/><path d="M12 13.6h4.4l2.6 6"/><circle cx="11" cy="17.6" r="4.2"/>',
    heart: '<path d="M12 20.3s-7.3-4.4-7.3-9.6A3.9 3.9 0 0 1 12 8.1a3.9 3.9 0 0 1 7.3 2.6c0 5.2-7.3 9.6-7.3 9.6Z"/>',
    senior:
      '<circle cx="10.5" cy="4.8" r="2.2"/><path d="M10.5 7.6v6.2"/><path d="m7.6 22 2.9-6 2.9 6"/><path d="M16.8 11.6v10.4"/>',
    settings:
      '<path d="M4 7h7M16.5 7H20"/><circle cx="14" cy="7" r="2.3"/><path d="M4 12h2M10.5 12H20"/><circle cx="8" cy="12" r="2.3"/><path d="M4 17h10M19 17h1"/><circle cx="16.6" cy="17" r="2.3"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2.2M12 19.8V22M4 12H2M22 12h-2M5.6 5.6 4.2 4.2M19.8 19.8l-1.4-1.4M18.4 5.6l1.4-1.4M4.2 19.8l1.4-1.4"/>',
    moon: '<path d="M20 14.6A8.6 8.6 0 0 1 9.4 4 8.6 8.6 0 1 0 20 14.6Z"/>',
    refresh:
      '<path d="M20 11.4A8 8 0 1 0 18.2 17"/><path d="M20 4.5v6h-6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    trash: '<path d="M4 7h16"/><path d="M9 7V4.2h6V7"/><path d="M6.2 7 7.3 21h9.4L17.8 7"/><path d="M10.2 11v6M13.8 11v6"/>',
    printer:
      '<path d="M6.5 9V3h11v6"/><rect x="3.5" y="9" width="17" height="8" rx="2"/><path d="M7 17h10v4H7z"/>',
    volume:
      '<path d="M11 5 6.2 9H3v6h3.2L11 19Z"/><path d="M15.4 9.2a4 4 0 0 1 0 5.6"/><path d="M18 6.6a8 8 0 0 1 0 10.8"/>',
    globe:
      '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3c2.6 2.6 2.6 15.4 0 18M12 3c-2.6 2.6-2.6 15.4 0 18"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.8"/><rect x="14" y="3" width="7" height="7" rx="1.8"/><rect x="3" y="14" width="7" height="7" rx="1.8"/><rect x="14" y="14" width="7" height="7" rx="1.8"/>',
    chart: '<path d="M4 20V9.5M10 20V4.5M16 20v-7M22 20H2"/>',
    alert: '<path d="M12 3.2 21 19.8H3Z"/><path d="M12 9v4.6"/><path d="M12.05 17h.01"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.4"/><path d="M12 7.8h.01"/>',
    map: '<path d="m3 6.5 6-3 6 3 6-3v15l-6 3-6-3-6 3Z"/><path d="M9 3.5v15M15 6.5v15"/>',
    keypad: '<circle cx="6" cy="6" r="1.2"/><circle cx="12" cy="6" r="1.2"/><circle cx="18" cy="6" r="1.2"/><circle cx="6" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="18" cy="12" r="1.2"/><circle cx="6" cy="18" r="1.2"/><circle cx="12" cy="18" r="1.2"/><circle cx="18" cy="18" r="1.2"/>',
    list: '<path d="M4 7h16M4 12h16M4 17h10"/>',
    eye: '<path d="M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>',
    "arrow-up-right": '<path d="M7 17 17 7"/><path d="M8 7h9v9"/>',
    "calendar-plus":
      '<rect x="3.2" y="5" width="17.6" height="16" rx="3"/><path d="M8 3v4M16 3v4M3.2 10h17.6"/><path d="M12 12.6v5M9.5 15.1h5"/>',
    "clock-fast": '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.6 1.7"/><path d="M9 3h6"/>',
    shield: '<path d="M12 3 4.5 6v5.4c0 4.6 3.2 7.7 7.5 9.6 4.3-1.9 7.5-5 7.5-9.6V6Z"/><path d="m8.6 12 2.3 2.3 4.5-4.6"/>',
    "pin-user":
      '<path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11Z"/><circle cx="12" cy="10" r="2.2"/>',
  };

  function svg(name, options) {
    const opts = options || {};
    const size = opts.size || 24;
    const inner = paths[name] || paths.info;
    const label = opts.label;
    const cls = "icon" + (opts.className ? " " + opts.className : "") + (opts.dir ? " icon-dir" : "");
    const a11y = label
      ? ' role="img" aria-label="' + Mawid.util.escapeHtml(label) + '"'
      : ' aria-hidden="true" focusable="false"';
    return (
      '<svg class="' + cls + '" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"' + a11y + ">" +
      inner +
      "</svg>"
    );
  }

  function node(name, options) {
    const wrap = document.createElement("span");
    wrap.innerHTML = svg(name, options);
    return wrap.firstElementChild;
  }

  Mawid.icons = { svg: svg, node: node, names: Object.keys(paths) };
})((window.Mawid = window.Mawid || {}));
