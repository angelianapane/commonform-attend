// Synthetic Alder Studio dataset and attendance rules for the static showroom.
// Every person, email address and record here is fictional. State lives only
// in memory and is rebuilt from the same seed on reload or reset.
//
// The rules mirror Commonform Attend v0.1.0-alpha (lib/core.ts, lib/report.ts,
// lib/service.ts and lib/requests.ts): one session per person per work date,
// at most one open session, policy snapshots on each record, late/early flags
// with an arrival grace, an automatically deducted unpaid break, and leave
// approval checks for overlaps and the annual allowance.

export const ZONE = "Asia/Jakarta";

// ---------- time zone helpers (no libraries, Intl only) ----------
const partsFormat = new Map();
function parts(date, zone) {
  let f = partsFormat.get(zone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-GB", {
      timeZone: zone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    partsFormat.set(zone, f);
  }
  const out = {};
  for (const p of f.formatToParts(date)) out[p.type] = p.value;
  return out;
}
/** Local calendar date (YYYY-MM-DD) of an instant in a zone. */
export function dayKey(date, zone = ZONE) {
  const p = parts(date, zone);
  return `${p.year}-${p.month}-${p.day}`;
}
/** Minutes after local midnight of an instant in a zone. */
export function minuteOfDay(date, zone = ZONE) {
  const p = parts(date, zone);
  return Number(p.hour) * 60 + Number(p.minute) + Number(p.second) / 60;
}
/** The instant of a local wall time (HH:MM) on a local date in a zone. */
export function at(key, hhmm, zone = ZONE) {
  const [y, m, d] = key.split("-").map(Number);
  const [hh, mm] = hhmm.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  const p = parts(new Date(guess), zone);
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
  return new Date(guess - (asUtc - guess));
}
export function addDays(key, n) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
/** ISO weekday, Monday = 1 … Sunday = 7. */
export function weekday(key) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay() || 7;
}
export function daysBetween(a, b) {
  return Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 864e5);
}
/** First and last day of the day, ISO week or month containing an anchor. */
export function period(kind, anchor) {
  if (kind === "day") return { from: anchor, until: anchor };
  if (kind === "month") {
    const [y, m] = anchor.split("-").map(Number);
    const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const mm = String(m).padStart(2, "0");
    return { from: `${y}-${mm}-01`, until: `${y}-${mm}-${String(last).padStart(2, "0")}` };
  }
  const from = addDays(anchor, 1 - weekday(anchor));
  return { from, until: addDays(from, 6) };
}
export function eachDay(from, until) {
  const out = [];
  for (let d = from; d <= until; d = addDays(d, 1)) out.push(d);
  return out;
}

