// Commonform Attend showroom. A static, in-memory illustration of the
// v0.1.0-alpha application using synthetic Alder Studio data. It makes no
// network requests, sets no cookies, uses no browser storage and never asks
// for camera, microphone or location access. Reloading restores the seed.
import * as D from "./data.js";
import { ID } from "./i18n.js";

const REPO = "https://github.com/angelianapane/commonform-attend-publication";
const RELEASE_COMMIT = "924782c8bcd0182243145db399dee89fe4d1849e";
const LINKS = {
  source: REPO,
  install: REPO + "/blob/main/docs/installation.md",
  notes: REPO + "/blob/" + RELEASE_COMMIT + "/docs/release/v0.1.0-alpha.md",
  licence: REPO + "/blob/main/LICENSE",
  security: REPO + "/blob/main/SECURITY.md",
  privacy: REPO + "/blob/main/docs/privacy.md",
  architecture: REPO + "/blob/main/docs/architecture.md",
};
const VIEWS = {
  overview: { icon: "overview", label: "Overview", admin: false },
  attendance: { icon: "clock", label: "My attendance", admin: false },
  people: { icon: "people", label: "Employees", admin: true },
  register: { icon: "register", label: "Attendance register", admin: true },
  requests: { icon: "requests", label: "Requests", admin: false },
  reports: { icon: "reports", label: "Reports", admin: false },
  settings: { icon: "settings", label: "Settings", admin: true },
};
const INTRO_ANCHORS = ["features", "showroom", "limitations"];
const ROUTE_ALIASES = { sample: "register", demo: "overview", app: "overview" };
const ROLE_LABEL = { owner: "Owner", admin: "Administrator", hr: "HR manager", supervisor: "Supervisor", employee: "Employee", auditor: "Auditor" };
const MODE_LABEL = { office: "Office", remote: "Remote", field: "Field" };
const PROBLEMS = {
  invalid: "Check the fields and try again.",
  forbidden: "Your role cannot perform this action.",
  duplicate: "This attendance action has already been recorded or is unavailable.",
  balance: "Leave overlaps or exceeds the annual allowance.",
  conflict: "A matching record already exists or was already reviewed.",
};

// ---------- state ----------
let state = D.seed(new Date());
const ui = initialUi();
function initialUi() {
  const today = D.dayKey(new Date());
  return {
    lang: "en",
    persona: "admin",
    collapsed: false,
    drawer: false,
    route: "intro",
    mode: "office",
    register: { day: today, q: "", dept: "all", mode: "all", status: "all" },
    people: { q: "", dept: "all" },
    reports: { period: "week", anchor: today, dept: "all" },
    requests: { filter: "all" },
    historyAll: false,
  };
}
const personaId = () => D.personas[ui.persona];
const me = () => D.member(state, personaId());
const isAdmin = () => ui.persona === "admin";
const today = () => D.dayKey(new Date(), state.org.zone);

// ---------- translation and formatting ----------
function t(s, vars) {
  let out = ui.lang === "id" ? (ID[s] ?? s) : s;
  if (vars) for (const [k, v] of Object.entries(vars)) out = out.replaceAll("{" + k + "}", String(v));
  return out;
}
const locale = () => (ui.lang === "id" ? "id-ID" : "en-GB");
const formatters = new Map();
function fmt(options) {
  const key = locale() + JSON.stringify(options);
  if (!formatters.has(key)) formatters.set(key, new Intl.DateTimeFormat(locale(), options));
  return formatters.get(key);
}
const timeOf = (d) => (d ? fmt({ timeZone: state.org.zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d) : "—");
const clockOf = (d) => fmt({ timeZone: state.org.zone, hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).format(d);
const noon = (key) => new Date(key + "T12:00:00Z");
const dayShort = (key) => fmt({ timeZone: "UTC", weekday: "short", day: "numeric", month: "short" }).format(noon(key));
const dayMedium = (key) => fmt({ timeZone: "UTC", day: "numeric", month: "short", year: "numeric" }).format(noon(key));
const dayFull = (key) => fmt({ timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(noon(key));
const weekdayShort = (key) => fmt({ timeZone: "UTC", weekday: "short" }).format(noon(key));
const monthName = (key) => fmt({ timeZone: "UTC", month: "long", year: "numeric" }).format(noon(key));
function hours(min) {
  if (min === null || min === undefined) return "—";
  return Math.floor(min / 60) + "h " + String(min % 60).padStart(2, "0") + "m";
}
function zoneLabel() {
  const name = new Intl.DateTimeFormat("en-GB", { timeZone: state.org.zone, timeZoneName: "shortOffset" })
    .formatToParts(new Date())
    .find((p) => p.type === "timeZoneName")?.value;
  return state.org.zone.replace("_", " ") + " (" + (name ?? "") + ")";
}
const initials = (name) => name.split(" ").map((n) => n[0]).slice(0, 2).join("");
const deptName = (id) => (id ? t(D.departments.find((d) => d.id === id)?.name ?? "—") : t("No department"));
const categoryName = (id) => {
  const c = D.categories.find((x) => x.id === id);
  return ui.lang === "id" ? c.id_ : c.en;
};
function workplace(r) {
  const a = t(MODE_LABEL[r.startMode]);
  return r.endMode && r.endMode !== r.startMode ? a + " → " + t(MODE_LABEL[r.endMode]) : a;
}

// ---------- DOM helpers (no innerHTML: every value is a text node) ----------
const PROPS = new Set(["value", "checked", "selected", "disabled", "hidden", "indeterminate"]);
function setProps(el, props) {
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === undefined || v === null || v === false) {
      if (PROPS.has(k)) el[k] = false;
      continue;
    }
    if (k === "on") for (const [type, fn] of Object.entries(v)) el.addEventListener(type, fn);
    else if (k === "class") el.setAttribute("class", Array.isArray(v) ? v.filter(Boolean).join(" ") : v);
    else if (k === "dataset") Object.assign(el.dataset, v);
    else if (PROPS.has(k)) el[k] = v;
    else el.setAttribute(k, v === true ? "" : String(v));
  }
}
function add(el, kids) {
  for (const k of kids.flat(Infinity)) {
    if (k === null || k === undefined || k === false) continue;
    el.append(k instanceof Node ? k : document.createTextNode(String(k)));
  }
}
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  setProps(el, props);
  add(el, kids);
  return el;
}
const NS = "http://www.w3.org/2000/svg";
function s(tag, props, ...kids) {
  const el = document.createElementNS(NS, tag);
  setProps(el, props);
  add(el, kids);
  return el;
}
const icon = (name, cls = "icon") => s("svg", { class: cls, "aria-hidden": "true", focusable: "false" }, s("use", { href: "#i-" + name }));
function button(label, props = {}, iconName) {
  return h("button", { type: "button", ...props, class: props.class ?? "btn" }, iconName && icon(iconName), h("span", null, label));
}
function field(label, control, hint) {
  const id = control.id || "f" + Math.random().toString(36).slice(2, 9);
  control.id = id;
  const hintId = hint ? id + "-hint" : null;
  if (hintId) control.setAttribute("aria-describedby", hintId);
  return h("div", { class: "field" }, h("label", { for: id }, label), control, hint && h("p", { class: "hint", id: hintId }, hint));
}
function select(options, value, props = {}) {
  return h("select", props, options.map(([v, label]) => h("option", { value: v, selected: v === value }, label)));
}
function pill(text, tone = "") {
  return h("span", { class: "pill " + tone }, text);
}
const sampleTag = () => h("span", { class: "sample-tag" }, icon("flask"), t("Synthetic sample"));

// ---------- announcements ----------
let toastTimer;
function toast(message, tone = "ok") {
  const region = document.getElementById("toast");
  region.replaceChildren(h("p", { class: "toast " + tone }, icon(tone === "err" ? "alert" : "check"), message));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => region.replaceChildren(), 5000);
}
function fail(error) {
  if (error instanceof D.Problem) toast(t(PROBLEMS[error.message] ?? "Unable to save. Please try again."), "err");
  else throw error;
}

