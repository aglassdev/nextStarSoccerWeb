import { CoachAttendanceData, normalizeName } from "./coachAttendance";
import { CalendarEvent } from "./googleCalendar";
import { computeFacilityCost } from "./facilityCost";

// Payouts only cover sessions from these dates onward; anything earlier is
// already settled. Gyau's share reaches back a month further than hourly pay:
// April's hourly coaches were paid at the time, but his share of April was
// not. Anchored to Eastern time, where the season is scheduled.
export const PAYOUT_START = "2026-05-01T00:00:00-04:00";
export const GYAU_PAYOUT_START = "2026-04-01T00:00:00-04:00";
const PAYOUT_START_MS = Date.parse(PAYOUT_START);

// From November 2026 on, the admin's session notes decide who coached, and the
// coach records are kept in line with them. A calendar description only fills
// in a session that has no coach records at all. Earlier months are left as
// they were paid.
export const RECORDS_WIN_FROM = "2026-11-01T00:00:00-04:00";
const RECORDS_WIN_FROM_MS = Date.parse(RECORDS_WIN_FROM);
const GYAU_PAYOUT_START_MS = Date.parse(GYAU_PAYOUT_START);

// Every session something is still owed on, which reaches back to Gyau's start.
export const isWithinPayoutWindow = (event: CalendarEvent): boolean =>
  Date.parse(event.startDateTime) >= GYAU_PAYOUT_START_MS;

// Before PAYOUT_START hourly pay is settled. It still comes off the session's
// profit, since it was spent, but it is no longer owed to anyone.
const isHourlySettled = (startDateTime: string): boolean =>
  Date.parse(startDateTime) < PAYOUT_START_MS;

// ── Rates ─────────────────────────────────────────────────────────────────────

// Group sessions pay $50 an hour unless a coach is listed below; camps pay
// every coach $25 an hour. Hourly pay is on exact elapsed time, so 1.5h at
// $50 is $75. (Nike camp coaches are paid separately, outside this page.)
export const GROUP_HOURLY = 50;
export const CAMP_HOURLY = 25;

// Group sessions at $25 an hour
const GROUP_HOURLY_25 = new Set([
  "ahmed ben youssef",
  "andrew stevens",
]);

// Group sessions at a flat amount per session, however long it runs
const GROUP_FLAT: Record<string, number> = {
  "sophia cusack": 50,
  "presley weiner": 50,
};

// Session leads. Neither draws an hourly rate: Gyau takes a share of the
// profit of each eligible session, and Torres keeps whatever is left after
// him, so Torres is left off this page entirely.
const GYAU = "phillip gyau";
const PAUL_TORRES = "paul torres";
const HEAD_COACHES = new Set([GYAU, PAUL_TORRES]);

// Booked as a session cost rather than a coach — a photographer, not staff.
// The figure comes out of session profit but earns no payout row of its own.
// Credited on sessions but neither paid here nor a cost to them: Peabo is a
// photographer, not staff, and his fee is not taken off session profit.
const NOT_PAID_HERE = new Set(["peabo"]);

export const SESSION_EXPENSES: Record<string, { label: string; amount: number }> = {
};

// Sessions paid at the camp rate though their title doesn't say "camp": the
// Pro+College group of Fall Camp week (Nov 23–27, 2026), and that weekend's
// morning groups (Nov 28–29), which the admin counts as camp sessions. Evening
// and afternoon groups stay at the group rate.
const CAMP_RATE_EVENTS = new Set([
  "1ndn701u0fnumktg7lem1d15gf_20261123T150000Z",
  "1ndn701u0fnumktg7lem1d15gf_20261124T150000Z",
  "1ndn701u0fnumktg7lem1d15gf_20261125T150000Z",
  "1ndn701u0fnumktg7lem1d15gf_20261126T150000Z",
  "1ndn701u0fnumktg7lem1d15gf_20261127T150000Z",
  "ffhrs4i03hhd291bkopqm6s6p2_20261128T150000Z",
  "hmf08ug28f9icgub0agpi3n55k_20261129T150000Z",
]);
const paidAsCamp = (event: CalendarEvent) => isCamp(event.title) || CAMP_RATE_EVENTS.has(event.id);

