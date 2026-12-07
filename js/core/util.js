/* ==========================================================================
   Small utilities: DOM, dates, deterministic randomness, formatting.
   ========================================================================== */
(function (Mawid) {
  "use strict";

  const MS_DAY = 86400000;

  /* --- DOM ----------------------------------------------------------------- */
  function qs(sel, root) {
    return (root || document).querySelector(sel);
  }
  function qsa(sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  }

  /** Tiny hyperscript: h("button", { class: "btn", onclick: fn }, "Label") */
  function h(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        const value = attrs[key];
        if (value === null || value === undefined || value === false) return;
        if (key === "class") node.className = value;
        else if (key === "html") node.innerHTML = value;
        else if (key === "text") node.textContent = value;
        else if (key.slice(0, 2) === "on" && typeof value === "function") {
          node.addEventListener(key.slice(2).toLowerCase(), value);
        } else if (key === "dataset") {
          Object.keys(value).forEach(function (k) {
            node.dataset[k] = value[k];
          });
        } else if (value === true) node.setAttribute(key, "");
        else node.setAttribute(key, value);
      });
    }
    appendChildren(node, children);
    return node;
  }

  function appendChildren(node, children) {
    if (children === null || children === undefined) return;
    if (Array.isArray(children)) {
      children.forEach(function (child) {
        appendChildren(node, child);
      });
    } else if (children instanceof Node) {
      node.appendChild(children);
    } else {
      node.appendChild(document.createTextNode(String(children)));
    }
  }

  function clear(node) {
    while (node && node.firstChild) node.removeChild(node.firstChild);
    return node;
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  /* --- Dates --------------------------------------------------------------- */
  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function toISO(date) {
    return date.getFullYear() + "-" + pad2(date.getMonth() + 1) + "-" + pad2(date.getDate());
  }

  function fromISO(iso) {
    const parts = String(iso).split("-").map(Number);
    return new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0, 0);
  }

  function todayISO() {
    return toISO(new Date());
  }

  function addDays(iso, days) {
    const date = fromISO(iso);
    date.setDate(date.getDate() + days);
    return toISO(date);
  }

  function diffDays(fromIso, toIsoValue) {
    return Math.round((fromISO(toIsoValue) - fromISO(fromIso)) / MS_DAY);
  }

  function weekday(iso) {
    return fromISO(iso).getDay(); /* 0 Sun … 6 Sat */
  }

  function minutesFromTime(time) {
    const parts = String(time).split(":").map(Number);
    return parts[0] * 60 + (parts[1] || 0);
  }

  function timeFromMinutes(total) {
    return pad2(Math.floor(total / 60)) + ":" + pad2(total % 60);
  }

  function nowMinutes() {
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes();
  }

  function locale(lang) {
    return lang === "fr" ? "fr-DZ" : "ar-DZ-u-nu-latn";
  }

  /* Explicit Arabic names: ICU spells الاثنين with a hamza, which is wrong. */
  const AR_DAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
  const AR_MONTHS = [
    "جانفي", "فيفري", "مارس", "أفريل", "ماي", "جوان",
    "جويلية", "أوت", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر",
  ];

  function formatDate(iso, lang, options) {
    const date = fromISO(iso);
    if (lang === "fr") return new Intl.DateTimeFormat(locale(lang), options).format(date);
    if (options && options.month && !options.weekday) {
      return AR_MONTHS[date.getMonth()];
    }
    if (options && options.weekday && options.day && options.month) {
      return AR_DAYS[date.getDay()] + "، " + date.getDate() + " " + AR_MONTHS[date.getMonth()] +
        (options.year ? " " + date.getFullYear() : "");
    }
    return new Intl.DateTimeFormat(locale(lang), options).format(date);
  }

  function longDate(iso, lang) {
    return formatDate(iso, lang, { weekday: "long", day: "numeric", month: "long" });
  }

  function fullDate(iso, lang) {
    return formatDate(iso, lang, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  }

  function weekdayShort(iso, lang) {
    if (lang !== "fr") return AR_DAYS[fromISO(iso).getDay()];
    return formatDate(iso, lang, { weekday: "short" });
  }

  function monthShort(iso, lang) {
    if (lang !== "fr") return AR_MONTHS[fromISO(iso).getMonth()];
    return formatDate(iso, lang, { month: "short" });
  }

  function formatNumber(value, lang) {
    return new Intl.NumberFormat(locale(lang), { maximumFractionDigits: 1 }).format(value);
  }

  /* --- Deterministic randomness ------------------------------------------- */
  function hash(str) {
    let value = 2166136261;
    for (let i = 0; i < str.length; i++) {
      value ^= str.charCodeAt(i);
      value = Math.imul(value, 16777619);
    }
    return value >>> 0;
  }

  function seededUnit(key) {
    return hash(key) / 4294967295;
  }

  function uid(prefix) {
    return (prefix || "id") + "-" + Math.random().toString(36).slice(2, 9);
  }

  /* --- Misc ---------------------------------------------------------------- */
  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function debounce(fn, wait) {
    let timer = null;
    return function () {
      const args = arguments;
      const self = this;
      clearTimeout(timer);
      timer = setTimeout(function () {
        fn.apply(self, args);
      }, wait);
    };
  }

  function prefersReducedMotion() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  /** Speak text when the browser has a matching voice; otherwise stay silent. */
  function speak(text, lang) {
    if (!("speechSynthesis" in window) || !text) return false;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = lang === "fr" ? "fr-FR" : "ar-SA";
      utterance.rate = 0.92;
      utterance.pitch = 1;
      const voices = window.speechSynthesis.getVoices();
      const match = voices.find(function (voice) {
        return voice.lang && voice.lang.toLowerCase().indexOf(lang === "fr" ? "fr" : "ar") === 0;
      });
      if (match) utterance.voice = match;
      window.speechSynthesis.speak(utterance);
      return true;
    } catch (error) {
      return false;
    }
  }

  function stopSpeaking() {
    if ("speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (error) {
        /* no-op */
      }
    }
  }

  Mawid.util = {
    MS_DAY,
    qs,
    qsa,
    h,
    clear,
    escapeHtml,
    pad2,
    toISO,
    fromISO,
    todayISO,
    addDays,
    diffDays,
    weekday,
    minutesFromTime,
    timeFromMinutes,
    nowMinutes,
    locale,
    formatDate,
    longDate,
    fullDate,
    weekdayShort,
    monthShort,
    formatNumber,
    hash,
    seededUnit,
    uid,
    clamp,
    debounce,
    prefersReducedMotion,
    speak,
    stopSpeaking,
  };
})((window.Mawid = window.Mawid || {}));