// ---------- routing ----------
function parseRoute() {
  const raw = decodeURIComponent(location.hash.replace(/^#\/?/, "")).toLowerCase();
  if (!raw || raw === "intro" || INTRO_ANCHORS.includes(raw)) return "intro";
  const name = ROUTE_ALIASES[raw] ?? raw;
  return VIEWS[name] ? name : "intro";
}
function go(route) {
  const hash = route === "intro" ? "#intro" : "#" + route;
  if (location.hash === hash) render({ focus: true });
  else location.hash = hash;
}
window.addEventListener("hashchange", () => {
  ui.drawer = false;
  render({ focus: true });
});

// ---------- rendering ----------
const root = () => document.getElementById("root");
function render({ focus = false, focusKey } = {}) {
  ui.route = parseRoute();
  const active = document.activeElement;
  const key = focusKey ?? active?.dataset?.key;
  const caret = active && "selectionStart" in active ? [active.selectionStart, active.selectionEnd] : null;
  const scroller = document.scrollingElement;
  const y = scroller.scrollTop;
  document.documentElement.lang = ui.lang;
  root().replaceChildren(ui.route === "intro" ? intro() : shell());
  const viewName = ui.route === "intro" ? t("Self-hosted attendance for small organisations") : t(VIEWS[ui.route].label);
  document.title = "Commonform Attend · " + viewName;
  const anchor = location.hash.slice(1);
  if (focus && ui.route === "intro" && INTRO_ANCHORS.includes(anchor)) {
    const target = document.getElementById(anchor);
    target?.scrollIntoView();
    target?.focus({ preventScroll: true });
  } else if (focus) {
    scroller.scrollTop = 0;
    if (ui.route !== "intro") document.getElementById("view-title")?.focus({ preventScroll: true });
  } else {
    scroller.scrollTop = y;
    if (key) {
      const again = root().querySelector(`[data-key="${CSS.escape(key)}"]`);
      if (again) {
        again.focus({ preventScroll: true });
        if (caret && "setSelectionRange" in again) try { again.setSelectionRange(...caret); } catch {}
      }
    }
  }
  tick();
}
function update(fn, message, focusKey) {
  try {
    fn();
    render({ focusKey });
    if (message) toast(message);
  } catch (e) {
    fail(e);
  }
}

// ---------- brand ----------
function brand(small = false) {
  return h(
    "span",
    { class: "brand" + (small ? " small" : "") },
    s("svg", { class: "mark", viewBox: "0 0 30 32", "aria-hidden": "true", focusable: "false" }, s("use", { href: "#i-mark" })),
    h("span", { class: "wordmark" }, h("span", null, "Commonform"), h("span", { class: "divider", "aria-hidden": "true" }), h("b", null, "Attend")),
  );
}
function langSwitch(context) {
  const name = "lang-" + context;
  return h(
    "fieldset",
    { class: "segmented compact" },
    h("legend", { class: "sr-only" }, t("Language")),
    [
      ["en", "EN", "English"],
      ["id", "ID", "Bahasa Indonesia"],
    ].map(([value, short, long]) =>
      h(
        "label",
        { title: long },
        h("input", {
          type: "radio",
          name,
          value,
          checked: ui.lang === value,
          dataset: { key: name + value },
          on: { change: () => update(() => (ui.lang = value), value === "id" ? "Bahasa diubah ke Bahasa Indonesia." : "Language changed to English.") },
        }),
        h("span", { "aria-hidden": "true" }, short),
        h("span", { class: "sr-only", lang: value }, long),
      ),
    ),
  );
}
function extLink(href, label, cls = "") {
  return h("a", { href, class: cls, rel: "noopener noreferrer", target: "_blank" }, h("span", null, label), icon("external", "icon ext"), h("span", { class: "sr-only" }, t("(opens GitHub in a new tab)")));
}

// ---------- A. product introduction ----------
function intro() {
  const day = today();
  const rows = state.attendance.filter((r) => r.day === day);
  const pending = state.requests.filter((r) => r.state === "pending").length;
  const trend = D.eachDay(D.addDays(day, -6), day).map((d) => ({ label: weekdayShort(d), value: state.attendance.filter((r) => r.day === d).length, highlight: d === day }));
  const features = [
    ["clock", "Office, remote and field attendance", "Server-timed clock-in and clock-out, mixed arrangements within a day, overnight shifts, working days and holidays."],
    ["requests", "Leave and correction review", "Employees request leave or corrections. Reviewers approve or decline, with allowance and overlap checks."],
    ["reports", "Reports people can check", "Personal history, daily to monthly summaries, CSV export and a printable register."],
    ["people", "Roles and tenant isolation", "Six role scopes, server-side permissions and PostgreSQL row-level security for each organisation."],
    ["shield", "Privacy by default", "Photo and location checks start disabled. Coordinates are discarded and evidence photos expire."],
    ["globe", "English and Indonesian", "A bilingual interface, self-hosted with Docker Compose and PostgreSQL."],
  ];
  const limits = [
    "An early alpha for evaluation with synthetic data. Production HR use is outside its scope.",
    "Multi-factor authentication and self-service account recovery are not yet available.",
    "Device verification has limited assurance; it is a workflow control, not proof of presence.",
    "Broader accessibility, real-device and production operations testing remain pending.",
    "Distributed as source only. Binaries and container images await a separate licence review.",
  ];
  return h(
    "div",
    { class: "site" },
    h(
      "header",
      { class: "site-header" },
      h("a", { href: "#intro", class: "home-link" }, brand()),
      h(
        "nav",
        { class: "site-nav", "aria-label": t("Product") },
        h("a", { href: "#features" }, t("Features")),
        h("a", { href: "#limitations" }, t("Limitations")),
        extLink(LINKS.source, "GitHub"),
      ),
      langSwitch("site"),
    ),
    h(
      "main",
      { id: "main", tabindex: "-1" },
      h(
        "section",
        { class: "hero", "aria-labelledby": "hero-title" },
        h(
          "div",
          { class: "hero-copy" },
          h("p", { class: "eyebrow" }, h("span", { class: "dot" }), t("Open source · Self-hosted · v0.1.0-alpha")),
          h("h1", { id: "hero-title" }, t("Time matters."), h("br"), t("People matter more.")),
          h(
            "p",
            { class: "lead" },
            t("Commonform Attend is a self-hosted attendance workspace for small organisations. Record office, remote and field work, review leave and corrections, and produce reports your team can check, in English or Indonesian."),
          ),
          h(
            "div",
            { class: "cta" },
            h("a", { class: "btn primary large", href: "#overview" }, h("span", null, t("Launch interactive demo")), icon("arrow")),
            extLink(LINKS.source, t("View source on GitHub"), "btn large"),
            extLink(LINKS.install, t("Installation guide"), "btn ghost large"),
          ),
          h(
            "dl",
            { class: "facts" },
            h("div", null, h("dt", null, t("Licence")), h("dd", null, "AGPL-3.0-only")),
            h("div", null, h("dt", null, t("Release")), h("dd", null, extLink(LINKS.notes, "v0.1.0-alpha"))),
            h("div", null, h("dt", null, t("Status")), h("dd", null, t("Early alpha"))),
            h("div", null, h("dt", null, t("Stack")), h("dd", null, "Next.js · PostgreSQL")),
          ),
        ),
        h(
          "div",
          { class: "preview", role: "group", "aria-label": t("Sample workspace") },
          h("span", { class: "preview-head" }, h("span", { class: "orgmark" }, "A"), h("span", null, h("small", null, t("Sample workspace")), h("strong", null, "Alder Studio")), sampleTag()),
          h("span", { class: "preview-title" }, t("Today"), " · ", dayFull(day)),
          h(
            "span",
            { class: "preview-stats" },
            [
              ["Checked in", rows.length],
              ["Remote", rows.filter((r) => r.startMode === "remote").length],
              ["Field", rows.filter((r) => r.startMode === "field").length],
              ["On leave", D.leaveOn(state, day).length],
              ["Pending", pending],
            ].map(([label, n]) => h("span", null, h("b", null, n), h("small", null, t(label)))),
          ),
          h("span", { class: "preview-chart", "aria-hidden": "true" }, sparkBars(trend)),
          h("span", { class: "preview-foot" }, h("span", null, t("Live from the in-memory demo dataset")), h("a", { href: "#overview" }, h("span", null, t("Open the Alder Studio sample workspace")), icon("arrow"))),
        ),
      ),
      h(
        "section",
        { id: "features", class: "band", tabindex: "-1", "aria-labelledby": "features-title" },
        h("div", { class: "band-head" }, h("p", { class: "eyebrow" }, t("In this release")), h("h2", { id: "features-title" }, t("What the alpha does"))),
        h("ul", { class: "features" }, features.map(([i, title, text]) => h("li", null, icon(i, "icon feature-icon"), h("h3", null, t(title)), h("p", null, t(text))))),
      ),
      h(
        "section",
        { id: "showroom", class: "band split", tabindex: "-1", "aria-labelledby": "showroom-title" },
        h(
          "div",
          null,
          h("p", { class: "eyebrow" }, t("About this showroom")),
          h("h2", { id: "showroom-title" }, t("Explore without installing anything")),
          h("p", null, t("The demo runs entirely in your browser with a fictional organisation. Clock in, approve requests and filter reports; every view recalculates from the same sample dataset.")),
          h("p", null, t("It is an illustration, not the application. The released app adds accounts, server time, tenancy and a database.")),
        ),
        h(
          "ul",
          { class: "checklist" },
          [
            "No accounts, sign-in or personal information",
            "No database, API or connection to a real installation",
            "No cookies, browser storage, analytics or tracking",
            "No camera, microphone or location requests",
            "State lives in this tab and resets when you reload",
          ].map((x) => h("li", null, icon("check"), t(x))),
        ),
      ),
      h(
        "section",
        { id: "limitations", class: "band", tabindex: "-1", "aria-labelledby": "limits-title" },
        h("div", { class: "band-head" }, h("p", { class: "eyebrow" }, t("Before you evaluate")), h("h2", { id: "limits-title" }, t("Known alpha limitations"))),
        h("ul", { class: "limits" }, limits.map((x) => h("li", null, icon("alert"), t(x)))),
        h(
          "p",
          { class: "band-links" },
          extLink(LINKS.notes, t("Release notes")),
          extLink(LINKS.security, t("Security policy")),
          extLink(LINKS.privacy, t("Privacy guide")),
          extLink(LINKS.architecture, t("Architecture")),
        ),
      ),
    ),
    siteFooter(),
  );
}
function siteFooter() {
  return h(
    "footer",
    { class: "site-footer" },
    h("div", null, h("strong", null, "Commonform"), h("span", null, t("Better systems for everyone."))),
    h("p", null, t("Commonform Attend is free software under the GNU Affero General Public License v3.0 only. All names and records in this demo are fictional.")),
    h("p", { class: "band-links" }, extLink(LINKS.source, t("Source code")), extLink(LINKS.licence, t("Licence"))),
  );
}
function sparkBars(data) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const w = 280, hgt = 64, gap = 8, bw = (w - gap * (data.length - 1)) / data.length;
  return s(
    "svg",
    { viewBox: `0 0 ${w} ${hgt}`, class: "spark", focusable: "false", preserveAspectRatio: "none" },
    data.map((d, i) => {
      const bh = Math.max(2, (d.value / max) * (hgt - 4));
      return s("rect", { x: i * (bw + gap), y: hgt - bh, width: bw, height: bh, rx: 2, class: d.highlight ? "bar now" : "bar" });
    }),
  );
}

// ---------- B. application shell ----------
function allowed(view) {
  return !VIEWS[view].admin || isAdmin();
}
function shell() {
  const view = ui.route;
  const person = me();
  const nav = h(
    "nav",
    { class: "app-nav", "aria-label": t("Workspace") },
    h(
      "ul",
      null,
      Object.entries(VIEWS)
        .filter(([k]) => allowed(k))
        .map(([k, v]) =>
          h(
            "li",
            null,
            h(
              "a",
              { href: "#" + k, "aria-current": view === k ? "page" : null, title: ui.collapsed ? t(v.label) : null, dataset: { key: "nav-" + k } },
              icon(v.icon),
              h("span", { class: "label" }, t(v.label)),
              k === "requests" && pendingFor().length ? h("span", { class: "count" }, pendingFor().length, h("span", { class: "sr-only" }, " " + t("pending"))) : null,
            ),
          ),
        ),
    ),
  );
  const sidebar = h(
    "aside",
    { id: "sidebar", class: ["sidebar", ui.drawer && "open"], "aria-label": t("Demo navigation") },
    h(
      "div",
      { class: "sidebar-top" },
      h("a", { href: "#intro", class: "home-link", title: t("Product page") }, brand(), h("span", { class: "sr-only" }, t("Product page"))),
      h(
        "button",
        { type: "button", class: "icon-btn drawer-close", "aria-label": t("Close menu"), on: { click: () => closeDrawer() } },
        icon("close"),
      ),
    ),
    h(
      "div",
      { class: "workspace-label" },
      h("span", { class: "orgmark", "aria-hidden": "true" }, "A"),
      h("span", { class: "label ws-text" }, h("small", null, t("Organisation")), h("strong", null, state.org.name)),
      h("span", { class: "label sample-mini" }, t("Sample")),
    ),
    nav,
    h(
      "div",
      { class: "sidebar-foot" },
      h(
        "div",
        { class: "account" },
        h("span", { class: "avatar", "aria-hidden": "true" }, initials(person.name)),
        h("span", { class: "label" }, h("b", null, person.name), h("small", null, t(ROLE_LABEL[person.role]))),
      ),
      h(
        "button",
        {
          type: "button",
          class: "icon-btn collapse",
          "aria-expanded": String(!ui.collapsed),
          "aria-controls": "sidebar",
          "aria-label": ui.collapsed ? t("Expand sidebar") : t("Collapse sidebar"),
          title: ui.collapsed ? t("Expand sidebar") : t("Collapse sidebar"),
          dataset: { key: "collapse" },
          on: { click: () => update(() => (ui.collapsed = !ui.collapsed)) },
        },
        icon(ui.collapsed ? "expand" : "collapse"),
      ),
    ),
  );
  const topbar = h(
    "header",
    { class: "topbar" },
    h(
      "button",
      {
        type: "button",
        class: "icon-btn menu",
        "aria-expanded": String(ui.drawer),
        "aria-controls": "sidebar",
        "aria-label": t("Open menu"),
        dataset: { key: "menu" },
        on: { click: () => openDrawer() },
      },
      icon("menu"),
    ),
    h("p", { class: "crumbs" }, h("span", null, state.org.name), icon("chevron"), h("span", { "aria-current": "page" }, t(VIEWS[view].label))),
    h("p", { class: "demo-status" }, h("span", { class: "dot", "aria-hidden": "true" }), h("span", null, t("Demo · in memory")), h("span", { class: "sr-only" }, t("Changes stay in this tab and reset on reload."))),
    h(
      "div",
      { class: "controls" },
      h(
        "fieldset",
        { class: "segmented" },
        h("legend", { class: "sr-only" }, t("View as")),
        [
          ["employee", "Employee"],
          ["admin", "Administrator"],
        ].map(([value, label]) =>
          h(
            "label",
            null,
            h("input", { type: "radio", name: "persona", value, checked: ui.persona === value, dataset: { key: "persona-" + value }, on: { change: () => switchPersona(value) } }),
            h("span", null, t(label)),
          ),
        ),
      ),
      langSwitch("app"),
      h("button", { type: "button", class: "btn ghost small", dataset: { key: "reset" }, on: { click: resetDemo } }, icon("reset"), h("span", null, t("Reset demo"))),
    ),
  );
  const content = allowed(view) ? VIEW_RENDERERS[view]() : adminOnly();
  return h(
    "div",
    { class: ["app", ui.collapsed && "collapsed", ui.drawer && "drawer-open"] },
    h("a", { class: "skip", href: "#view-title", on: { click: (e) => { e.preventDefault(); document.getElementById("view-title")?.focus(); } } }, t("Skip to content")),
    sidebar,
    h("div", { class: "scrim", "aria-hidden": "true", on: { click: () => closeDrawer() } }),
    h("div", { class: "main-col", inert: ui.drawer ? true : null }, topbar, h("main", { id: "main", class: "view" }, content), appFooter()),
  );
}
function appFooter() {
  return h(
    "footer",
    { class: "app-footer" },
    h("span", null, "Commonform Attend · v0.1.0-alpha · AGPL-3.0-only"),
    h("span", { class: "tagline" }, t("Time matters. People matter more.")),
  );
}
function openDrawer() {
  ui.drawer = true;
  render();
  (document.querySelector('#sidebar .app-nav a[aria-current="page"]') ?? document.querySelector("#sidebar .app-nav a"))?.focus();
}
function closeDrawer() {
  if (!ui.drawer) return;
  ui.drawer = false;
  render();
  document.querySelector(".topbar .menu")?.focus();
}
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && ui.drawer && !document.querySelector("dialog[open]")) closeDrawer();
});
document.addEventListener("click", (e) => {
  if (ui.drawer && e.target.closest?.("#sidebar a")) ui.drawer = false;
});
function switchPersona(value) {
  ui.persona = value;
  const p = me();
  render();
  toast(t("Now viewing as {name} ({role}).", { name: p.name, role: t(ROLE_LABEL[p.role]) }));
}
function resetDemo() {
  const keep = { lang: ui.lang, persona: ui.persona, collapsed: ui.collapsed };
  state = D.seed(new Date());
  Object.assign(ui, initialUi(), keep);
  document.querySelectorAll("dialog").forEach((d) => d.remove());
  render();
  toast(t("Demo reset. The original sample data is restored."));
}
function pendingFor() {
  const id = personaId();
  return state.requests.filter((r) => r.state === "pending" && (isAdmin() ? true : r.person === id));
}
function viewHead(title, subtitle, ...actions) {
  return h(
    "div",
    { class: "view-head" },
    h(
      "div",
      null,
      h("p", { class: "eyebrow" }, state.org.name, h("span", { "aria-hidden": "true" }, " · "), t("Synthetic workspace")),
      h("h1", { id: "view-title", tabindex: "-1" }, title),
      subtitle && h("p", { class: "subtitle" }, subtitle),
    ),
    actions.length ? h("div", { class: "head-actions" }, actions) : null,
  );
}
function adminOnly() {
  return h(
    "div",
    null,
    viewHead(t(VIEWS[ui.route].label)),
    h(
      "section",
      { class: "card empty" },
      icon("lock", "icon big"),
      h("h2", null, t("This view is for administrators")),
      h("p", null, t("Employees see their own attendance, requests and reports. Switch roles to explore organisation-wide views.")),
      button(t("Switch to administrator view"), { class: "btn primary", on: { click: () => switchPersona("admin") } }),
    ),
  );
}

