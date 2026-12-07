# Mawid | موعد — appointment prototype

**Live demo:** <https://abderrahimebenmessahel.github.io/mawid-prototype/>

An interactive, presentation-ready prototype of a branch appointment system for an
Algerian public bank. **It is a demo, not a product.** Every branch, customer,
number and chart in it is invented. There is no bank integration of any kind.

> Interactive prototype — fake data. / نموذج تفاعلي — بيانات وهمية.

---

## Run it

### Option 1 — double-click (no server)

Open `index.html` in a browser. That is the whole install.

The app is built with ordered classic scripts instead of ES modules **on purpose**:
browsers block `file://` module loading (CORS), and this prototype has to survive
being opened from a USB stick in a meeting room. Every file is still a small,
single-purpose module registered on the `Mawid` namespace.

### Option 2 — local server

```bash
# Python 3
python -m http.server 8080

# or on Windows
serve.bat
```

Then open <http://localhost:8080>.

A server is only needed if you want to test http-specific behaviour (it changes
nothing in the app).

### Option 3 — GitHub Pages

1. Create a repository and put the **contents of this folder** at its root
   (`index.html` must be at the repo root).
2. Push.
3. Repository → *Settings* → *Pages* → *Build and deployment* →
   *Deploy from a branch* → branch `main`, folder `/ (root)` → *Save*.
4. The site appears at `https://<user>.github.io/<repo>/`.

If you prefer to keep the prototype in a subfolder of a larger repo, copy it to
`/docs` and select `/docs` as the Pages folder instead.

No build step, no npm install, no environment variables.

---

## What to show in five minutes

The floating **Demo** pill (bottom corner) is the presenter remote.

1. **Customer / AR** — Home → *Book an appointment*. Walk the five steps:
   nearest branch, service, day + slot (Fridays/Saturdays and the sample holiday
   are closed; some slots are full), details with a validated 05/06/07 number,
   then the ticket-style confirmation with a real, scannable QR and an `.ics`
   download.
2. **My appointments** — reschedule or cancel (in-page dialog), change the reminder.
3. **I've arrived** — from an appointment detail: check in and watch the queue
   position and estimated wait tick down. It is a simulation.
4. **Other ways to book** — the phone IVR (keypad or keyboard), the SMS
   conversation (`RDV RETRAIT` → `OUI`), and the branch kiosk with the printed
   ticket animation.
5. **Simple mode** — three huge buttons, 20px+ text, one question per screen,
   optional read-aloud.
6. **Admin** — counter timeline with a live "now" line, KPIs, peak heatmap,
   settings panel.
7. Switch to **FR** in the header at any point; `dir` flips to LTR. Toggle the
   theme from the header or the demo panel. "Ramadan preview" in the demo panel
   applies Ramadan opening hours to the picker.

---

## Screens and captures

`screens/` holds 104 captures: every screen below at **360px** and **1280px**, in
**Arabic (RTL)** and **French (LTR)**, plus four dark-theme samples in
`screens/dark/`.

```
screens/live-site-360.png    capture of the deployed site
screens/360/{ar,fr}/…png     phone viewport
screens/1280/{ar,fr}/…png    desktop viewport
screens/report.json          console errors, overflow and raw-key checks
```

| Group | Screens |
| --- | --- |
| Customer | home, booking steps 1–5, appointments, appointment detail, arrival, branches, help |
| States | other-ways drawer, cancel dialog, reschedule sheet |
| Simple mode | hub, service, branch, time, person, success |
| Channels | phone IVR, SMS, kiosk ticket |
| Admin | overview, schedule, settings |

The floating presenter pill is hidden in captures so it never covers the screen;
it is present in the running app. Long screens (confirmation, arrival, admin,
branches) use a taller viewport instead of a full-page stitch, so sticky headers
and the tab bar stay where the browser draws them.

Regenerate them (optional, needs Playwright):

```bash
PLAYWRIGHT_PATH=/path/to/node_modules/playwright node tools/shoot.mjs
```

`tools/shoot.mjs` seeds the fake state, drives the channels to their real states,
and fails the run if a screen overflows horizontally, logs a console error, or
prints a raw translation key.

---

## Structure