// ---------- deterministic randomness ----------
function generator(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- organisation ----------
export const departments = [
  { id: "design", name: "Design" },
  { id: "editorial", name: "Editorial" },
  { id: "operations", name: "Operations" },
];
export const categories = [
  { id: "annual", en: "Annual", id_: "Tahunan", days: 12 },
  { id: "sick", en: "Sick", id_: "Sakit", days: 10 },
  { id: "special", en: "Special", id_: "Khusus", days: 3 },
];
const people = [
  // id, name, role, department, primary arrangement, works, active
  ["rowan", "Rowan Vale", "owner", "operations", "office"],
  ["kai", "Kai Morrow", "admin", "operations", "office"],
  ["river", "River Wren", "hr", "design", "office"],
  ["tess", "Tess Linden", "supervisor", "editorial", "remote"],
  ["arden", "Arden Reed", "employee", "design", "office"],
  ["eden", "Eden Moss", "employee", "operations", "field"],
  ["aster", "Aster Finch", "employee", "editorial", "remote"],
  ["juno", "Juno Bell", "employee", "design", "hybrid"],
  ["noor", "Noor Halden", "employee", "operations", "field"],
  ["sasha", "Sasha Tamm", "employee", "editorial", "remote", false],
  ["mika", "Mika Grove", "auditor", "operations", null],
];

export const personas = {
  employee: "arden",
  admin: "rowan",
};

function newRecord(state, fields) {
  const id = "a" + ++state.serial;
  const record = { id, ...fields };
  state.attendance.push(record);
  return record;
}

/** Build the complete synthetic state relative to the current time. */
export function seed(now = new Date()) {
  const random = generator(20261207);
  const today = dayKey(now);
  const state = {
    serial: 0,
    org: {
      name: "Alder Studio",
      zone: ZONE,
      locale: "en",
      start: "09:00",
      end: "17:00",
      grace: 5,
      rest: 30,
      flexible: false,
      weekdays: [1, 2, 3, 4, 5],
      office: "Studio North",
      geo: false,
      photo: false,
      accuracy: 100,
      evidenceDays: 7,
      attendanceDays: 730,
    },
    members: people.map(([id, name, role, department, arrangement, active = true]) => ({
      id,
      name,
      role,
      department,
      arrangement,
      active,
      email: id + "@alder.example",
      joined: addDays(today, -400 + name.length * 9),
    })),
    attendance: [],
    requests: [],
  };

  // Requests first, so approved leave days carry no attendance.
  let n = 0;
  const request = (fields) => state.requests.push({ id: "r" + ++n, created: now.getTime() - n * 36e5, ...fields });
  request({ person: "aster", kind: "leave", category: "sick", first: today, last: today, note: "Unwell today, resting at home.", state: "pending" });
  request({ person: "tess", kind: "leave", category: "annual", first: addDays(today, 7), last: addDays(today, 8), note: "Family event out of town.", state: "pending" });
  request({ person: "arden", kind: "leave", category: "annual", first: addDays(today, 14), last: addDays(today, 15), note: "Short break after the studio launch.", state: "pending" });
  request({ person: "river", kind: "leave", category: "annual", first: addDays(today, -20), last: addDays(today, -18), note: "Planned holiday.", state: "approved", reviewer: "rowan" });
  request({ person: "juno", kind: "leave", category: "special", first: addDays(today, -10), last: addDays(today, -10), note: "Moving house.", state: "declined", reviewer: "kai" });

  const onLeave = (person, day) =>
    state.requests.some((r) => r.kind === "leave" && r.person === person && r.state !== "declined" && r.first <= day && r.last >= day);

  for (let back = 75; back >= 0; back--) {
    const day = addDays(today, -back);
    const wd = weekday(day);
    for (const m of state.members) {
      if (!m.arrangement) continue;
      if (!m.active && back < 32) continue;
      const saturdayField = m.id === "noor" && wd === 6;
      if (wd > 5 && !saturdayField) continue;
      if (onLeave(m.id, day)) continue;
      if (back === 0 && (m.id === personas.employee || m.id === personas.admin)) continue;
      if (random() < 0.07) continue;
      let mode = m.arrangement;
      if (mode === "hybrid") mode = wd === 2 || wd === 4 ? "remote" : "office";
      let endMode = mode;
      if (mode === "field" && random() < 0.25) endMode = "office";
      const late = random() < 0.12;
      const early = random() < 0.06;
      const arrive = late ? 8 + Math.floor(random() * 18) : -14 + Math.floor(random() * 16);
      const leave = early ? -(18 + Math.floor(random() * 30)) : Math.floor(random() * 42) - 4;
      const entered = new Date(at(day, "09:00").getTime() + arrive * 60000 + Math.floor(random() * 60) * 1000);
      const departed = new Date(at(day, "17:00").getTime() + leave * 60000);
      if (entered > now) continue;
      const planned = state.org.weekdays.includes(wd);
      newRecord(state, {
        person: m.id,
        day,
        entered,
        departed: departed > now ? null : departed,
        startMode: mode,
        endMode: departed > now ? null : endMode,
        plannedStart: planned ? at(day, state.org.start) : null,
        plannedEnd: planned ? at(day, state.org.end) : null,
        grace: state.org.grace,
        rest: state.org.rest,
        verification: "none",
      });
    }
  }

  // A pending correction for Eden Moss's most recent completed record.
  const recent = state.attendance
    .filter((r) => r.person === "eden" && r.departed && r.day < today)
    .sort((a, b) => b.entered - a.entered)[0];
  if (recent)
    request({
      person: "eden",
      kind: "correction",
      entry: recent.id,
      newIn: at(recent.day, "08:52"),
      newOut: at(recent.day, "17:10"),
      note: "Clocked in late from the site; arrived at 08:52.",
      state: "pending",
    });
  state.requests.sort((a, b) => b.created - a.created);
  return state;
}

// ---------- derived values, shared by every view ----------
export function member(state, id) {
  return state.members.find((m) => m.id === id);
}
export function status(r) {
  const minutes = r.departed === null ? null : Math.max(0, Math.floor((r.departed - r.entered) / 60000) - r.rest);
  return {
    minutes,
    late: !!r.plannedStart && +r.entered > +r.plannedStart + r.grace * 60000,
    early: !!r.plannedEnd && !!r.departed && +r.departed < +r.plannedEnd,
    open: r.departed === null,
  };
}
export function visibleRecords(state, persona, { personal = false } = {}) {
  const self = personal || member(state, persona).role === "employee";
  return state.attendance.filter((r) => !self || r.person === persona);
}
export function leaveOn(state, day) {
  return state.requests.filter((r) => r.kind === "leave" && r.state === "approved" && r.first <= day && r.last >= day);
}
export function remaining(state, person, category, year) {
  const allowance = categories.find((c) => c.id === category).days;
  const used = state.requests
    .filter((r) => r.person === person && r.kind === "leave" && r.state === "approved" && r.category === category && r.first.slice(0, 4) === String(year))
    .reduce((sum, r) => sum + daysBetween(r.first, r.last) + 1, 0);
  return allowance - used;
}
export function openRecord(state, person) {
  return state.attendance.find((r) => r.person === person && r.departed === null);
}

// ---------- actions; each throws a Problem code used by the interface ----------
export class Problem extends Error {}

export function punch(state, person, direction, mode, now = new Date()) {
  if (!["office", "remote", "field"].includes(mode)) throw new Problem("invalid");
  const open = openRecord(state, person);
  if (direction === "out") {
    if (!open) throw new Problem("duplicate");
    open.departed = now;
    open.endMode = mode;
    return open;
  }
  if (open) throw new Problem("duplicate");
  const day = dayKey(now, state.org.zone);
  if (state.attendance.some((r) => r.person === person && r.day === day)) throw new Problem("duplicate");
  const planned = state.org.weekdays.includes(weekday(day));
  return newRecord(state, {
    person,
    day,
    entered: now,
    departed: null,
    startMode: mode,
    endMode: null,
    plannedStart: planned ? at(day, state.org.start, state.org.zone) : null,
    plannedEnd: planned ? at(day, state.org.end, state.org.zone) : null,
    grace: state.org.grace,
    rest: state.org.rest,
    verification: "none",
    yours: true,
  });
}

export function requestLeave(state, person, { category, first, last, note }, now = new Date()) {
  note = (note ?? "").trim();
  if (note.length < 3 || note.length > 400) throw new Problem("invalid");
  if (!categories.some((c) => c.id === category)) throw new Problem("invalid");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(first) || !/^\d{4}-\d{2}-\d{2}$/.test(last)) throw new Problem("invalid");
  if (last < first || last.slice(0, 4) !== first.slice(0, 4)) throw new Problem("invalid");
  const r = { id: "r" + (state.requests.length + 100 + state.serial++), created: now.getTime(), person, kind: "leave", category, first, last, note, state: "pending", yours: true };
  state.requests.unshift(r);
  return r;
}