// ---------- shared pieces ----------
function statusPill(r) {
  const st = D.status(r);
  const flags = [st.late && t("Late"), st.early && t("Early")].filter(Boolean).join(" · ");
  return pill(flags || (st.open ? t("Clocked in") : t("Complete")), flags ? "amber" : st.open ? "green" : "");
}
function personCell(id) {
  const m = D.member(state, id);
  return h("div", { class: "person" }, h("span", { class: "avatar sm", "aria-hidden": "true" }, initials(m.name)), h("span", null, h("b", null, m.name), h("small", null, deptName(m.department))));
}
function recordTable(rows, { caption, person = true, actions = "details", empty } = {}) {
  if (!rows.length) return h("p", { class: "empty-row" }, empty ?? t("No attendance recorded in this period."));
  const cols = [
    person && [t("Person"), (r) => personCell(r.person)],
    [t("Work date"), (r) => dayShort(r.day)],
    [t("Clock in"), (r) => timeOf(r.entered)],
    [t("Clock out"), (r) => timeOf(r.departed)],
    [t("Workplace"), (r) => workplace(r)],
    [t("Net time"), (r) => hours(D.status(r).minutes)],
    [t("Status"), (r) => [statusPill(r), r.corrected ? pill(t("Corrected"), "outline") : null]],
  ].filter(Boolean);
  return h(
    "div",
    { class: "table-wrap", role: "region", "aria-label": caption, tabindex: "0" },
    h(
      "table",
      { class: "data responsive" },
      h("caption", { class: "sr-only" }, caption),
      h("thead", null, h("tr", null, cols.map(([label]) => h("th", { scope: "col" }, label)), h("th", { scope: "col" }, h("span", { class: "sr-only" }, t("Actions"))))),
      h(
        "tbody",
        null,
        rows.map((r) =>
          h(
            "tr",
            { class: r.yours ? "yours" : null },
            cols.map(([label, cell], i) => h(i === 0 ? "th" : "td", { scope: i === 0 ? "row" : null, "data-label": label }, cell(r))),
            h(
              "td",
              { class: "row-action" },
              actions === "correct" && r.departed
                ? button(t("Request correction"), { class: "btn link", dataset: { key: "fix-" + r.id }, on: { click: () => correctionDialog(r.id) } })
                : actions === "correct"
                  ? null
                  : button(t("Details"), { class: "btn link", dataset: { key: "rec-" + r.id }, "aria-label": t("Details for {name}, {day}", { name: D.member(state, r.person).name, day: dayShort(r.day) }), on: { click: () => recordDialog(r.id) } }),
            ),
          ),
        ),
      ),
    ),
  );
}
function barChart({ id, title, description, data, format = (v) => String(v), unit }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const w = 640, top = 20, base = 168, hgt = 200;
  const step = w / data.length, bw = Math.min(44, step * 0.62);
  const every = data.length > 16 ? Math.ceil(data.length / 10) : 1;
  const chart = s(
    "svg",
    { viewBox: `0 0 ${w} ${hgt}`, class: "chart", role: "img", "aria-labelledby": id + "-t " + id + "-d", focusable: "false" },
    s("title", { id: id + "-t" }, title),
    s("desc", { id: id + "-d" }, description),
    [0.5, 1].map((f) => s("line", { x1: 0, x2: w, y1: base - (base - top) * f, y2: base - (base - top) * f, class: "grid" })),
    s("line", { x1: 0, x2: w, y1: base, y2: base, class: "axis" }),
    data.map((d, i) => {
      const bh = d.value ? Math.max(2, (d.value / max) * (base - top)) : 0;
      const x = i * step + (step - bw) / 2;
      return s(
        "g",
        null,
        s("rect", { x, y: base - bh, width: bw, height: bh, rx: 2, class: d.highlight ? "bar now" : "bar" }),
        data.length <= 16 ? s("text", { x: x + bw / 2, y: base - bh - 6, class: "value" }, format(d.value)) : null,
        i % every === 0 ? s("text", { x: x + bw / 2, y: base + 18, class: "tick" }, d.label) : null,
      );
    }),
  );
  return h(
    "figure",
    { class: "chart-figure" },
    chart,
    h(
      "details",
      { class: "chart-table" },
      h("summary", null, t("Show data as a table")),
      h(
        "table",
        { class: "data compact" },
        h("caption", { class: "sr-only" }, title),
        h("thead", null, h("tr", null, h("th", { scope: "col" }, t("Label")), h("th", { scope: "col" }, unit))),
        h("tbody", null, data.map((d) => h("tr", null, h("th", { scope: "row" }, d.full ?? d.label), h("td", null, format(d.value))))),
      ),
    ),
  );
}