// ── Pay written in the session notes ──────────────────────────────────────────
// A note on one session that sets a coach's pay there, keyed by calendar event
// id, then coach. It replaces the rate below for that session only.
const NOTE_PAY: Record<string, Record<string, { amount: number; basis: string }>> = {
  // 11/17 5:30 "Brayden coached 30 mins / Ahmed coached 1 hour"
  "28g1akrk6vcmjerb29ftnp50h5_20261117T223000Z": {
    "brayden stevens": { amount: 25, basis: "0.5h × $50" },
    "ahmed ben youssef": { amount: 25, basis: "1h × $25" },
  },
  // 11/25 12:30 Fall Camp Youth "Arthur coaching (50)"
  "j437vrkn1u145uvt4tgdebql66_20261125T173000Z": {
    "arthur wheaton schopp": { amount: 50, basis: "$50" },
  },
  // 11/25 5:30 "Arthur coaching (50) / Kareem (25)"
  "28g1akrk6vcmjerb29ftnp50h5_20261125T223000Z": {
    "arthur wheaton schopp": { amount: 50, basis: "$50" },
    "karim metwalli": { amount: 25, basis: "$25" },
  },
  // 11/28 10 AM "Ryan coaching for 1 hour (25 an hour)": one hour of a camp-rate session
  "ffhrs4i03hhd291bkopqm6s6p2_20261128T150000Z": {
    "ryan machado": { amount: 25, basis: "1h × $25 (camp rate)" },
  },
};

// A note that pays a coach a share of what the session takes in, instead of a
// rate. Patrick Mullins' own sessions are otherwise left off this page; one
// listed here is ours, and he is paid his share of it.
const REVENUE_SHARE: Record<string, Record<string, number>> = {
  // 11/29 3 PM "Mullins pay session revenue x 75%."
  "7fl4t9tnp6gh8va7ml5lgnq6l0_20261129T200000Z": { "patrick mullins": 0.75 },
};

// Sessions a note says Gyau takes no share of, whatever they made: the
// Pro+College group on the first three days of Fall Camp week ("None goes to
// phillip revenue wise", "Phillip does not get percentage", "No compensation
// to Phillip").
const GYAU_NO_SHARE_EVENTS = new Set([
  "1ndn701u0fnumktg7lem1d15gf_20261123T150000Z",
  "1ndn701u0fnumktg7lem1d15gf_20261124T150000Z",
  "1ndn701u0fnumktg7lem1d15gf_20261125T150000Z",
]);
export const isGyauNoShareEvent = (eventId: string): boolean => GYAU_NO_SHARE_EVENTS.has(eventId);

// Phillip Gyau takes 50% (present) or 30% (absent) of each session's profit.
// The 5% admin fee comes off the session's raw income first, before any
// session expenses: profit = revenue − 5% admin − facility hire − coach pay
// − other costs, and his share is his percentage of that.
// Profits and losses both count, so a losing session reduces what he is owed.
export const ADMIN_FEE_RATE = 0.05;
export const GYAU_ATTENDED_SHARE = 0.5;
export const GYAU_ABSENT_SHARE = 0.3;

// ── Session classification ────────────────────────────────────────────────────

const lower = (s: string) => (s || "").toLowerCase();

const fmtUsd = (n: number) =>
  n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 });

export const isCamp = (title: string) => lower(title).includes("camp");
export const isNikeCamp = (title: string) =>
  lower(title).includes("nike") && isCamp(title);

// Privates, semi-privates and analysis work never feed Gyau's share.
export const isPrivateOrAnalysis = (title: string) => {
  const t = lower(title);
  return [
    "private session",
    "individual session",
    "two-person",
    "two person",
    "small group",
    "game analysis",
    "player report",
    "parent consultation",
  ].some(p => t.includes(p));
};

// Based on when the session actually starts rather than its name: several
// Sunday 3pm sessions are titled "Evening Group Training".
export const isWeekendAfternoon = (event: CalendarEvent): boolean => {
  if (event.dateOnly) return false;
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    weekday: "short",
    hour: "numeric",
    hour12: false,
  }).formatToParts(new Date(event.startDateTime));
  const weekday = parts.find(p => p.type === "weekday")?.value ?? "";
  const hour = Number(parts.find(p => p.type === "hour")?.value ?? "0");
  return (weekday === "Sat" || weekday === "Sun") && hour >= 12;
};

