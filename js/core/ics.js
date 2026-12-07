/* ==========================================================================
   Calendar export (.ics). Algeria is UTC+1 year-round, so times are emitted
   as UTC and every calendar app reads them correctly.
   ========================================================================== */
(function (Mawid) {
  "use strict";

  const util = Mawid.util;

  function pad(value) {
    return value < 10 ? "0" + value : String(value);
  }

  function utcStamp(date) {
    return (
      date.getUTCFullYear() +
      pad(date.getUTCMonth() + 1) +
      pad(date.getUTCDate()) +
      "T" +
      pad(date.getUTCHours()) +
      pad(date.getUTCMinutes()) +
      pad(date.getUTCSeconds()) +
      "Z"
    );
  }

  /** Algiers wall-clock (UTC+1) → UTC date. */
  function algiersDate(iso, time) {
    const parts = iso.split("-").map(Number);
    const clock = time.split(":").map(Number);
    return new Date(Date.UTC(parts[0], parts[1] - 1, parts[2], clock[0] - 1, clock[1], 0));
  }

  function escapeText(value) {
    return String(value || "")
      .replace(/\\/g, "\\\\")
      .replace(/;/g, "\\;")
      .replace(/,/g, "\\,")
      .replace(/\n/g, "\\n");
  }

  /** Fold at 73 UTF-8 bytes, never splitting a character. */
  function fold(line) {
    const encoder = new TextEncoder();
    const out = [];
    let current = "";
    let bytes = 0;
    Array.from(line).forEach(function (ch) {
      const size = encoder.encode(ch).length;
      if (bytes + size > 73) {
        out.push(current);
        current = " ";
        bytes = 1;
      }
      current += ch;
      bytes += size;
    });
    out.push(current);
    return out.join("\r\n");
  }

  function build(appointment, options) {
    const opts = options || {};
    const lang = opts.lang || "ar";
    const start = algiersDate(appointment.date, appointment.time);
    const end = new Date(start.getTime() + (opts.duration || 30) * 60000);
    const summary = (lang === "fr" ? "Rendez-vous " : "موعد ") + (opts.serviceName || "") + " — " + (opts.branchName || "");
    const description =
      (lang === "fr" ? "Numéro de réservation : " : "رقم الحجز: ") +
      appointment.number +
      "\n" +
      (lang === "fr" ? "Prototype Mawid — données fictives." : "نموذج موعد — بيانات وهمية.");
    const lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Mawid//Prototype//" + String(lang).toUpperCase(),
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
      "BEGIN:VEVENT",
      "UID:" + appointment.id + "@mawid.prototype",
      "DTSTAMP:" + utcStamp(new Date()),
      "DTSTART:" + utcStamp(start),
      "DTEND:" + utcStamp(end),
      "SUMMARY:" + escapeText(summary),
      "LOCATION:" + escapeText(opts.address || ""),
      "DESCRIPTION:" + escapeText(description),
      "STATUS:CONFIRMED",
      "BEGIN:VALARM",
      "TRIGGER:-PT24H",
      "ACTION:DISPLAY",
      "DESCRIPTION:" + escapeText(lang === "fr" ? "Rappel de rendez-vous" : "تذكير بالموعد"),
      "END:VALARM",
      "END:VEVENT",
      "END:VCALENDAR",
    ];
    return lines.map(fold).join("\r\n");
  }

  function download(appointment, options) {
    const content = build(appointment, options);
    const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "mawid-" + appointment.number + ".ics";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1500);
    void util;
  }

  Mawid.ics = { build, download };
})((window.Mawid = window.Mawid || {}));