// ---------- Overview ----------
function overview() {
  const day = today();
  const visible = D.visibleRecords(state, personaId());
  const todays = visible.filter((r) => r.day === day);
  const last7 = D.eachDay(D.addDays(day, -6), day);
  const net7 = visible.filter((r) => r.day >= last7[0]).reduce((sum, r) => sum + (D.status(r).minutes ?? 0), 0);
  const pending = pendingFor();
  const leave = D.leaveOn(state, day).filter((r) => isAdmin() || r.person === personaId());
  const trend = last7.map((d) => ({ label: weekdayShort(d), full: dayFull(d), value: visible.filter((r) => r.day === d).length, highlight: d === day }));
  const recent = [...visible].sort((a, b) => b.entered - a.entered).slice(0, 6);
  const kpis = isAdmin()
    ? [
        ["users", t("Checked in today"), todays.length, [
          pill(t("Office") + " " + todays.filter((r) => r.startMode === "office").length, "outline"),
          pill(t("Remote") + " " + todays.filter((r) => r.startMode === "remote").length, "outline"),
          pill(t("Field") + " " + todays.filter((r) => r.startMode === "field").length, "outline"),
        ]],
        ["clock", t("Currently clocked in"), visible.filter((r) => !r.departed).length, t("Open sessions")],
        ["leaf", t("On leave today"), leave.length, leave.map((r) => D.member(state, r.person).name).join(", ") || t("Nobody")],
        ["inbox", t("Pending requests"), pending.length, t("Leave and corrections")],
        ["chart", t("Net time · last 7 days"), hours(net7), t("After unpaid breaks")],
      ]
    : [
        ["clock", t("Today"), (() => { const r = todays[0]; return r ? (r.departed ? t("Day complete") : t("Clocked in")) : t("Not clocked in"); })(), todays[0] ? workplace(todays[0]) : t("Choose an arrangement to start")],
        ["chart", t("Net time · last 7 days"), hours(net7), t("After unpaid breaks")],
        ["inbox", t("Pending requests"), pending.length, t("Your leave and corrections")],
        ["leaf", t("Annual leave left"), D.remaining(state, personaId(), "annual", day.slice(0, 4)), t("days left this year")],
      ];
  return h(
    "div",
    null,
    viewHead(t("Attendance overview"), dayFull(day) + " · " + zoneLabel()),
    h("section", { class: "kpis", "aria-label": t("Summary") }, kpis.map(([i, label, value, sub]) => h("div", { class: "kpi" }, h("p", { class: "kpi-label" }, icon(i), label), h("p", { class: "kpi-value" }, value), h("div", { class: "kpi-sub" }, sub)))),
    h(
      "div",
      { class: "grid two" },
      punchCard({ compact: true }),
      h(
        "section",
        { class: "card", "aria-labelledby": "trend-title" },
        h("div", { class: "card-head" }, h("div", null, h("p", { class: "eyebrow" }, t("Attendance trend")), h("h2", { id: "trend-title" }, t("Daily check-ins"))), h("span", { class: "muted" }, t("7 days"))),
        barChart({ id: "trend", title: t("Check-ins per day"), description: t("Number of attendance records for each of the last seven days, from the sample dataset."), data: trend, unit: t("Check-ins") }),
      ),
    ),
    h(
      "section",
      { class: "card", "aria-labelledby": "quick-title" },
      h("div", { class: "card-head" }, h("h2", { id: "quick-title" }, t("Quick actions"))),
      h(
        "div",
        { class: "quick" },
        h("a", { class: "quick-item", href: "#attendance" }, icon("clock"), h("span", null, h("b", null, t("My attendance")), h("small", null, t("Clock in, timeline and history")))),
        h("a", { class: "quick-item", href: "#requests" }, icon("inbox"), h("span", null, h("b", null, isAdmin() ? t("Review requests") : t("My requests")), h("small", null, t("{n} pending", { n: pending.length })))),
        isAdmin()
          ? h("a", { class: "quick-item", href: "#register" }, icon("register"), h("span", null, h("b", null, t("Attendance register")), h("small", null, t("Today's records by person"))))
          : h("button", { type: "button", class: "quick-item", on: { click: () => leaveDialog() } }, icon("leaf"), h("span", null, h("b", null, t("Request leave")), h("small", null, t("Annual, sick or special leave")))),
        h("a", { class: "quick-item", href: "#reports" }, icon("reports"), h("span", null, h("b", null, t("Reports")), h("small", null, t("Summaries, CSV and print")))),
      ),
    ),
    h(
      "section",
      { class: "card", "aria-labelledby": "recent-title" },
      h("div", { class: "card-head" }, h("h2", { id: "recent-title" }, t("Recent attendance")), h("a", { class: "btn link", href: isAdmin() ? "#register" : "#attendance" }, h("span", null, isAdmin() ? t("Open register") : t("View history")), icon("arrow"))),
      recordTable(recent, { caption: t("Recent attendance"), person: isAdmin() }),
    ),
  );
}