// Patrick Mullins runs sessions in Alexandria under his own name. Those are
// his business rather than ours, so they are left out of this page entirely.
// He is still paid as a support coach when he works one of our sessions.
export const isMullinsOwnSession = (event: CalendarEvent): boolean =>
  lower(event.title).includes("mullins");

// Only group training is paid through this page. Privates and analysis work
// each sit on their own Google calendar, so the source is what decides —
// titles vary too much to sort them reliably.
export const isPayableCalendar = (event: CalendarEvent): boolean =>
  event.calendar === "public";

// Camp days Gyau takes no share of at all, whatever they made (Eastern
// dates): the camp in the first week of September 2026. The week's evening
// group sessions are not camps and still count.
const GYAU_NO_SHARE_CAMP_DAYS = new Set(["2026-09-01", "2026-09-02", "2026-09-03", "2026-09-04"]);

// A special weekday-morning session (a holiday Monday, a no-school day) that
// Gyau attended earns his 50% whatever it's called; one he missed only counts
// if it's a camp or group session like any other.
const isWeekdayMorning = (event: CalendarEvent): boolean => {
  if (event.dateOnly) return false;
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York", weekday: "short", hour: "numeric", hour12: false,
  }).formatToParts(new Date(event.startDateTime));
  const weekday = parts.find(p => p.type === "weekday")?.value ?? "";
  const hour = Number(parts.find(p => p.type === "hour")?.value ?? "0");
  return !["Sat", "Sun"].includes(weekday) && hour < 12;
};

export const gyauEligibleWhenAttended = (event: CalendarEvent): boolean =>
  gyauEligible(event) ||
  (isWeekdayMorning(event) && !isPrivateOrAnalysis(event.title) &&
    !(isCamp(event.title) && GYAU_NO_SHARE_CAMP_DAYS.has(easternDay(event.startDateTime))));

const isFriday = (event: CalendarEvent): boolean =>
  new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short" })
    .format(new Date(event.startDateTime)) === "Fri";

// Camps and group sessions are the only revenue Gyau shares in, and Friday
// sessions always count, whatever they're called (some Fridays are titled
// just "Next Star x Nike Evening"). Weekend afternoons and privates are
// excluded whether or not he was there.
export const gyauEligible = (event: CalendarEvent): boolean => {
  if (isPrivateOrAnalysis(event.title)) return false;
  if (isWeekendAfternoon(event)) return false;
  if (isCamp(event.title) && GYAU_NO_SHARE_CAMP_DAYS.has(easternDay(event.startDateTime))) return false;
  return isCamp(event.title) || lower(event.title).includes("group") || isFriday(event);
};

const easternDay = (iso: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date(iso));

// "2026-04" for the month a session falls in, read in Eastern time so a 9pm
// session on the last of the month does not slide into the next one.
export const easternMonthKey = (iso: string) => easternDay(iso).slice(0, 7);

export const easternMonthLabel = (key: string) => {
  const [y, m] = key.split("-").map(Number);
  return new Date(y, (m || 1) - 1, 1).toLocaleDateString("en-US", { month: "long", year: "numeric" });
};

// A Nike camp day is sold as an overlapping half day and full day at the same
// start time. They are one session on the ground, so they are combined: the
// revenue adds up, but the facility hire and each coach's pay are only counted
// once, and Gyau takes his share of the day as a whole.
const nikeCampDayKey = (event: CalendarEvent): string | null => {
  if (!isNikeCamp(event.title)) return null;
  const t = lower(event.title);
  if (!t.includes("half day") && !t.includes("full day")) return null;
  return `nike-camp::${easternDay(event.startDateTime)}`;
};

// Collapses the grouped events into one synthetic session spanning the longest
// of them, so hourly pay reflects the real length of the day.
const mergeSessionEvents = (group: CalendarEvent[]): CalendarEvent => {
  const byStart = [...group].sort((a, b) => Date.parse(a.startDateTime) - Date.parse(b.startDateTime));
  const first = byStart[0];
  const latestEnd = group.reduce(
    (max, e) => (Date.parse(e.endDateTime) > Date.parse(max) ? e.endDateTime : max),
    first.endDateTime
  );
  const hasHalf = group.some(e => lower(e.title).includes("half day"));
  const hasFull = group.some(e => lower(e.title).includes("full day"));
  const title =
    hasHalf && hasFull
      ? "Next Star x Nike Summer Camp (Half + Full Day)"
      : first.title;
  return { ...first, title, endDateTime: latestEnd };
};

