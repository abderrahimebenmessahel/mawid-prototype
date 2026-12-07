/* ==========================================================================
   Scheduling rules: Algerian week, holidays, Ramadan hours, slot capacity.
   Deterministic by design — the same branch/date/service always renders the
   same availability, so screenshots and demos stay stable.
   ========================================================================== */
(function (Mawid) {
  "use strict";

  const util = Mawid.util;
  const data = Mawid.data;

  const RULES = {
    closedWeekdays: [5, 6], /* Friday, Saturday */
    openMin: 8 * 60,
    closeMin: 16 * 60,
    ramadanOpenMin: 8 * 60 + 30,
    ramadanCloseMin: 14 * 60 + 30,
    slotMinutes: 20,
    travelBuffer: 45,
    horizonDays: 30,
  };

  function sampleHolidayISO() {
    /* First working day at least three days out, so the demo always shows it. */
    let iso = util.addDays(util.todayISO(), 3);
    for (let i = 0; i < 10; i++) {
      if (RULES.closedWeekdays.indexOf(util.weekday(iso)) === -1) return iso;
      iso = util.addDays(iso, 1);
    }
    return iso;
  }

  function holidayFor(iso) {
    const fixed = data.FIXED_HOLIDAYS.find(function (item) {
      return item.date === iso;
    });
    if (fixed) return { nameKey: "holiday." + fixed.nameKey, sample: false };
    if (iso === sampleHolidayISO()) return { nameKey: "holiday.sample", sample: true };
    return null;
  }

  function isRamadan(iso, preview) {
    if (preview) return true;
    const inWindow = data.RAMADAN.some(function (range) {
      return iso >= range.start && iso <= range.end;
    });
    return inWindow;
  }

  function dayInfo(iso, opts) {
    const options = opts || {};
    const ramadan = isRamadan(iso, options.ramadanPreview);
    const holiday = holidayFor(iso);
    const closedWeekday = RULES.closedWeekdays.indexOf(util.weekday(iso)) !== -1;
    return {
      iso: iso,
      isToday: iso === util.todayISO(),
      ramadan: ramadan,
      holiday: holiday,
      closedWeekday: closedWeekday,
      closed: closedWeekday || !!holiday,
      closedKey: closedWeekday ? "schedule.weekendClosed" : holiday ? "schedule.holidayClosed" : null,
      openMin: ramadan ? RULES.ramadanOpenMin : RULES.openMin,
      closeMin: ramadan ? RULES.ramadanCloseMin : RULES.closeMin,
    };
  }

  function serviceById(id) {
    return data.SERVICES.find(function (service) {
      return service.id === id;
    });
  }

  function branchById(id) {
    return data.BRANCHES.find(function (branch) {
      return branch.id === id;
    });
  }

  function capacityFor(branchId) {
    return 2 + (util.hash("cap:" + branchId) % 2); /* 2 or 3 */
  }

  function occupancyFactor(minute) {
    const hour = minute / 60;
    if (hour < 9) return 0.5;
    if (hour < 11.5) return 1.15;
    if (hour < 12.5) return 0.7;
    if (hour < 14.5) return 1;
    return 0.55;
  }

  /**
   * Every start time for one day, with a status the grid can render:
   * open | full | late (would run past closing) | past | closed
   */
  function slotsFor(config) {
    const { branchId, serviceId, iso } = config;
    const opts = config.opts || {};
    const info = dayInfo(iso, opts);
    const service = serviceById(serviceId);
    const duration = service ? service.duration : 20;
    const slotMin = opts.slotMinutes || RULES.slotMinutes;
    const capacity = capacityFor(branchId);
    const now = new Date();
    const isToday = iso === util.todayISO();
    const cutoff = now.getHours() * 60 + now.getMinutes() + RULES.travelBuffer;

    const out = [];
    if (info.closed) {
      return { info: info, slots: out };
    }

    for (let minute = info.openMin; minute + duration <= info.closeMin; minute += slotMin) {
      const time = util.timeFromMinutes(minute);
      const key = [branchId, serviceId, iso, time].join("|");
      const base = util.seededUnit(key);
      const forcedFull = util.seededUnit(key + ":f") > 0.84;
      const factor = occupancyFactor(minute);
      let taken = Math.round(base * capacity * factor);
      if (forcedFull) taken = capacity;
      taken = util.clamp(taken, 0, capacity);

      let status = "open";
      let reason = null;
      if (isToday && minute < cutoff) {
        status = "past";
        reason = "schedule.reasonPast";
      } else if (taken >= capacity) {
        status = "full";
        reason = "schedule.reasonFull";
      }

      out.push({
        time: time,
        status: status,
        reason: reason,
        taken: taken,
        capacity: capacity,
        duration: duration,
      });
    }

    return { info: info, slots: out };
  }

  /** First date with at least one bookable slot, within the horizon. */
  function earliest(config) {
    const opts = config.opts || {};
    const from = config.fromIso || util.todayISO();
    for (let i = 0; i < RULES.horizonDays; i++) {
      const iso = util.addDays(from, i);
      const result = slotsFor({
        branchId: config.branchId,
        serviceId: config.serviceId,
        iso: iso,
        opts: opts,
      });
      const open = result.slots.find(function (slot) {
        return slot.status === "open";
      });
      if (open) return { iso: iso, time: open.time, info: result.info };
    }
    return null;
  }

  /** Low / medium / high load for a branch today. */
  function branchLoad(branchId) {
    const score = util.seededUnit("load:" + branchId + ":" + util.todayISO());
    if (score > 0.66) return "high";
    if (score > 0.33) return "medium";
    return "low";
  }

  function demoTodayInfo(opts) {
    return dayInfo(util.todayISO(), opts);
  }

  Mawid.scheduling = {
    RULES,
    dayInfo,
    holidayFor,
    sampleHolidayISO,
    isRamadan,
    slotsFor,
    earliest,
    branchLoad,
    branchById,
    serviceById,
    capacityFor,
    demoTodayInfo,
  };
})((window.Mawid = window.Mawid || {}));