// ---------- My attendance ----------
function punchCard({ compact = false } = {}) {
  const id = personaId();
  const day = today();
  const open = D.openRecord(state, id);
  const done = !open && state.attendance.find((r) => r.person === id && r.day === day);
  const title = open ? t("You’re clocked in") : done ? t("Day complete") : t("Ready to clock in?");
  const mode = select(
    ["office", "remote", "field"].map((m) => [m, t(MODE_LABEL[m])]),
    ui.mode,
    { dataset: { key: "mode-" + (compact ? "c" : "f") }, disabled: !!done, on: { change: (e) => update(() => (ui.mode = e.target.value)) } },
  );
  const office = select([["north", state.org.office]], "north", { disabled: !!done || ui.mode !== "office", dataset: { key: "office-" + (compact ? "c" : "f") } });
  const action = open ? "out" : "in";
  return h(
    "section",
    { class: "card punch" + (compact ? " compact" : ""), "aria-labelledby": "punch-title-" + compact },
    h("div", { class: "card-head" }, h("p", { class: "eyebrow" }, icon("clock"), t("My attendance")), h("p", { class: "clock", "aria-hidden": "true" }, h("span", { dataset: { tick: "clock" } }, clockOf(new Date())))),
    h("h2", { id: "punch-title-" + compact, class: "punch-title", "aria-live": "polite" }, title),
    h(
      "p",
      { class: "muted" },
      open
        ? [t("Started at {time}", { time: timeOf(open.entered) }), " · ", workplace(open), " · ", h("span", { dataset: { tick: "elapsed" } }, elapsed(open))]
        : done
          ? [timeOf(done.entered), "–", timeOf(done.departed), " · ", workplace(done), " · ", t("Net"), " ", hours(D.status(done).minutes)]
          : t("Choose where you’re working today."),
    ),
    done
      ? h("p", { class: "receipt" }, icon("check"), t("Your work session has been saved."), " ", t("One session per work date, as in the released app."))
      : h(
          "div",
          { class: "punch-form" },
          field(open ? t("Work arrangement at clock-out") : t("Work arrangement"), mode),
          field(t("Office (if applicable)"), office),
          h(
            "button",
            {
              type: "button",
              class: "btn primary",
              dataset: { key: "punch-" + (compact ? "c" : "f") },
              on: {
                click: () =>
                  update(
                    () => D.punch(state, id, action, ui.mode),
                    action === "in" ? t("Clocked in at {time}. This record exists only in this tab.", { time: timeOf(new Date()) }) : t("Clocked out at {time}. Your sample day is complete.", { time: timeOf(new Date()) }),
                  ),
              },
            },
            icon(action === "in" ? "login" : "logout"),
            h("span", null, action === "in" ? t("Clock in") : t("Clock out")),
          ),
        ),
    h("p", { class: "privacy-line" }, icon("shield"), h("span", null, h("b", null, t("No photo or location collected")), " ", h("span", { class: "muted" }, t("This demo cannot access your camera or location.")))),
  );
}
function elapsed(r) {
  const min = Math.max(0, Math.floor((Date.now() - r.entered) / 60000));
  return t("Session {time}", { time: hours(min) });
}
function attendance() {
  const id = personaId();
  const person = me();
  const day = today();
  const mine = state.attendance.filter((r) => r.person === id).sort((a, b) => b.entered - a.entered);
  const todayRec = mine.find((r) => r.day === day);
  return h(
    "div",
    null,
    viewHead(t("My attendance"), t("Signed in as {name}, a fictional {role}.", { name: person.name, role: t(ROLE_LABEL[person.role]).toLowerCase() }), button(t("Download my data"), { class: "btn ghost small", dataset: { key: "my-data" }, on: { click: downloadMyData } }, "download")),
    h(
      "div",
      { class: "grid attendance-grid" },
      punchCard(),
      h(
        "section",
        { class: "card profile", "aria-labelledby": "profile-title" },
        h("span", { class: "avatar lg", "aria-hidden": "true" }, initials(person.name)),
        h("h2", { id: "profile-title" }, person.name),
        h("p", { class: "muted" }, t(ROLE_LABEL[person.role]), " · ", deptName(person.department)),
        h(
          "dl",
          { class: "meta-list" },
          h("div", null, h("dt", null, t("Schedule")), h("dd", null, t("Mon–Fri"), " · ", state.org.start, "–", state.org.end)),
          h("div", null, h("dt", null, t("Arrival grace")), h("dd", null, t("{n} minutes", { n: state.org.grace }))),
          h("div", null, h("dt", null, t("Unpaid break")), h("dd", null, t("{n} minutes", { n: state.org.rest }))),
          h("div", null, h("dt", null, t("Office")), h("dd", null, state.org.office)),
          h("div", null, h("dt", null, t("Time zone")), h("dd", null, zoneLabel())),
          h("div", null, h("dt", null, t("Email")), h("dd", null, person.email)),
        ),
        h("p", { class: "date-line" }, icon("calendar"), dayFull(day)),
      ),
    ),
    h(
      "section",
      { class: "card", "aria-labelledby": "timeline-title" },
      h("div", { class: "card-head" }, h("div", null, h("p", { class: "eyebrow" }, t("Today")), h("h2", { id: "timeline-title" }, t("Daily timeline")))),
      timeline(todayRec, day),
      h(
        "p",
        { class: "note" },
        icon("info"),
        t("Breaks: Alder Studio deducts a {n}-minute unpaid break from each completed session. The alpha records breaks as a policy deduction; it has no separate break punches.", { n: state.org.rest }),
      ),
    ),
    h(
      "section",
      { class: "card", "aria-labelledby": "history-title" },
      h(
        "div",
        { class: "card-head" },
        h("div", null, h("p", { class: "eyebrow" }, t("Most recent first")), h("h2", { id: "history-title" }, t("Attendance history"))),
        h("div", { class: "head-actions" }, button(t("Request leave"), { class: "btn ghost small", dataset: { key: "hist-leave" }, on: { click: () => leaveDialog() } }, "leaf"), button(t("Correct attendance"), { class: "btn ghost small", dataset: { key: "hist-correct" }, on: { click: () => correctionDialog() } }, "edit")),
      ),
      recordTable(mine.slice(0, ui.historyAll ? 21 : 7), { caption: t("Attendance history"), person: false, actions: "correct", empty: t("Record a shift before requesting a correction.") }),
      mine.length > 7
        ? h(
            "button",
            { type: "button", class: "btn ghost small more", "aria-expanded": String(ui.historyAll), dataset: { key: "history-more" }, on: { click: () => update(() => (ui.historyAll = !ui.historyAll)) } },
            h("span", null, ui.historyAll ? t("Show fewer records") : t("Show {n} more records", { n: Math.min(21, mine.length) - 7 })),
          )
        : null,
    ),
  );
}
function timeline(r, day) {
  const startH = 6, endH = 22, span = (endH - startH) * 60;
  const pos = (date) => Math.min(100, Math.max(0, ((D.minuteOfDay(date, state.org.zone) - startH * 60) / span) * 100));
  const track = h("div", { class: "track", "aria-hidden": "true" });
  for (let hr = startH; hr <= endH; hr += 2) {
    const tick = h("span", { class: "hour" }, String(hr).padStart(2, "0") + ":00");
    tick.style.left = (((hr - startH) * 60) / span) * 100 + "%";
    track.append(tick);
  }
  if (state.org.weekdays.includes(D.weekday(day))) {
    const plan = h("span", { class: "planned" });
    plan.style.left = pos(D.at(day, state.org.start)) + "%";
    plan.style.width = pos(D.at(day, state.org.end)) - pos(D.at(day, state.org.start)) + "%";
    track.append(plan);
  }
  if (r) {
    const bar = h("span", { class: "session" + (r.departed ? "" : " live"), dataset: r.departed ? {} : { tick: "bar" } });
    bar.style.left = pos(r.entered) + "%";
    bar.style.width = Math.max(0.6, pos(r.departed ?? new Date()) - pos(r.entered)) + "%";
    track.append(bar);
  }
  const now = h("span", { class: "now", dataset: { tick: "now" } });
  now.style.left = pos(new Date()) + "%";
  track.append(now);
  const events = [
    state.org.weekdays.includes(D.weekday(day)) ? [state.org.start, t("Planned shift starts") + " · " + t("{n}-minute grace", { n: state.org.grace })] : [null, t("Not a scheduled working day; late and early flags do not apply.")],
    r && [timeOf(r.entered), t("Clocked in") + " · " + t(MODE_LABEL[r.startMode])],
    r?.departed && [timeOf(r.departed), t("Clocked out") + " · " + t(MODE_LABEL[r.endMode])],
    r?.departed && [null, t("Net time") + " " + hours(D.status(r).minutes) + " " + t("after the unpaid break")],
    !r && [null, t("No attendance recorded today yet.")],
    state.org.weekdays.includes(D.weekday(day)) && [state.org.end, t("Planned shift ends")],
  ].filter(Boolean);
  return h(
    "div",
    { class: "timeline" },
    h("div", { class: "track-wrap" }, track, h("p", { class: "legend", "aria-hidden": "true" }, h("span", { class: "key planned" }), t("Planned shift"), h("span", { class: "key session" }), t("Recorded session"), h("span", { class: "key now" }), t("Now"))),
    h("ol", { class: "events" }, events.map(([time, text]) => h("li", null, h("span", { class: "time" }, time ?? "·"), h("span", null, text)))),
  );
}
function downloadMyData() {
  const id = personaId();
  const person = me();
  const data = {
    notice: "Synthetic Commonform Attend showroom data. All names and records are fictional.",
    person: { name: person.name, email: person.email, role: person.role, department: D.departments.find((d) => d.id === person.department)?.name ?? null },
    attendance: state.attendance.filter((r) => r.person === id).map((r) => ({ work_date: r.day, clock_in: r.entered.toISOString(), clock_out: r.departed?.toISOString() ?? null, arrival_mode: r.startMode, departure_mode: r.endMode, net_minutes: D.status(r).minutes })),
    requests: state.requests.filter((r) => r.person === id).map(({ kind, category, first, last, note, state: st }) => ({ kind, category, first, last, note, state: st })),
  };
  save(JSON.stringify(data, null, 2), "commonform-attend-my-data-sample.json", "application/json");
  toast(t("Downloaded your synthetic personal data as JSON."));
}
function save(text, filename, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = h("a", { href: url, download: filename, hidden: true });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ---------- Employees ----------
function todayState(id) {
  const day = today();
  if (D.leaveOn(state, day).some((r) => r.person === id)) return pill(t("On leave"), "outline");
  const r = state.attendance.find((x) => x.person === id && x.day === day);
  if (!r) return h("span", { class: "muted" }, "—");
  return pill((r.departed ? t("Complete") : t("Clocked in")) + " · " + t(MODE_LABEL[r.startMode]), r.departed ? "" : "green");
}
function people() {
  const f = ui.people;
  const q = f.q.trim().toLowerCase();
  const list = state.members.filter(
    (m) => (f.dept === "all" || m.department === f.dept) && (!q || m.name.toLowerCase().includes(q) || m.email.includes(q) || t(ROLE_LABEL[m.role]).toLowerCase().includes(q)),
  );
  const search = h("input", { type: "search", value: f.q, placeholder: t("Name, email or role"), dataset: { key: "people-q" }, autocomplete: "off", on: { input: (e) => update(() => (f.q = e.target.value)) } });
  return h(
    "div",
    null,
    viewHead(t("Employees"), t("{n} people in the synthetic directory · {a} active", { n: state.members.length, a: state.members.filter((m) => m.active).length })),
    h(
      "section",
      { class: "card" },
      h(
        "div",
        { class: "toolbar", role: "search", "aria-label": t("Filter employees") },
        field(t("Search people"), search),
        field(t("Department"), select([["all", t("All departments")], ...D.departments.map((d) => [d.id, t(d.name)])], f.dept, { dataset: { key: "people-dept" }, on: { change: (e) => update(() => (f.dept = e.target.value)) } })),
      ),
      h("p", { class: "result-count", role: "status" }, t("{n} shown", { n: list.length })),
      list.length
        ? h(
            "div",
            { class: "table-wrap", role: "region", "aria-label": t("Team directory"), tabindex: "0" },
            h(
              "table",
              { class: "data responsive" },
              h("caption", { class: "sr-only" }, t("Team directory")),
              h("thead", null, h("tr", null, [t("Person"), t("Role"), t("Department"), t("Status"), t("Today")].map((x) => h("th", { scope: "col" }, x)), h("th", { scope: "col" }, h("span", { class: "sr-only" }, t("Actions"))))),
              h(
                "tbody",
                null,
                list.map((m) =>
                  h(
                    "tr",
                    null,
                    h("th", { scope: "row", "data-label": t("Person") }, h("div", { class: "person" }, h("span", { class: "avatar sm", "aria-hidden": "true" }, initials(m.name)), h("span", null, h("b", null, m.name), h("small", null, m.email)))),
                    h("td", { "data-label": t("Role") }, t(ROLE_LABEL[m.role])),
                    h("td", { "data-label": t("Department") }, deptName(m.department)),
                    h("td", { "data-label": t("Status") }, pill(m.active ? t("Active") : t("Inactive"), m.active ? "" : "muted")),
                    h("td", { "data-label": t("Today") }, todayState(m.id)),
                    h("td", { class: "row-action" }, button(t("View details"), { class: "btn link", dataset: { key: "person-" + m.id }, "aria-label": t("View details for {name}", { name: m.name }), on: { click: () => personDialog(m.id) } })),
                  ),
                ),
              ),
            ),
          )
        : h("p", { class: "empty-row" }, t("No people match these filters.")),
    ),
  );
}

// ---------- Attendance register ----------
function register() {
  const f = ui.register;
  const q = f.q.trim().toLowerCase();
  const all = state.attendance.filter((r) => r.day === f.day);
  const rows = all
    .filter((r) => {
      const m = D.member(state, r.person);
      const st = D.status(r);
      return (
        (!q || m.name.toLowerCase().includes(q)) &&
        (f.dept === "all" || m.department === f.dept) &&
        (f.mode === "all" || r.startMode === f.mode || r.endMode === f.mode) &&
        (f.status === "all" || (f.status === "open" && st.open) || (f.status === "late" && st.late) || (f.status === "early" && st.early) || (f.status === "complete" && !st.open && !st.late && !st.early))
      );
    })
    .sort((a, b) => a.entered - b.entered);
  const max = today();
  const shift = (n) => update(() => (f.day = D.addDays(f.day, n) > max ? max : D.addDays(f.day, n)));
  return h(
    "div",
    null,
    viewHead(t("Attendance register"), dayFull(f.day) + " · " + t("{n} records", { n: all.length })),
    h(
      "section",
      { class: "card" },
      h(
        "div",
        { class: "toolbar", role: "search", "aria-label": t("Filter the register") },
        h(
          "div",
          { class: "date-step" },
          button("", { class: "icon-btn", "aria-label": t("Previous day"), dataset: { key: "reg-prev" }, on: { click: () => shift(-1) } }, "chevron-left"),
          field(t("Date"), h("input", { type: "date", value: f.day, max, dataset: { key: "reg-day" }, on: { change: (e) => e.target.value && update(() => (f.day = e.target.value > max ? max : e.target.value)) } })),
          button("", { class: "icon-btn", "aria-label": t("Next day"), disabled: f.day >= max, dataset: { key: "reg-next" }, on: { click: () => shift(1) } }, "chevron"),
        ),
        field(t("Search"), h("input", { type: "search", value: f.q, placeholder: t("Person"), autocomplete: "off", dataset: { key: "reg-q" }, on: { input: (e) => update(() => (f.q = e.target.value)) } })),
        field(t("Department"), select([["all", t("All departments")], ...D.departments.map((d) => [d.id, t(d.name)])], f.dept, { dataset: { key: "reg-dept" }, on: { change: (e) => update(() => (f.dept = e.target.value)) } })),
        field(t("Work arrangement"), select([["all", t("All arrangements")], ["office", t("Office")], ["remote", t("Remote")], ["field", t("Field")]], f.mode, { dataset: { key: "reg-mode" }, on: { change: (e) => update(() => (f.mode = e.target.value)) } })),
        field(t("Status"), select([["all", t("All statuses")], ["open", t("Clocked in")], ["complete", t("Complete")], ["late", t("Late")], ["early", t("Early")]], f.status, { dataset: { key: "reg-status" }, on: { change: (e) => update(() => (f.status = e.target.value)) } })),
      ),
      h(
        "p",
        { class: "result-count", role: "status" },
        t("{n} shown", { n: rows.length }),
        " · ",
        ["office", "remote", "field"].map((m, i) => [i ? " · " : "", t(MODE_LABEL[m]), " ", rows.filter((r) => r.startMode === m).length]),
      ),
      recordTable(rows, { caption: t("Attendance register"), empty: D.weekday(f.day) > 5 ? t("No attendance on this non-working day matches the filters.") : t("No records match these filters.") }),
    ),
  );
}

// ---------- Requests ----------
function requests() {
  const id = personaId();
  const f = ui.requests;
  const year = today().slice(0, 4);
  const list = state.requests
    .filter((r) => isAdmin() || r.person === id)
    .filter((r) => f.filter === "all" || (f.filter === "pending" ? r.state === "pending" : r.kind === f.filter));
  return h(
    "div",
    null,
    viewHead(
      isAdmin() ? t("Requests") : t("My requests"),
      isAdmin() ? t("Review leave and attendance corrections. Reviewers cannot decide their own requests.") : t("Request leave or correct a recorded shift. A reviewer decides each request."),
      button(t("Request leave"), { class: "btn ghost small", dataset: { key: "req-leave" }, on: { click: () => leaveDialog() } }, "leaf"),
      button(t("Correct attendance"), { class: "btn ghost small", dataset: { key: "req-correct" }, on: { click: () => correctionDialog() } }, "edit"),
    ),
    h(
      "section",
      { class: "balances", "aria-label": t("Your leave balance for {year}", { year }) },
      D.categories.map((c) => {
        const left = D.remaining(state, id, c.id, year);
        const bar = h("span", { class: "meter-fill" });
        bar.style.width = Math.max(0, (left / c.days) * 100) + "%";
        return h("div", { class: "balance" }, h("p", null, categoryName(c.id)), h("p", { class: "kpi-value" }, left, h("small", null, " / ", c.days)), h("span", { class: "meter", "aria-hidden": "true" }, bar), h("p", { class: "muted small" }, t("days left this year")));
      }),
    ),
    h(
      "section",
      { class: "card" },
      h(
        "fieldset",
        { class: "segmented tabs" },
        h("legend", { class: "sr-only" }, t("Show")),
        [
          ["all", t("All")],
          ["pending", t("Pending")],
          ["leave", t("Leave")],
          ["correction", t("Corrections")],
        ].map(([v, label]) => h("label", null, h("input", { type: "radio", name: "req-filter", value: v, checked: f.filter === v, dataset: { key: "req-" + v }, on: { change: () => update(() => (f.filter = v)) } }), h("span", null, label))),
      ),
      h("p", { class: "result-count", role: "status" }, t("{n} shown", { n: list.length })),
      list.length ? h("ul", { class: "requests" }, list.map(requestItem)) : h("p", { class: "empty-row" }, t("No requests yet.")),
    ),
  );
}
function requestItem(r) {
  const m = D.member(state, r.person);
  const own = r.person === personaId();
  const tone = { pending: "amber", approved: "green", declined: "red" }[r.state];
  const label = { pending: t("Pending"), approved: t("Approved"), declined: t("Declined") }[r.state];
  let detail;
  if (r.kind === "leave") {
    const days = D.daysBetween(r.first, r.last) + 1;
    detail = [categoryName(r.category), " · ", r.first === r.last ? dayMedium(r.first) : dayMedium(r.first) + " – " + dayMedium(r.last), " · ", t(days === 1 ? "{n} day" : "{n} days", { n: days })];
  } else {
    const e = state.attendance.find((x) => x.id === r.entry);
    detail = [
      dayMedium(e.day),
      " · ",
      h("span", { class: "was" }, r.state === "approved" ? t("corrected") : timeOf(e.entered) + "–" + timeOf(e.departed)),
      " → ",
      h("b", null, timeOf(r.newIn) + "–" + timeOf(r.newOut)),
    ];
  }
  const reviewer = r.reviewer && D.member(state, r.reviewer);
  return h(
    "li",
    { class: "request", tabindex: "-1", dataset: { key: "item-" + r.id } },
    h("div", { class: "request-main" }, personCell(r.person), h("div", { class: "request-body" }, h("p", { class: "request-kind" }, pill(r.kind === "leave" ? t("Leave") : t("Correction"), "outline"), " ", detail), h("p", { class: "quote" }, "“", r.note, "”"))),
    h(
      "div",
      { class: "request-side" },
      pill(label, tone),
      r.state !== "pending"
        ? h("small", { class: "muted" }, reviewer ? t("by {name}", { name: reviewer.name }) : "")
        : isAdmin() && !own
          ? h(
              "div",
              { class: "decide" },
              button(t("Approve"), { class: "btn primary small", "aria-label": t("Approve request from {name}", { name: m.name }), dataset: { key: "approve-" + r.id }, on: { click: () => decideRequest(r.id, "approved") } }, "check"),
              button(t("Decline"), { class: "btn ghost small", "aria-label": t("Decline request from {name}", { name: m.name }), dataset: { key: "decline-" + r.id }, on: { click: () => decideRequest(r.id, "declined") } }, "close"),
            )
          : h("small", { class: "muted" }, own && isAdmin() ? t("Awaiting another reviewer") : t("Awaiting review")),
    ),
  );
}
function decideRequest(id, decision) {
  const r = state.requests.find((x) => x.id === id);
  const name = D.member(state, r.person).name;
  update(() => D.decide(state, personaId(), id, decision), decision === "approved" ? t("Approved the request from {name}. Related views are updated.", { name }) : t("Declined the request from {name}.", { name }), "item-" + id);
}

// ---------- Reports ----------
function reportRows() {
  const f = ui.reports;
  const { from, until } = D.period(f.period, f.anchor);
  const rows = D.visibleRecords(state, personaId())
    .filter((r) => r.day >= from && r.day <= until)
    .filter((r) => f.dept === "all" || D.member(state, r.person).department === f.dept)
    .sort((a, b) => (a.day === b.day ? a.entered - b.entered : a.day < b.day ? -1 : 1));
  return { from, until, rows };
}
function reports() {
  const f = ui.reports;
  const { from, until, rows } = reportRows();
  const stats = rows.map(D.status);
  const net = stats.reduce((sum, x) => sum + (x.minutes ?? 0), 0);
  const label = f.period === "day" ? dayFull(from) : f.period === "month" ? monthName(from) : dayMedium(from) + " – " + dayMedium(until);
  const deptTotals = D.departments
    .map((d) => {
      const own = rows.filter((r) => D.member(state, r.person).department === d.id);
      return { id: d.id, name: t(d.name), sessions: own.length, minutes: own.reduce((sum, r) => sum + (D.status(r).minutes ?? 0), 0), late: own.filter((r) => D.status(r).late).length };
    })
    .filter((d) => d.sessions);
  const chart =
    f.period === "day"
      ? barChart({ id: "report-chart", title: t("Net hours by department"), description: t("Net hours recorded by each department on {day}.", { day: dayFull(from) }), data: deptTotals.map((d) => ({ label: d.name, value: Math.round(d.minutes / 6) / 10 })), format: (v) => v + "h", unit: t("Net hours") })
      : barChart({ id: "report-chart", title: t("Check-ins per day"), description: t("Attendance records per day from {from} to {until}.", { from: dayMedium(from), until: dayMedium(until) }), data: D.eachDay(from, until).map((d) => ({ label: f.period === "month" ? String(Number(d.slice(8))) : weekdayShort(d), full: dayFull(d), value: rows.filter((r) => r.day === d).length, highlight: d === today() })), unit: t("Check-ins") });
  return h(
    "div",
    null,
    viewHead(
      t("Reports"),
      isAdmin() ? t("Organisation-wide summaries from the sample dataset.") : t("Employees see reports for their own records."),
      button(t("Export CSV"), { class: "btn ghost small", dataset: { key: "csv" }, on: { click: exportCsv } }, "download"),
      button(t("Print register"), { class: "btn ghost small", dataset: { key: "print" }, on: { click: printRegister } }, "print"),
    ),
    h(
      "section",
      { class: "card" },
      h(
        "div",
        { class: "toolbar" },
        h(
          "fieldset",
          { class: "segmented" },
          h("legend", { class: "field-legend" }, t("Period")),
          [
            ["day", t("Daily")],
            ["week", t("Weekly")],
            ["month", t("Monthly")],
          ].map(([v, l]) => h("label", null, h("input", { type: "radio", name: "period", value: v, checked: f.period === v, dataset: { key: "period-" + v }, on: { change: () => update(() => (f.period = v)) } }), h("span", null, l))),
        ),
        field(t("Date within period"), h("input", { type: "date", value: f.anchor, max: today(), dataset: { key: "rep-day" }, on: { change: (e) => e.target.value && update(() => (f.anchor = e.target.value)) } })),
        isAdmin() ? field(t("Department"), select([["all", t("All departments")], ...D.departments.map((d) => [d.id, t(d.name)])], f.dept, { dataset: { key: "rep-dept" }, on: { change: (e) => update(() => (f.dept = e.target.value)) } })) : null,
      ),
      h("h2", { class: "period-title", "aria-live": "polite" }, label),
      h(
        "div",
        { class: "kpis inline" },
        [
          [t("Sessions"), rows.length],
          [t("Net time"), hours(net)],
          [t("Late arrivals"), stats.filter((x) => x.late).length],
          [t("Early departures"), stats.filter((x) => x.early).length],
          [t("Open sessions"), stats.filter((x) => x.open).length],
        ].map(([l, v]) => h("div", { class: "kpi" }, h("p", { class: "kpi-label" }, l), h("p", { class: "kpi-value" }, v))),
      ),
      chart,
    ),
    h(
      "section",
      { class: "card", "aria-labelledby": "dept-title" },
      h("div", { class: "card-head" }, h("h2", { id: "dept-title" }, t("Department totals"))),
      deptTotals.length
        ? h(
            "div",
            { class: "table-wrap", role: "region", "aria-label": t("Department totals"), tabindex: "0" },
            h(
              "table",
              { class: "data" },
              h("caption", { class: "sr-only" }, t("Department totals")),
              h("thead", null, h("tr", null, [t("Department"), t("Sessions"), t("Net time"), t("Late"), t("Share of net time")].map((x) => h("th", { scope: "col" }, x)))),
              h(
                "tbody",
                null,
                deptTotals.map((d) => {
                  const share = net ? Math.round((d.minutes / net) * 100) : 0;
                  const fill = h("span", { class: "meter-fill" });
                  fill.style.width = share + "%";
                  return h("tr", null, h("th", { scope: "row" }, d.name), h("td", null, d.sessions), h("td", null, hours(d.minutes)), h("td", null, d.late), h("td", null, h("span", { class: "share" }, h("span", { class: "meter", "aria-hidden": "true" }, fill), share + "%")));
                }),
              ),
            ),
          )
        : h("p", { class: "empty-row" }, t("No attendance recorded in this period.")),
    ),
    h(
      "section",
      { class: "card" },
      h("details", { class: "period-register" }, h("summary", null, t("Show all {n} records in this period", { n: rows.length })), recordTable(rows, { caption: t("Attendance register"), person: isAdmin() })),
    ),
  );
}
function exportCsv() {
  const f = ui.reports;
  const { from, until, rows } = reportRows();
  save(D.toCsv(state, rows), `commonform-attend-sample-${f.period}-${from}-to-${until}.csv`, "text/csv;charset=utf-8");
  toast(t("Exported {n} synthetic records as CSV.", { n: rows.length }));
}
function printRegister() {
  const { from, until, rows } = reportRows();
  const area = document.getElementById("print-area");
  area.replaceChildren(
    h("header", null, brand(true), h("p", null, t("Synthetic sample · not a real record"))),
    h("h1", null, t("Attendance report"), " · ", state.org.name),
    h("p", null, dayFull(from), from === until ? "" : " – " + dayFull(until), " · ", zoneLabel()),
    h(
      "table",
      null,
      h("thead", null, h("tr", null, [t("Person"), t("Department"), t("Work date"), t("Clock in"), t("Clock out"), t("Workplace"), t("Net time"), t("Status")].map((x) => h("th", { scope: "col" }, x)))),
      h(
        "tbody",
        null,
        rows.map((r) => {
          const m = D.member(state, r.person);
          const st = D.status(r);
          return h("tr", null, h("td", null, m.name), h("td", null, deptName(m.department)), h("td", null, dayShort(r.day)), h("td", null, timeOf(r.entered)), h("td", null, timeOf(r.departed)), h("td", null, workplace(r)), h("td", null, hours(st.minutes)), h("td", null, [st.late && t("Late"), st.early && t("Early")].filter(Boolean).join(" · ") || (st.open ? t("Clocked in") : t("Complete"))));
        }),
      ),
    ),
    h("footer", null, t("Printed from the Commonform Attend showroom. All names and records are fictional."), " · ", t("Time matters. People matter more.")),
  );
  toast(t("Opening the print dialog for {n} records.", { n: rows.length }));
  window.print();
}

// ---------- Settings ----------
function settings() {
  const def = (label, value, hint) => h("div", null, h("dt", null, label), h("dd", null, value, hint ? h("small", null, hint) : null));
  const badge = (live) => h("span", { class: "badge " + (live ? "live" : "") }, live ? t("Works in this demo") : t("Illustrative · read-only"));
  const month = D.period("month", today());
  const monthRows = state.attendance.filter((r) => r.day >= month.from && r.day <= month.until);
  return h(
    "div",
    null,
    viewHead(t("Settings"), t("In the released app, owners and administrators manage these settings. Here, only the interface language changes; other values explain the policy behind the sample data.")),
    h(
      "section",
      { class: "card settings", "aria-labelledby": "s-lang" },
      h("div", { class: "card-head" }, h("h2", { id: "s-lang" }, t("Language preferences")), badge(true)),
      h(
        "fieldset",
        { class: "radio-list" },
        h("legend", null, t("Interface language for this session")),
        [
          ["en", "English"],
          ["id", "Bahasa Indonesia"],
        ].map(([v, l]) => h("label", null, h("input", { type: "radio", name: "pref-lang", value: v, checked: ui.lang === v, dataset: { key: "pref-" + v }, on: { change: () => update(() => (ui.lang = v), v === "id" ? "Bahasa diubah ke Bahasa Indonesia." : "Language changed to English.") } }), h("span", { lang: v }, l))),
      ),
      h("p", { class: "hint" }, t("The organisation default for new members is English. Each person can switch language at any time.")),
    ),
    h(
      "section",
      { class: "card settings", "aria-labelledby": "s-org" },
      h("div", { class: "card-head" }, h("h2", { id: "s-org" }, t("Organisation")), badge(false)),
      h("dl", { class: "definition" }, def(t("Organisation name"), state.org.name), def(t("Time zone"), zoneLabel(), t("Work dates and times follow the organisation time zone; the server clock decides when each punch happened.")), def(t("Departments"), D.departments.map((d) => t(d.name)).join(", ")), def(t("Offices"), state.org.office)),
    ),
    h(
      "section",
      { class: "card settings", "aria-labelledby": "s-modes" },
      h("div", { class: "card-head" }, h("h2", { id: "s-modes" }, t("Sample work arrangements")), badge(false)),
      h(
        "ul",
        { class: "modes" },
        [
          ["office", "building", "Work at {office}. Optional office geofence checks apply only here when enabled."],
          ["remote", "home", "Work from home or another remote location. No location is requested."],
          ["field", "map", "Work at client sites or on the road. Arrival and departure may differ, for example Field → Office."],
        ].map(([m, i, text]) => h("li", null, icon(i, "icon feature-icon"), h("div", null, h("h3", null, t(MODE_LABEL[m])), h("p", null, t(text, { office: state.org.office })), h("p", { class: "muted small" }, t("{n} sessions this month", { n: monthRows.filter((r) => r.startMode === m).length }))))),
      ),
    ),
    h(
      "section",
      { class: "card settings", "aria-labelledby": "s-policy" },
      h("div", { class: "card-head" }, h("h2", { id: "s-policy" }, t("Attendance policy")), badge(false)),
      h(
        "dl",
        { class: "definition" },
        def(t("Working days"), t("Monday to Friday"), t("Punches on other days carry no planned shift, so late and early flags do not apply.")),
        def(t("Shift"), state.org.start + "–" + state.org.end, t("Members can also be assigned named shifts, including overnight shifts.")),
        def(t("Arrival grace"), t("{n} minutes", { n: state.org.grace }), t("A clock-in more than {n} minutes after the planned start is marked late.", { n: state.org.grace })),
        def(t("Unpaid break"), t("{n} minutes", { n: state.org.rest }), t("Deducted automatically from each completed session's net time.")),
        def(t("Flexible hours"), t("Off"), t("When on, late and early flags are skipped.")),
        def(t("Leave categories"), D.categories.map((c) => categoryName(c.id) + " " + c.days).join(" · "), t("Calendar days per year; approvals check overlaps and remaining allowance.")),
      ),
      h("p", { class: "hint" }, t("Each attendance record keeps the policy in force when it was recorded, so later policy changes do not rewrite history.")),
    ),
    h(
      "section",
      { class: "card settings", "aria-labelledby": "s-privacy" },
      h("div", { class: "card-head" }, h("h2", { id: "s-privacy" }, t("Privacy and verification")), badge(false)),
      h(
        "dl",
        { class: "definition" },
        def(t("Office geofence verification"), t("Off"), t("When enabled, location is checked once on an office punch, compared with the boundary, then discarded.")),
        def(t("Camera verification"), t("Off"), t("When enabled, a fresh photo is re-encoded, stored privately and expires.")),
        def(t("Maximum uncertainty (metres)"), String(state.org.accuracy)),
        def(t("Photo retention (days)"), String(state.org.evidenceDays)),
        def(t("Attendance retention (days)"), String(state.org.attendanceDays)),
        def(t("Manual review"), t("Always available"), t("Employees can always use the manual path instead of device checks.")),
      ),
      h("p", { class: "note" }, icon("shield"), t("This showroom never requests camera, microphone or location access. Its Permissions-Policy header blocks all three, and nothing you do here leaves this tab.")),
    ),
  );
}

// ---------- dialogs ----------
function dialog(title, body, { actions = [], wide = false } = {}) {
  const opener = document.activeElement;
  const openerKey = opener?.dataset?.key;
  const titleId = "dlg-" + Math.random().toString(36).slice(2, 8);
  const el = h(
    "dialog",
    { class: "dialog" + (wide ? " wide" : ""), "aria-labelledby": titleId },
    h("div", { class: "dialog-head" }, h("h2", { id: titleId }, title), h("button", { type: "button", class: "icon-btn", "aria-label": t("Close"), on: { click: () => el.close() } }, icon("close"))),
    h("div", { class: "dialog-body" }, body),
    actions.length ? h("div", { class: "dialog-actions" }, actions) : null,
  );
  el.addEventListener("close", () => {
    el.remove();
    const back = opener?.isConnected ? opener : openerKey && root().querySelector(`[data-key="${CSS.escape(openerKey)}"]`);
    (back || document.getElementById("view-title"))?.focus({ preventScroll: true });
  });
  el.addEventListener("click", (e) => {
    if (e.target === el) el.close();
  });
  document.body.append(el);
  el.showModal();
  return el;
}
function formDialog(title, fields, submitLabel, onSubmit, intro) {
  const error = h("p", { class: "form-error", role: "alert" });
  const form = h("form", { class: "dialog-form", novalidate: true }, intro && h("p", { class: "muted" }, intro), fields, error);
  let el;
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    try {
      const message = onSubmit(new FormData(form));
      el.close();
      render();
      toast(message);
    } catch (err) {
      if (!(err instanceof D.Problem)) throw err;
      error.textContent = t(PROBLEMS[err.message] ?? "Unable to save. Please try again.");
    }
  });
  const submit = h("button", { type: "submit", class: "btn primary" }, h("span", null, submitLabel));
  const cancel = h("button", { type: "button", class: "btn ghost", on: { click: () => el.close() } }, h("span", null, t("Cancel")));
  form.append(h("div", { class: "dialog-actions in-form" }, cancel, submit));
  el = dialog(title, form);
  form.querySelector("input, select, textarea")?.focus();
  return el;
}
function leaveDialog() {
  const year = today().slice(0, 4);
  const start = D.addDays(today(), 3);
  formDialog(
    t("Request leave"),
    [
      field(t("Category"), select(D.categories.map((c) => [c.id, categoryName(c.id) + " · " + t("{n} days left this year", { n: D.remaining(state, personaId(), c.id, year) })]), "annual", { name: "category" })),
      h("div", { class: "row" }, field(t("First day"), h("input", { type: "date", name: "first", value: start, required: true })), field(t("Last day"), h("input", { type: "date", name: "last", value: start, required: true }))),
      field(t("Reason (avoid sensitive details)"), h("textarea", { name: "note", rows: 3, minlength: 3, maxlength: 400, required: true }), t("Synthetic text only. It stays in this tab.")),
    ],
    t("Submit leave"),
    (data) => {
      D.requestLeave(state, personaId(), Object.fromEntries(data));
      return t("Leave request submitted for review.");
    },
    t("Requests are reviewed by an owner, administrator, HR manager or the department supervisor."),
  );
}
function correctionDialog(entry) {
  const mine = state.attendance.filter((r) => r.person === personaId()).sort((a, b) => b.entered - a.entered).slice(0, 30);
  if (!mine.length) return toast(t("Record a shift before requesting a correction."), "err");
  const chosen = mine.find((r) => r.id === entry) ?? mine.find((r) => r.departed) ?? mine[0];
  const local = (d, fallback) => (d ? D.dayKey(d, state.org.zone) + "T" + timeOf(d) : fallback);
  const startInput = h("input", { type: "datetime-local", name: "start", value: local(chosen.entered), required: true });
  const endInput = h("input", { type: "datetime-local", name: "end", value: local(chosen.departed, chosen.day + "T" + state.org.end), required: true });
  const recordSelect = select(
    mine.map((r) => [r.id, dayShort(r.day) + " · " + timeOf(r.entered) + "–" + timeOf(r.departed)]),
    chosen.id,
    {
      name: "entry",
      on: {
        change: (e) => {
          const r = mine.find((x) => x.id === e.target.value);
          startInput.value = local(r.entered);
          endInput.value = local(r.departed, r.day + "T" + state.org.end);
        },
      },
    },
  );
  formDialog(
    t("Correct attendance"),
    [
      field(t("Recorded shift"), recordSelect),
      h("div", { class: "row" }, field(t("Correct clock in"), startInput), field(t("Correct clock out"), endInput)),
      field(t("Reason (avoid sensitive details)"), h("textarea", { name: "note", rows: 3, minlength: 3, maxlength: 400, required: true })),
    ],
    t("Submit correction"),
    (data) => {
      D.requestCorrection(state, personaId(), Object.fromEntries(data));
      return t("Correction submitted. The record changes only if a reviewer approves it.");
    },
    t("Times use the organisation time zone, {zone}. The corrected clock-out cannot be in the future.", { zone: zoneLabel() }),
  );
}
function recordDialog(id) {
  const r = state.attendance.find((x) => x.id === id);
  const m = D.member(state, r.person);
  const st = D.status(r);
  dialog(
    t("Attendance record"),
    [
      personCell(r.person),
      h(
        "dl",
        { class: "definition" },
        h("div", null, h("dt", null, t("Work date")), h("dd", null, dayFull(r.day))),
        h("div", null, h("dt", null, t("Clock in / out")), h("dd", null, timeOf(r.entered), " – ", r.departed ? timeOf(r.departed) : t("still clocked in"))),
        h("div", null, h("dt", null, t("Workplace")), h("dd", null, workplace(r), r.startMode === "office" ? " · " + state.org.office : "")),
        h("div", null, h("dt", null, t("Planned shift")), h("dd", null, r.plannedStart ? timeOf(r.plannedStart) + "–" + timeOf(r.plannedEnd) : t("None (non-working day)"))),
        h("div", null, h("dt", null, t("Policy snapshot")), h("dd", null, t("{g}-minute grace · {b}-minute unpaid break", { g: r.grace, b: r.rest }))),
        h("div", null, h("dt", null, t("Net time")), h("dd", null, hours(st.minutes))),
        h("div", null, h("dt", null, t("Status")), h("dd", null, statusPill(r), r.corrected ? [" ", pill(t("Corrected"), "outline")] : null)),
        h("div", null, h("dt", null, t("Verification")), h("dd", null, t("Manual review available"), h("small", null, t("No photo or location collected")))),
      ),
      h("p", { class: "note" }, icon("flask"), t("Sample record for {name}. Synthetic data, not a real person.", { name: m.name })),
    ],
  );
}
function personDialog(id) {
  const m = D.member(state, id);
  const month = D.period("month", today());
  const rows = state.attendance.filter((r) => r.person === id && r.day >= month.from && r.day <= month.until);
  const year = today().slice(0, 4);
  let el;
  el = dialog(
    m.name,
    [
      h("p", { class: "muted" }, t(ROLE_LABEL[m.role]), " · ", deptName(m.department), " · ", pill(m.active ? t("Active") : t("Inactive"), m.active ? "" : "muted")),
      h(
        "dl",
        { class: "definition" },
        h("div", null, h("dt", null, t("Email")), h("dd", null, m.email, h("small", null, t("Fictional address on a reserved example domain.")))),
        h("div", null, h("dt", null, t("Assigned shift")), h("dd", null, m.arrangement ? state.org.start + "–" + state.org.end : t("No attendance tracking"))),
        h("div", null, h("dt", null, t("Usual arrangement")), h("dd", null, m.arrangement ? (m.arrangement === "hybrid" ? t("Office") + " / " + t("Remote") : t(MODE_LABEL[m.arrangement])) : "—")),
        h("div", null, h("dt", null, t("This month")), h("dd", null, t("{n} sessions", { n: rows.length }), " · ", hours(rows.reduce((sum, r) => sum + (D.status(r).minutes ?? 0), 0)), " · ", t("{n} late", { n: rows.filter((r) => D.status(r).late).length }))),
        h("div", null, h("dt", null, t("Leave left")), h("dd", null, D.categories.map((c) => categoryName(c.id) + " " + D.remaining(state, id, c.id, year)).join(" · "))),
        h("div", null, h("dt", null, t("Today")), h("dd", null, todayState(id))),
      ),
    ],
    {
      actions: [
        button(t("View in register"), {
          class: "btn primary",
          on: {
            click: () => {
              Object.assign(ui.register, { q: m.name, dept: "all", mode: "all", status: "all" });
              el.close();
              go("register");
            },
          },
        }, "register"),
      ],
    },
  );
}