```
index.html                 entry; ordered scripts, app shell markup
serve.bat                  one-click local server (Windows)

assets/
  fonts/                   Cairo (AR + Latin) and Inter, vendored woff2
  favicon.svg

css/
  tokens.css               design tokens: colour, type, spacing, radius,
                           elevation, motion, dark theme, simple mode
  base.css                 reset, typography, app shell, focus, RTL primitives
  components.css           buttons, fields, cards, chips, dialogs, toasts,
                           skeletons, ticket, day strip, slots, and shared pieces
  views-customer.css       home, booking wizard, simple mode
  views-account.css        appointments, arrival, branches, help
  views-channels.css       IVR, SMS, kiosk
  views-admin.css          branch dashboard

js/
  app.js                   boot + route table + layout presets
  core/
    util.js                DOM, dates, numbers, seeded randomness, speech
    i18n.js                ALL interface copy, Arabic + French, t()
    store.js               state, localStorage, pub/sub, demo reset
    router.js              hash router with params and focus handling
    scheduling.js          Algerian week, holidays, Ramadan, slot capacity
    qr.js                  QR encoder (byte mode, ECC M, v1–10) → SVG
    ics.js                 .ics generation + download
  ui/
    icons.js               inline SVG set, 24px grid, 1.75 stroke
    components.js          shared render helpers
    shell.js               header, tabs, footer, demo bar, toasts, dialogs
  views/                   one file per screen group
  data/
    db.js                  the fake dataset (branches, services, admin data)

screens/                   104 captures: 360/1280 × AR/FR, dark samples, report
tools/shoot.mjs            Playwright capture, state seeding, overflow checks
```

### Copy and data

All interface strings live in `js/core/i18n.js` (`t('booking.titles.time')`).
Branch names, addresses and holiday names are also in that file so the whole UI
switches language without reload.

`js/data/db.js` holds structure only: ids, distances, durations, counters,
timeline blocks, heatmap values. There are no display strings there.

### Scheduling rules

`js/core/scheduling.js` is deterministic: the same branch, service and date
always produce the same availability.

- Sunday–Thursday, 08:00–16:00. Friday and Saturday closed.
- Ramadan preview: 08:30–14:30.
- A labelled sample holiday appears a few days out so the rule is always visible;
  real fixed holidays are in `db.js`.
- Slots are 20 minutes by default (admin settings panel changes the display only).
- `full` and `past` slots stay visible but disabled, with a reason.

---

## Accessibility

- Arabic-first RTL; French LTR; `lang` and `dir` update without reload.
- Body copy is 16px minimum (20px in simple mode); micro-labels such as tab
  captions, timestamps and admin annotations are 12–14px.
- Primary controls are at least 48px (64px in simple mode); the dense admin
  timeline blocks are data marks rather than primary controls.
- Visible focus rings on every control; skip link; keyboard-operable tabs,
  dialogs, slots and keypads.
- `aria-live` for toasts, queue updates and form errors; `aria-current`/`aria-pressed`
  on selections; labelled icons.
- Colour pairs are checked for WCAG AA in light, dark and simple mode.
- `prefers-reduced-motion` disables the queue tick, ticket print, skeleton
  shimmer and view transitions.
- Speech is feature-detected; if the browser has no Arabic/French voice the
  interface stays silent and fully usable.

## Dark theme

`prefers-color-scheme` is honoured automatically; the header button and the demo
panel cycle System → Light → Dark. All colours are CSS custom properties in
`css/tokens.css`.

---

## What is real and what is simulated

**Real in the browser:** the QR code (a hand-rolled encoder, verified by decoding
it), the `.ics` file, form validation, persistence of demo state in
`localStorage`, keyboard navigation, language switching, dark theme.

**Simulated:** every branch, slot, customer, queue position, KPI, heatmap and
timeline block; SMS and IVR; the kiosk printer; the SMS confirmation toast.
Nothing contacts a server. Nothing is sent to a phone. Scanning the QR opens the
demo booking string, not a bank system.

## Known limitations

- Fake data only; no authentication, backend or real booking rules.
- State persists in `localStorage` per browser. "Reset demo" in the demo panel
  restores the seed data.
- The map on the Branches screen is a stylised SVG, not a map service.
- Admin charts are inline SVG illustrations of the fake dataset; heatmap values
  are exposed by tooltip/accessible name rather than printed on every cell, so
  the labels stay readable at AA contrast.
- Screenshots exclude the floating presenter pill and any toast that has already
  dismissed itself.
- The kiosk does not print; the IVR does not dial; SMS does not send.
- Admin timeline blocks represent 20-minute slices, so at narrow widths they are
  smaller than a touch target; the same booking is listed in the table below.
- Dates follow the visitor's real clock. A sample holiday is placed a few days
  ahead at runtime so the closure rule is always demonstrable; Ramadan 2027 is
  outside the normal 30-day picker, hence the preview switch.
- Fonts are vendored, so the intended typography needs `assets/fonts/` to ship
  with the folder. Without them the system Arabic/Latin stack is used.
- No real bank name, logo or visual identity is used anywhere.

## Credits

Fictional brand, copy and data created for this prototype. Cairo and Inter are
used under the SIL Open Font License. Icons are drawn for this project.