export const facilityLabel = (location?: string): string => {
  if (!location) return "—";
  return location.split(",")[0].trim();
};

// Facility hire comes from the shared rate table, which already knows that
// Nike camps and the pro/college half of a camp day cost us nothing. A cost
// saved against the event on the Attendance Manager overrides the calculation.
export const facilityCostFor = (event: CalendarEvent, stored?: Record<string, number>): number => {
  const override = stored?.[event.id];
  if (typeof override === "number") return override;
  return computeFacilityCost(event.location, event.startDateTime, event.endDateTime, event.title);
};

const durationHours = (event: CalendarEvent): number => {
  const h = (Date.parse(event.endDateTime) - Date.parse(event.startDateTime)) / 3_600_000;
  return Number.isFinite(h) && h > 0 ? h : 0;
};

// ── Per-coach pay for one session ─────────────────────────────────────────────

export interface CoachRate {
  amount: number | null; // null when pay is settled outside this calculation
  basis: string;
}

export const rateForCoach = (
  coachName: string,
  event: CalendarEvent,
): CoachRate => {
  const key = normalizeName(coachName);

  if (HEAD_COACHES.has(key)) return { amount: null, basis: "Head coach" };

  const expense = SESSION_EXPENSES[key];
  if (expense) return { amount: expense.amount, basis: "Session expense" };

  const hours = durationHours(event);
  const hoursLabel = hours ? `${hours % 1 ? hours.toFixed(1) : hours}h` : "duration unknown";

  const camp = paidAsCamp(event);
  const flat = GROUP_FLAT[key];
  if (!camp && flat !== undefined) return { amount: flat, basis: `$${flat} per session` };

  const rate = camp ? CAMP_HOURLY : GROUP_HOURLY_25.has(key) ? 25 : GROUP_HOURLY;
  return {
    amount: hours ? hours * rate : rate,
    basis: `${hoursLabel} × $${rate}${camp ? " (camp rate)" : ""}`,
  };
};

// ── Rows ──────────────────────────────────────────────────────────────────────

export interface SupportPay {
  name: string;
  amount: number;
  // Only differs from amount for a revenue share: what they're due once every
  // bill on the session is paid.
  expectedAmount?: number;
  basis: string;
  // Nike camp coaches: paid separately, so neither a cost to the session nor
  // owed through this page. Listed so the day still shows who worked it.
  paidSeparately?: boolean;
}

export interface SessionCost {
  label: string;
  amount: number;
}

// One row of the Session view: what the session took in, what it cost to run,
// and what was left over.
export interface SessionRow {
  id: string;
  // The calendar event this row links back to. Usually the same as `id`; on a
  // combined camp day `id` is a synthetic key, so this holds the first real
  // event of the day so the row can still open in the Attendance Manager.
  eventId: string;
  title: string;
  startDateTime: string;
  dateOnly?: boolean;
  headCoaches: string[];
  supportCoaches: SupportPay[];
  supportCost: number;
  facility: string;
  facilityCost: number;
  otherCosts: SessionCost[];
  otherCost: number;
  // Two tracks run side by side: what a session has actually collected, and
  // what it is due to collect once every bill on it is paid. Coach hours are
  // the same either way, so only the revenue-derived figures differ.
  revenue: number;
  profit: number;
  adminFee: number;      // 5% of revenue, taken before session expenses (Gyau's sessions only)
  gyauShare: number;
  expectedRevenue: number;
  expectedProfit: number;
  expectedAdminFee: number;
  expectedGyauShare: number;
  gyauAttended: boolean;
  gyauEligible: boolean;
  players: number;      // players checked in (across a combined camp day's events)
}

// One row of the Coach view: what a single coach earned on a single session.
export interface PayoutRow {
  id: string;
  eventId: string;
  coach: string;
  sessionTitle: string;
  startDateTime: string;
  dateOnly?: boolean;
  facility: string;
  facilityCost: number;
  // Only populated on Gyau's rows, where the support cost is what his share is
  // calculated after. Assistant coaches carry no support cost of their own.
  supportCoaches: string[] | null;
  supportCost: number | null;
  revenue: number;
  expectedRevenue: number;
  payment: number | null;
  expectedPayment: number | null;
  basis: string;
  attended: boolean;
}