// ---------- live clock ----------
function tick() {
  const now = new Date();
  for (const el of document.querySelectorAll('[data-tick="clock"]')) el.textContent = clockOf(now);
  const open = D.openRecord(state, personaId());
  for (const el of document.querySelectorAll('[data-tick="elapsed"]')) if (open) el.textContent = elapsed(open);
  const day = today();
  for (const el of document.querySelectorAll('[data-tick="now"]')) {
    const min = D.minuteOfDay(now, state.org.zone);
    el.style.left = Math.min(100, Math.max(0, ((min - 360) / 960) * 100)) + "%";
  }
  if (open) {
    for (const el of document.querySelectorAll('[data-tick="bar"]')) {
      const a = ((D.minuteOfDay(open.entered, state.org.zone) - 360) / 960) * 100;
      const b = ((D.minuteOfDay(now, state.org.zone) - 360) / 960) * 100;
      el.style.width = Math.max(0.6, Math.min(100, b) - Math.max(0, a)) + "%";
    }
  }
  if (tick.day && tick.day !== day) render();
  tick.day = day;
}
setInterval(tick, 1000);

const VIEW_RENDERERS = { overview, attendance, people, register, requests, reports, settings };
render({ focus: false });
if (location.hash && parseRoute() !== "intro") document.getElementById("view-title")?.focus({ preventScroll: true });
