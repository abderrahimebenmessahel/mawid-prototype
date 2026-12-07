/* ==========================================================================
   Fake dataset. Everything here is invented for the demo.
   Display copy lives in js/core/i18n.js; this file holds structure only.
   ========================================================================== */
(function (Mawid) {
  "use strict";

  const BRANCHES = [
    {
      id: "b1",
      distanceKm: 0.8,
      phone: "+213 21 63 12 40",
      coords: { x: 41, y: 46 },
      services: ["cash", "deposit", "open", "loan", "card", "cheque", "islamic", "advice"],
    },
    {
      id: "b2",
      distanceKm: 2.3,
      phone: "+213 21 77 08 15",
      coords: { x: 58, y: 34 },
      services: ["cash", "deposit", "card", "cheque", "advice"],
    },
    {
      id: "b3",
      distanceKm: 3.6,
      phone: "+213 21 24 55 90",
      coords: { x: 70, y: 55 },
      services: ["cash", "deposit", "open", "card", "advice"],
    },
    {
      id: "b4",
      distanceKm: 5.1,
      phone: "+213 21 58 33 27",
      coords: { x: 30, y: 63 },
      services: ["cash", "deposit", "loan", "islamic", "advice"],
    },
    {
      id: "b5",
      distanceKm: 6.4,
      phone: "+213 41 32 19 06",
      coords: { x: 14, y: 30 },
      services: ["cash", "deposit", "open", "loan", "card", "islamic"],
    },
    {
      id: "b6",
      distanceKm: 9.8,
      phone: "+213 31 92 44 71",
      coords: { x: 82, y: 26 },
      services: ["cash", "deposit", "open", "advice"],
    },
    {
      id: "b7",
      distanceKm: 12.2,
      phone: "+213 38 40 27 53",
      coords: { x: 76, y: 74 },
      services: ["cash", "deposit", "card", "cheque"],
    },
    {
      id: "b8",
      distanceKm: 15.7,
      phone: "+213 36 61 08 39",
      coords: { x: 20, y: 82 },
      services: ["cash", "deposit", "loan", "islamic", "advice"],
    },
  ];

  /* One service per id; duration drives the slot engine. */
  const SERVICES = [
    { id: "cash", duration: 10, icon: "cash", priorityEligible: true },
    { id: "deposit", duration: 15, icon: "deposit" },
    { id: "open", duration: 45, icon: "account" },
    { id: "loan", duration: 40, icon: "loan" },
    { id: "card", duration: 15, icon: "card" },
    { id: "cheque", duration: 20, icon: "cheque" },
    { id: "islamic", duration: 40, icon: "islamic" },
    { id: "advice", duration: 25, icon: "advice" },
  ];

  /* Documents shown after confirmation, per service. */
  const DOCUMENTS = {
    cash: ["id", "card"],
    deposit: ["id", "account", "cash"],
    open: ["id", "address", "income", "photos"],
    loan: ["id", "income", "statements"],
    card: ["id", "receipt"],
    cheque: ["id", "receipt"],
    islamic: ["id", "income", "project"],
    advice: ["id"],
  };

  /* Fixed public holidays (demo calendar) + one clearly-labelled sample day. */
  const FIXED_HOLIDAYS = [
    { date: "2026-01-01", nameKey: "newYear" },
    { date: "2026-05-01", nameKey: "labourDay" },
    { date: "2026-07-05", nameKey: "independenceDay" },
    { date: "2026-11-01", nameKey: "revolutionDay" },
    { date: "2027-01-01", nameKey: "newYear" },
    { date: "2027-05-01", nameKey: "labourDay" },
    { date: "2027-07-05", nameKey: "independenceDay" },
    { date: "2027-11-01", nameKey: "revolutionDay" },
  ];

  /* Sample closure always visible in the picker (labelled as demo data). */
  const SAMPLE_HOLIDAY_OFFSET = 4;

  /* Approximate Ramadan window used by the scheduler. */
  const RAMADAN = [
    { start: "2027-02-18", end: "2027-03-19" },
    { start: "2028-02-06", end: "2028-03-06" },
  ];

  /* Seed appointments so the demo has a history on first load. */
  const SEED_APPOINTMENTS = [
    { id: "a1", relativeDay: 2, time: "10:00", service: "cash", branchId: "b1", status: "upcoming", priority: null, forSelf: true },
    { id: "a2", relativeDay: 6, time: "09:20", service: "card", branchId: "b3", status: "upcoming", priority: "senior", forSelf: false, guestKey: "appointments.guestMother" },
    { id: "a3", relativeDay: -9, time: "11:40", service: "advice", branchId: "b1", status: "past", priority: null, forSelf: true },
    { id: "a4", relativeDay: -21, time: "14:00", service: "deposit", branchId: "b2", status: "cancelled", priority: null, forSelf: true },
  ];

  /* Admin: counters, seeded schedule, KPIs, heatmap. */
  const ADMIN_COUNTERS = [
    { id: "g1", label: "G1", service: "cash" },
    { id: "g2", label: "G2", service: "deposit" },
    { id: "g3", label: "G3", service: "open" },
    { id: "g4", label: "G4", service: "card" },
    { id: "g5", label: "G5", service: "advice" },
    { id: "gp", label: "P", service: "priority", priority: true },
  ];

  const ADMIN_SCHEDULE = [
    { counter: "g1", start: "08:20", minutes: 20, service: "cash", ref: "A-1042", priority: false },
    { counter: "g1", start: "08:45", minutes: 15, service: "deposit", ref: "A-1047", priority: false },
    { counter: "g1", start: "09:10", minutes: 25, service: "cash", ref: "A-1055", priority: true },
    { counter: "g1", start: "09:50", minutes: 20, service: "cash", ref: "A-1061", priority: false },
    { counter: "g1", start: "10:20", minutes: 30, service: "card", ref: "A-1068", priority: false },
    { counter: "g1", start: "11:15", minutes: 20, service: "cash", ref: "A-1074", priority: false },
    { counter: "g1", start: "13:10", minutes: 25, service: "deposit", ref: "A-1089", priority: false },
    { counter: "g1", start: "14:00", minutes: 20, service: "cash", ref: "A-1096", priority: false },

    { counter: "g2", start: "08:30", minutes: 35, service: "deposit", ref: "A-1044", priority: false },
    { counter: "g2", start: "09:30", minutes: 20, service: "deposit", ref: "A-1050", priority: false },
    { counter: "g2", start: "10:10", minutes: 45, service: "cheque", ref: "A-1059", priority: true },
    { counter: "g2", start: "11:30", minutes: 40, service: "deposit", ref: "A-1071", priority: false },
    { counter: "g2", start: "13:40", minutes: 25, service: "deposit", ref: "A-1091", priority: false },

    { counter: "g3", start: "08:40", minutes: 45, service: "open", ref: "A-1045", priority: false },
    { counter: "g3", start: "09:45", minutes: 40, service: "loan", ref: "A-1053", priority: false },
    { counter: "g3", start: "10:50", minutes: 45, service: "open", ref: "A-1063", priority: true },
    { counter: "g3", start: "13:20", minutes: 40, service: "islamic", ref: "A-1088", priority: false },
    { counter: "g3", start: "14:20", minutes: 30, service: "open", ref: "A-1099", priority: false },

    { counter: "g4", start: "08:15", minutes: 15, service: "card", ref: "A-1041", priority: false },
    { counter: "g4", start: "09:00", minutes: 20, service: "cheque", ref: "A-1048", priority: false },
    { counter: "g4", start: "09:40", minutes: 15, service: "card", ref: "A-1054", priority: false },
    { counter: "g4", start: "10:30", minutes: 30, service: "cheque", ref: "A-1066", priority: true },
    { counter: "g4", start: "11:40", minutes: 15, service: "card", ref: "A-1073", priority: false },
    { counter: "g4", start: "13:30", minutes: 20, service: "card", ref: "A-1090", priority: false },

    { counter: "g5", start: "08:50", minutes: 25, service: "advice", ref: "A-1046", priority: false },
    { counter: "g5", start: "09:35", minutes: 25, service: "advice", ref: "A-1052", priority: false },
    { counter: "g5", start: "10:40", minutes: 30, service: "advice", ref: "A-1062", priority: true },
    { counter: "g5", start: "11:50", minutes: 25, service: "advice", ref: "A-1075", priority: false },
    { counter: "g5", start: "13:50", minutes: 25, service: "advice", ref: "A-1092", priority: false },

    { counter: "gp", start: "08:30", minutes: 20, service: "cash", ref: "P-201", priority: true },
    { counter: "gp", start: "09:20", minutes: 25, service: "deposit", ref: "P-204", priority: true },
    { counter: "gp", start: "10:30", minutes: 30, service: "advice", ref: "P-208", priority: true },
    { counter: "gp", start: "11:45", minutes: 20, service: "cash", ref: "P-212", priority: true },
  ];

  /* 5 weekdays x 9 working hours, 0..100 load. */
  const ADMIN_HEATMAP = [
    [18, 34, 52, 68, 61, 44, 30, 22, 12],
    [22, 41, 63, 79, 72, 52, 34, 24, 14],
    [16, 30, 48, 59, 55, 38, 26, 18, 10],
    [25, 47, 70, 88, 81, 58, 36, 25, 15],
    [12, 24, 39, 50, 46, 32, 21, 14, 8],
  ];

  const ADMIN_KPIS = {
    bookings: 64,
    noShowRate: 8.4,
    avgWaitMin: 17,
    peakHour: "10:00",
    bookingsDelta: 12,
    waitDelta: -3,
    hourly: [3, 6, 9, 12, 14, 11, 8, 6, 4],
  };

  const QUEUE_SEED = { position: 4, aheadMinutes: 12, ticket: "A-1042" };

  const ADMIN_TABLE = [
    { time: "08:15", customer: "A. Benali", service: "card", counter: "G4", status: "served" },
    { time: "08:40", customer: "K. Mansouri", service: "open", counter: "G3", status: "served" },
    { time: "09:10", customer: "N. Haddad", service: "cash", counter: "G1", status: "served" },
    { time: "09:30", customer: "S. Boumediene", service: "deposit", counter: "G2", status: "served" },
    { time: "10:10", customer: "L. Cherif", service: "cheque", counter: "G2", status: "arrived" },
    { time: "10:30", customer: "M. Ouali", service: "advice", counter: "G5", status: "arrived" },
    { time: "11:15", customer: "R. Belkacem", service: "cash", counter: "G1", status: "confirmed" },
    { time: "13:20", customer: "H. Zerrouki", service: "islamic", counter: "G3", status: "confirmed" },
    { time: "14:00", customer: "T. Ait Ali", service: "cash", counter: "G1", status: "noShow" },
  ];

  Mawid.data = {
    BRANCHES,
    SERVICES,
    DOCUMENTS,
    FIXED_HOLIDAYS,
    SAMPLE_HOLIDAY_OFFSET,
    RAMADAN,
    SEED_APPOINTMENTS,
    ADMIN_COUNTERS,
    ADMIN_SCHEDULE,
    ADMIN_HEATMAP,
    ADMIN_KPIS,
    QUEUE_SEED,
    ADMIN_TABLE,
  };
})((window.Mawid = window.Mawid || {}));