export interface PayoutTable {
  rows: PayoutRow[];
  sessions: SessionRow[];
  builtAt: string;
  // adminFee is only set on Gyau, whose share is what it is taken from.
  totalsByCoach: {
    coach: string; total: number | null; expectedTotal: number | null;
    sessions: number; adminFee?: number; expectedAdminFee?: number;
  }[];
  grandTotal: number;
  expectedGrandTotal: number;
  adminFeeTotal: number;
  expectedAdminFeeTotal: number;
}

export function computePayoutTable(data: CoachAttendanceData): PayoutTable {
  // Sessions someone marked as cancelled or unattended never reach the table.
  const excluded = new Set(data.excludedEventIds ?? []);
  const inWindow = data.events.filter(
    e => isWithinPayoutWindow(e) && isPayableCalendar(e) && (!isMullinsOwnSession(e) || !!REVENUE_SHARE[e.id]) && !excluded.has(e.id)
  );

  // Everyone credited to a calendar event, from tracked attendance or the
  // calendar description. From RECORDS_WIN_FROM on, a session with coach
  // records (kept in line with the session notes) is paid on those records
  // alone: the description is a standing roster ("Phillip Gyau Paul Torres" on
  // every Friday) rather than who came.
  const startOf = new Map(data.events.map(e => [e.id, Date.parse(e.startDateTime)]));
  const attendeesByEvent = new Map<string, string[]>();
  for (const [eventId, slot] of Object.entries(data.coachesByEvent)) {
    const names: string[] = [];
    for (const t of slot.tracked) if (!names.some(n => normalizeName(n) === normalizeName(t.name))) names.push(t.name);
    const recordsWin = slot.tracked.length > 0 && (startOf.get(eventId) ?? 0) >= RECORDS_WIN_FROM_MS;
    if (!recordsWin) for (const c of slot.calendar) if (!names.some(n => normalizeName(n) === normalizeName(c))) names.push(c);
    attendeesByEvent.set(eventId, names);
  }

  // Group the overlapping halves of a camp day together; everything else is a
  // session on its own.
  const groups = new Map<string, CalendarEvent[]>();
  for (const event of inWindow) {
    const key = nikeCampDayKey(event) ?? event.id;
    groups.set(key, [...(groups.get(key) ?? []), event]);
  }

  const events: CalendarEvent[] = [];
  const memberIds = new Map<string, string[]>();
  const memberEvents = new Map<string, CalendarEvent[]>();
  for (const [key, group] of groups) {
    const merged = group.length === 1 ? group[0] : mergeSessionEvents(group);
    events.push({ ...merged, id: key });
    memberIds.set(key, group.map(e => e.id));
    memberEvents.set(key, group);
  }
  events.sort((a, b) => Date.parse(a.startDateTime) - Date.parse(b.startDateTime));

  const sumOver = (key: string, table: Record<string, number>) =>
    (memberIds.get(key) ?? [key]).reduce((sum, id) => sum + (table[id] || 0), 0);
  const revenueFor = (key: string) => sumOver(key, data.revenueByEvent);
  const expectedRevenueFor = (key: string) => sumOver(key, data.expectedRevenueByEvent ?? {});

  // Within a combined camp day a coach may only have worked the half day, so
  // pay them for the longest event they are actually credited on rather than
  // the full span of the day.
  const payableEventFor = (key: string, coach: string, merged: CalendarEvent): CalendarEvent => {
    const credited = (memberEvents.get(key) ?? []).filter(e =>
      (attendeesByEvent.get(e.id) ?? []).some(n => normalizeName(n) === normalizeName(coach))
    );
    if (credited.length === 0) return merged;
    return credited.reduce((longest, e) =>
      Date.parse(e.endDateTime) - Date.parse(e.startDateTime) >
      Date.parse(longest.endDateTime) - Date.parse(longest.startDateTime)
        ? e
        : longest
    );
  };

  const attendeesFor = (key: string) => {
    const names: string[] = [];
    for (const id of memberIds.get(key) ?? [key]) {
      for (const n of attendeesByEvent.get(id) ?? []) {
        if (!names.some(x => normalizeName(x) === normalizeName(n))) names.push(n);
      }
    }
    return names;
  };

  const gyauDisplayName = data.coaches.find(c => c.key === GYAU)?.name ?? "Phillip Gyau";

  // ── Session view ──
  const sessions: SessionRow[] = [];

  for (const event of events) {
    const attendees = attendeesFor(event.id);
    const revenue = revenueFor(event.id);
    const expectedRevenue = expectedRevenueFor(event.id);
    // A session nobody is credited on and that is owed nothing has nothing to
    // report either way.
    if (attendees.length === 0 && expectedRevenue <= 0) continue;

    const headCoaches = attendees.filter(n => HEAD_COACHES.has(normalizeName(n)));

    const otherCosts: SessionCost[] = [];
    const supportCoaches: SupportPay[] = [];
    // Every coach at a Nike camp was paid separately, outside this page.
    const nikeCamp = isNikeCamp(event.title);
    for (const name of attendees) {
      const key = normalizeName(name);
      if (HEAD_COACHES.has(key)) continue;
      if (NOT_PAID_HERE.has(key)) continue;
      if (nikeCamp) {
        supportCoaches.push({ name, amount: 0, basis: "Nike camp · paid separately", paidSeparately: true });
        continue;
      }
      const expense = SESSION_EXPENSES[key];
      if (expense) { otherCosts.push({ label: expense.label, amount: expense.amount }); continue; }
      const share = REVENUE_SHARE[event.id]?.[key];
      if (share !== undefined) {
        supportCoaches.push({ name, amount: revenue * share, expectedAmount: expectedRevenue * share,
          basis: `${Math.round(share * 100)}% of session revenue (session note)` });
        continue;
      }
      const noted = NOTE_PAY[event.id]?.[key];
      if (noted) { supportCoaches.push({ name, amount: noted.amount, basis: `${noted.basis} (session note)` }); continue; }
      const rate = rateForCoach(name, payableEventFor(event.id, name, event));
      const basis = isHourlySettled(event.startDateTime) ? `${rate.basis} · already paid` : rate.basis;
      supportCoaches.push({ name, amount: rate.amount ?? 0, basis });
    }

    const supportCost = supportCoaches.reduce((s, c) => s + c.amount, 0);
    const expectedSupportCost = supportCoaches.reduce((s, c) => s + (c.expectedAmount ?? c.amount), 0);
    const otherCost = otherCosts.reduce((s, c) => s + c.amount, 0);
    const facilityCost = facilityCostFor(event, data.facilityCosts);

    const attended = attendees.some(n => normalizeName(n) === GYAU);
    const eligible = !GYAU_NO_SHARE_EVENTS.has(event.id)
      && (attended ? gyauEligibleWhenAttended(event) : gyauEligible(event));
    const shareRate = attended ? GYAU_ATTENDED_SHARE : GYAU_ABSENT_SHARE;
    // Only sessions he has a row for count: one he missed that billed nothing
    // is no business of his.
    const counts = eligible && (attended || expectedRevenue > 0);

    // The admin fee is taken off the raw income, before session expenses.
    const adminFee = counts ? revenue * ADMIN_FEE_RATE : 0;
    const expectedAdminFee = counts ? expectedRevenue * ADMIN_FEE_RATE : 0;
    const profit = revenue - adminFee - facilityCost - supportCost - otherCost;
    const expectedProfit = expectedRevenue - expectedAdminFee - facilityCost - expectedSupportCost - otherCost;
    const gyauShare = counts ? profit * shareRate : 0;
    const expectedGyauShare = counts ? expectedProfit * shareRate : 0;

    sessions.push({
      id: event.id,
      eventId: (memberIds.get(event.id) ?? [event.id])[0],
      title: event.title,
      startDateTime: event.startDateTime,
      dateOnly: event.dateOnly,
      headCoaches,
      supportCoaches,
      supportCost,
      facility: facilityLabel(event.location),
      facilityCost,
      otherCosts,
      otherCost,
      revenue,
      profit,
      adminFee,
      gyauShare,
      expectedRevenue,
      expectedProfit,
      expectedAdminFee,
      expectedGyauShare,
      gyauAttended: attended,
      gyauEligible: eligible,
      players: new Set((memberIds.get(event.id) ?? [event.id]).flatMap(id => data.playersByEvent?.[id] ?? [])).size,
    });
  }

  // ── Coach view ──
  const rows: PayoutRow[] = [];

  for (const session of sessions) {
    const supportNames = session.supportCoaches.map(c => c.name);

    // Settled hourly pay has no row of its own; it only reduces Gyau's share.
    for (const support of isHourlySettled(session.startDateTime) ? [] : session.supportCoaches.filter(s => !s.paidSeparately)) {
      rows.push({
        id: `${session.id}::${normalizeName(support.name)}`,
        eventId: session.eventId,
        coach: support.name,
        sessionTitle: session.title,
        startDateTime: session.startDateTime,
        dateOnly: session.dateOnly,
        facility: session.facility,
        facilityCost: session.facilityCost,
        supportCoaches: null,
        supportCost: null,
        revenue: session.revenue,
        expectedRevenue: session.expectedRevenue,
        payment: support.amount,
        expectedPayment: support.expectedAmount ?? support.amount,
        basis: support.basis,
        attended: true,
      });
    }

    // Gyau earns from every eligible session, whether or not he was there.
    if (!session.gyauEligible) continue;
    if (!session.gyauAttended && session.expectedRevenue <= 0) continue;
    rows.push({
      id: `${session.id}::${GYAU}`,
      eventId: session.eventId,
      coach: gyauDisplayName,
      sessionTitle: session.title,
      startDateTime: session.startDateTime,
      dateOnly: session.dateOnly,
      facility: session.facility,
      facilityCost: session.facilityCost,
      supportCoaches: supportNames,
      supportCost: session.supportCost,
      revenue: session.revenue,
      expectedRevenue: session.expectedRevenue,
      payment: session.gyauShare,
      expectedPayment: session.expectedGyauShare,
      basis: `${session.gyauAttended ? '50%' : '30%'} ${session.gyauAttended ? '(attended)' : '(did not attend)'} of `
        + `${fmtUsd(session.profit)} profit, after 5% admin of ${fmtUsd(session.adminFee)} off revenue `
        + `(expected: ${fmtUsd(session.expectedProfit)} profit after ${fmtUsd(session.expectedAdminFee)} admin)`,
      attended: session.gyauAttended,
    });
  }

  rows.sort((a, b) => Date.parse(b.startDateTime) - Date.parse(a.startDateTime));
  sessions.sort((a, b) => Date.parse(b.startDateTime) - Date.parse(a.startDateTime));

  return { rows, sessions, builtAt: data.builtAt, ...summarizePayouts(rows, sessions) };
}