export function requestCorrection(state, person, { entry, start, end, note }, now = new Date()) {
  note = (note ?? "").trim();
  if (note.length < 3 || note.length > 400) throw new Problem("invalid");
  const record = state.attendance.find((r) => r.id === entry && r.person === person);
  if (!record) throw new Problem("invalid");
  const valid = (s) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s ?? "");
  if (!valid(start) || !valid(end)) throw new Problem("invalid");
  const newIn = at(start.slice(0, 10), start.slice(11), state.org.zone);
  const newOut = at(end.slice(0, 10), end.slice(11), state.org.zone);
  if (start.slice(0, 10) !== record.day && start.slice(0, 10) !== dayKey(record.entered, state.org.zone)) throw new Problem("invalid");
  if (newOut <= newIn || newOut - newIn > 36 * 36e5 || newOut > now) throw new Problem("invalid");
  const r = { id: "r" + (state.requests.length + 100 + state.serial++), created: now.getTime(), person, kind: "correction", entry, newIn, newOut, note, state: "pending", yours: true };
  state.requests.unshift(r);
  return r;
}

export function decide(state, reviewer, id, decision) {
  const who = member(state, reviewer);
  if (!["owner", "admin", "hr", "supervisor"].includes(who.role)) throw new Problem("forbidden");
  if (!["approved", "declined"].includes(decision)) throw new Problem("invalid");
  const r = state.requests.find((x) => x.id === id);
  if (!r || r.person === reviewer) throw new Problem("forbidden");
  if (who.role === "supervisor" && member(state, r.person).department !== who.department) throw new Problem("forbidden");
  if (r.state !== "pending") throw new Problem("conflict");
  if (decision === "approved" && r.kind === "leave") {
    const overlaps = state.requests.some(
      (o) => o !== r && o.person === r.person && o.kind === "leave" && o.state === "approved" && o.first <= r.last && o.last >= r.first,
    );
    const days = daysBetween(r.first, r.last) + 1;
    if (overlaps || days > remaining(state, r.person, r.category, r.first.slice(0, 4))) throw new Problem("balance");
  }
  if (decision === "approved" && r.kind === "correction") {
    const e = state.attendance.find((x) => x.id === r.entry);
    e.entered = r.newIn;
    e.departed = r.newOut;
    e.endMode = e.endMode ?? e.startMode;
    e.corrected = true;
  }
  r.state = decision;
  r.reviewer = reviewer;
  return r;
}

// ---------- CSV, matching the released application's columns ----------
export function csvCell(value) {
  let s = String(value ?? "");
  if (/^[\s]*[=+@-]|^[\t\r\n]/.test(s)) s = "'" + s;
  return '"' + s.replaceAll('"', '""') + '"';
}
export function toCsv(state, rows) {
  const lines = [["Work date", "Person", "Department", "Clock in (UTC)", "Clock out (UTC)", "Arrival mode", "Departure mode", "Net minutes", "Late", "Early"]];
  for (const r of rows) {
    const s = status(r);
    const m = member(state, r.person);
    lines.push([
      r.day,
      m.name,
      departments.find((d) => d.id === m.department)?.name ?? "",
      r.entered.toISOString(),
      r.departed?.toISOString() ?? "",
      r.startMode,
      r.endMode ?? "",
      s.minutes === null ? "" : String(s.minutes),
      String(s.late),
      String(s.early),
    ]);
  }
  return "﻿" + lines.map((l) => l.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
