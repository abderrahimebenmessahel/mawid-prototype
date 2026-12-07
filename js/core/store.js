/* ==========================================================================
   App state: one object, localStorage persistence, tiny pub/sub.
   ========================================================================== */
(function (Mawid) {
  "use strict";

  const util = Mawid.util;
  const data = Mawid.data;

  const STORAGE_KEY = "mawid.state.v1";

  function nextOpenISO(fromISO, offset) {
    let iso = util.addDays(fromISO, offset);
    for (let i = 0; i < 12; i++) {
      const day = Mawid.scheduling.dayInfo(iso, {});
      if (!day.closed) return iso;
      iso = util.addDays(iso, 1);
    }
    return iso;
  }

  function seedAppointments() {
    const today = util.todayISO();
    return data.SEED_APPOINTMENTS.map(function (item) {
      const iso = nextOpenISO(today, item.relativeDay);
      return {
        id: item.id,
        number: String(4100 + Math.floor(util.seededUnit(item.id) * 800)),
        branchId: item.branchId,
        serviceId: item.service,
        date: iso,
        time: item.time,
        status: item.status,
        priority: item.priority,
        forSelf: item.forSelf,
        guestKey: item.guestKey || null,
        name: item.forSelf ? "أمينة بوزيد" : "",
        phone: "0551 24 78 90",
        note: "",
        reminder: "sms",
        createdRel: item.relativeDay,
      };
    });
  }

  const defaults = {
    simple: false,
    theme: "system",
    ramadanPreview: false,
    reminder: "sms",
    appointments: null, /* filled on boot */
    settings: {
      counters: 5,
      slotMinutes: 20,
      serviceDuration: 20,
      open: "08:00",
      close: "16:00",
    },
    draft: null,
    lastBookingId: null,
    seenIntro: false,
  };

  let state = null;
  const listeners = [];

  function load() {
    let stored = null;
    try {
      stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    } catch (error) {
      stored = null;
    }
    const base = Object.assign({}, defaults, {
      settings: Object.assign({}, defaults.settings),
      appointments: seedAppointments(),
    });
    if (stored && Array.isArray(stored.appointments)) {
      state = Object.assign(base, stored, {
        settings: Object.assign({}, defaults.settings, stored.settings || {}),
        appointments: stored.appointments,
      });
    } else {
      state = base;
    }
  }

  let saveTimer = null;
  function persist() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch (error) {
        /* private mode / file:// restrictions — the demo keeps working in memory */
      }
    }, 120);
  }

  function get() {
    if (!state) load();
    return state;
  }

  function set(patch) {
    const current = get();
    state = Object.assign({}, current, patch);
    persist();
    listeners.forEach(function (fn) {
      fn(state, patch);
    });
  }

  function subscribe(fn) {
    listeners.push(fn);
    return function () {
      const index = listeners.indexOf(fn);
      if (index > -1) listeners.splice(index, 1);
    };
  }

  function reset() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (error) {
      /* ignore */
    }
    state = Object.assign({}, defaults, {
      settings: Object.assign({}, defaults.settings),
      appointments: seedAppointments(),
    });
    persist();
    listeners.forEach(function (fn) {
      fn(state, null);
    });
  }

  function newBookingNumber() {
    const used = get().appointments.map(function (item) {
      return Number(item.number);
    });
    let candidate = 4100 + Math.floor(Math.random() * 800);
    let guard = 0;
    while (used.indexOf(candidate) > -1 && guard < 50) {
      candidate = 4100 + Math.floor(Math.random() * 800);
      guard++;
    }
    return String(candidate);
  }

  function addAppointment(draft) {
    const appointment = {
      id: util.uid("ap"),
      number: newBookingNumber(),
      branchId: draft.branchId,
      serviceId: draft.serviceId,
      date: draft.date,
      time: draft.time,
      status: "upcoming",
      priority: draft.priority || null,
      forSelf: draft.forSelf !== false,
      guestName: draft.guestName || "",
      name: draft.name,
      phone: draft.phone,
      note: draft.note || "",
      reminder: draft.reminder || get().reminder,
      createdAt: new Date().toISOString(),
    };
    set({
      appointments: [appointment].concat(get().appointments),
      lastBookingId: appointment.id,
      draft: null,
    });
    return appointment;
  }

  function updateAppointment(id, patch) {
    const appointments = get().appointments.map(function (item) {
      return item.id === id ? Object.assign({}, item, patch) : item;
    });
    set({ appointments: appointments });
    return appointments.find(function (item) {
      return item.id === id;
    });
  }

  function cancelAppointment(id) {
    return updateAppointment(id, { status: "cancelled" });
  }

  /** Drop a draft booking that was never really shown to the customer. */
  function removeAppointment(id) {
    set({
      appointments: get().appointments.filter(function (item) {
        return item.id !== id;
      }),
    });
  }

  function appointmentById(id) {
    return get().appointments.find(function (item) {
      return item.id === id;
    });
  }

  function upcoming() {
    return get()
      .appointments.filter(function (item) {
        return item.status === "upcoming";
      })
      .sort(function (a, b) {
        return (a.date + a.time).localeCompare(b.date + b.time);
      });
  }

  /** Fills the draft one step at a time so Back never loses answers. */
  function setDraft(patch) {
    const draft = Object.assign({}, get().draft || {}, patch);
    set({ draft: draft });
    return draft;
  }

  function clearDraft() {
    set({ draft: null });
  }

  Mawid.store = {
    get,
    set,
    subscribe,
    reset,
    load,
    addAppointment,
    updateAppointment,
    cancelAppointment,
    removeAppointment,
    appointmentById,
    upcoming,
    setDraft,
    clearDraft,
    seedAppointments,
    STORAGE_KEY,
  };
})((window.Mawid = window.Mawid || {}));