// The per-coach cards and the headline figures, over whatever slice of rows it
// is handed. Kept separate from the calculation itself so narrowing the table
// to one month can re-total it without recomputing every session.
export function summarizePayouts(
  rows: PayoutRow[],
  sessions: SessionRow[],
): Pick<PayoutTable, "totalsByCoach" | "grandTotal" | "expectedGrandTotal" | "adminFeeTotal" | "expectedAdminFeeTotal"> {
  type Entry = PayoutTable["totalsByCoach"][number];
  const byCoach = new Map<string, Entry>();
  for (const row of rows) {
    const key = normalizeName(row.coach);
    const entry = byCoach.get(key)
      ?? { coach: row.coach, total: 0 as number | null, expectedTotal: 0 as number | null, sessions: 0 };
    entry.sessions += 1;
    if (row.payment === null) entry.total = null;
    else if (entry.total !== null) entry.total += row.payment;
    if (row.expectedPayment === null) entry.expectedTotal = null;
    else if (entry.expectedTotal !== null) entry.expectedTotal += row.expectedPayment;
    byCoach.set(key, entry);
  }
  const adminFeeTotal = sessions.reduce((s, x) => s + x.adminFee, 0);
  const expectedAdminFeeTotal = sessions.reduce((s, x) => s + x.expectedAdminFee, 0);
  for (const entry of byCoach.values()) {
    if (normalizeName(entry.coach) !== GYAU) continue;
    entry.adminFee = adminFeeTotal;
    entry.expectedAdminFee = expectedAdminFeeTotal;
  }
  // Ranked on what a coach is due in total, so a card does not jump around as
  // bills are settled.
  const totalsByCoach = Array.from(byCoach.values()).sort(
    (a, b) => (b.expectedTotal ?? -1) - (a.expectedTotal ?? -1) || a.coach.localeCompare(b.coach)
  );
  return {
    totalsByCoach,
    grandTotal: rows.reduce((s, r) => s + (r.payment ?? 0), 0),
    expectedGrandTotal: rows.reduce((s, r) => s + (r.expectedPayment ?? 0), 0),
    adminFeeTotal,
    expectedAdminFeeTotal,
  };
}
