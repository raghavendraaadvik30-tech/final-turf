"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Ban,
  Layers3,
  Pencil,
  Save,
  Check,
} from "lucide-react";
import {
  getSports,
  getCourts,
  getPriceRules,
  savePriceRulesBulk,
  deletePriceRule,
  getPriceOverrides,
  savePriceOverride,
  deletePriceOverride,
  getTimeSlots,
  updateTimeSlot,
  ensureCourtExists,
  type Sport,
  type Court,
  type PriceRule,
  type PriceOverride,
  type TimeSlot,
} from "@/features/admin/api/timeSlotsApi";
import {
  fetchClosures,
  fetchBlockedSlots,
  type Closure,
  type BlockedSlot,
} from "@/features/admin/api/blockDatesApi";
import { getTurfs } from "@/features/admin/api/turfApi";
import { COURT_TYPES, type CourtType } from "@/features/admin/api/sportsCourtsApi";
import "../admin.css";

type Slot = {
  id: string;
  date: string;
  time: string;
  price: number | null;
  available: boolean;
  isBooked?: boolean;
  isUnavailable?: boolean;
  isBlocked?: boolean;
};

const pad = (n: number) => String(n).padStart(2, "0");

const dateKey = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const addDays = (d: Date, n: number) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};

const TIMES = Array.from({ length: 16 }, (_, i) => {
  const fmt = (h: number) =>
    `${pad(h % 12 || 12)}:00 ${h >= 12 ? "PM" : "AM"}`;

  return `${fmt(6 + i)} - ${fmt(7 + i)}`;
});

const dayLabel = (d: Date) =>
  d.toLocaleDateString("en-IN", {
    weekday: "short",
    day: "2-digit",
    month: "short",
  });

const longDate = (s: string) =>
  new Date(`${s}T12:00:00`).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

function courtTypeToLabel(type: string): string {
  const match = COURT_TYPES.find((c) => c.value === type);
  return match ? match.label : type;
}

function timeLabelTo24h(timeStr: string): string {
  const startPart = timeStr.split("-")[0].trim();
  const parts = startPart.split(":");
  let hour = parseInt(parts[0], 10);
  const isPM = startPart.toUpperCase().includes("PM");
  const isAM = startPart.toUpperCase().includes("AM");

  if (isPM && hour !== 12) hour += 12;
  if (isAM && hour === 12) hour = 0;

  return `${pad(hour)}:00`;
}

export default function Admin_TimeSlotsPricing() {
  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const [start, setStart] = useState(today);

  // Backend state for Sports and Courts
  const [sports, setSports] = useState<Sport[]>([]);
  const [selectedSportId, setSelectedSportId] = useState<string>("");
  const [courts, setCourts] = useState<Court[]>([]);
  const [selectedCourtType, setSelectedCourtType] = useState<string>("court1");
  const [turfId, setTurfId] = useState<string>("");

  const [view, setView] = useState<"week" | "calendar">("week");
  const [selected, setSelected] = useState<Slot | null>(null);
  const [price, setPrice] = useState("");

  const [bulkTime, setBulkTime] = useState("ALL");
  const [bulkPrice, setBulkPrice] = useState("");

  const [notice, setNotice] = useState("");
  const [bulkNotice, setBulkNotice] = useState("");
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState(false);

  // In-memory slot overrides (key -> { price, available })
  const [slotOverrides, setSlotOverrides] = useState<
    Record<string, { price?: number; available?: boolean }>
  >({});

  // 1. Fetch Sports, Courts, and Turf from backend
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        setLoadError("");
        const [sportList, courtList, turfsList] = await Promise.all([
          getSports(),
          getCourts(),
          getTurfs(),
        ]);
        if (!active) return;
        setSports(sportList);
        if (sportList.length > 0) {
          setSelectedSportId(String(sportList[0].sport_id));
        }
        setCourts(courtList);
        if (turfsList && turfsList.length > 0) {
          setTurfId(turfsList[0].turf_id);
        }
      } catch (err) {
        if (active) {
          setLoadError(
            err instanceof Error ? err.message : "Failed to load sports and courts",
          );
        }
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Dynamic court options based on sport:
  // Football: Show only Combined Court. Hide Court 1 and Court 2.
  // Cricket: Show Court 1, Court 2, and Combined Court.
  const courtOptions = useMemo(() => {
    const activeSport = sports.find(
      (s) => String(s.sport_id) === String(selectedSportId)
    );
    const sportName = activeSport?.sport_name?.toLowerCase() || "";

    if (sportName === "football") {
      return [{ value: "combined", label: "Combined Court" }];
    }

    return [
      { value: "court1", label: "Court 1" },
      { value: "court2", label: "Court 2" },
      { value: "combined", label: "Combined Court" },
    ];
  }, [sports, selectedSportId]);

  // Ensure selectedCourtType is valid for the current courtOptions
  useEffect(() => {
    if (courtOptions.length > 0 && !courtOptions.some((co) => co.value === selectedCourtType)) {
      setSelectedCourtType(courtOptions[0].value);
    }
  }, [courtOptions, selectedCourtType]);

  // When sport or court selection changes, clear selection and temporary overrides
  useEffect(() => {
    setSlotOverrides({});
    setSelected(null);
    setNotice("");
    setBulkNotice("");
  }, [selectedSportId, selectedCourtType]);

  // Matching court from backend for selected sport & court type
  const activeCourt = useMemo(() => {
    return courts.find(
      (c) =>
        String(c.sport_id) === String(selectedSportId) &&
        c.court_type === selectedCourtType
    );
  }, [courts, selectedSportId, selectedCourtType]);

  const [priceRules, setPriceRules] = useState<PriceRule[]>([]);
  const [priceOverrides, setPriceOverrides] = useState<PriceOverride[]>([]);
  const [timeSlots, setTimeSlots] = useState<TimeSlot[]>([]);
  const [closures, setClosures] = useState<Closure[]>([]);
  const [blockedSlots, setBlockedSlots] = useState<BlockedSlot[]>([]);
  const [rulesLoading, setRulesLoading] = useState(false);

  const days = useMemo(
    () => Array.from({ length: 8 }, (_, i) => addDays(start, i)),
    [start]
  );

  // Load closures and blocked slots once per turfId (independent of week shift)
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [closuresData, blockedSlotsData] = await Promise.all([
          fetchClosures(turfId || undefined),
          fetchBlockedSlots(turfId || undefined),
        ]);
        if (active) {
          setClosures(closuresData);
          setBlockedSlots(blockedSlotsData);
        }
      } catch (err) {
        if (active) {
          setLoadError(err instanceof Error ? err.message : "Failed to load blocked dates");
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [turfId]);

  // Load price rules, date overrides, and time slots for active court & displayed week
  useEffect(() => {
    if (!activeCourt?.court_id) {
      setPriceRules([]);
      setPriceOverrides([]);
      setTimeSlots([]);
      return;
    }
    let active = true;
    (async () => {
      try {
        setRulesLoading(true);
        setLoadError("");
        const fromDate = dateKey(days[0]);
        const toDate = dateKey(days[7]);

        const [rules, overrides, slotsData] = await Promise.all([
          getPriceRules(Number(activeCourt.court_id)),
          getPriceOverrides(Number(activeCourt.court_id), fromDate, toDate),
          getTimeSlots(Number(activeCourt.court_id), fromDate, toDate),
        ]);

        if (active) {
          setPriceRules(rules);
          setPriceOverrides(overrides);
          setTimeSlots(slotsData);
        }
      } catch (err) {
        if (active) {
          setLoadError(err instanceof Error ? err.message : "Failed to load pricing data");
        }
      } finally {
        if (active) setRulesLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [activeCourt?.court_id, days]);

  // Base price from backend court configuration (turf_courts table default price ONLY)
  const basePrice = useMemo<number | null>(() => {
    if (
      activeCourt &&
      Number.isFinite(Number(activeCourt.amount)) &&
      Number(activeCourt.amount) > 0
    ) {
      return Number(activeCourt.amount);
    }
    return null;
  }, [activeCourt]);

  // Generate slots for the 8 displayed days following the strict 4-level pricing priority:
  // 1. In-memory temporary override
  // 2. Specific date override (slot_price_overrides)
  // 3. Weekly recurring day-specific rule (slot_price_rules)
  // 4. Weekly recurring everyday rule (slot_price_rules, day_of_week IS NULL)
  // 5. Existing time slot record (court_time_slots.amount)
  // 6. Base default court price (turf_courts.amount)
  const slots = useMemo<Slot[]>(() => {
    const list: Slot[] = [];

    days.forEach((dayDate) => {
      const dateStr = dateKey(dayDate);
      const dayOfWeek = dayDate.getDay(); // 0 = Sunday ... 6 = Saturday

      TIMES.forEach((time, timeIdx) => {
        const slotKey = `${dateStr}-${selectedSportId}-${selectedCourtType}-${timeIdx}`;
        const memOverride = slotOverrides[slotKey];
        const startTime24 = `${pad(6 + timeIdx)}:00`;

        // 1. Date-specific override
        const dateOverride = priceOverrides.find(
          (o) =>
            Number(o.court_id) === Number(activeCourt?.court_id) &&
            o.slot_date === dateStr &&
            o.start_time.slice(0, 5) === startTime24
        );

        // 2. Weekly day-specific rule
        const dayRule = priceRules.find(
          (r) =>
            Number(r.court_id) === Number(activeCourt?.court_id) &&
            r.day_of_week === dayOfWeek &&
            r.start_time.slice(0, 5) === startTime24
        );

        // 3. Weekly everyday rule
        const everyDayRule = priceRules.find(
          (r) =>
            Number(r.court_id) === Number(activeCourt?.court_id) &&
            r.day_of_week === null &&
            r.start_time.slice(0, 5) === startTime24
        );

        // 4. Existing court_time_slots record
        const timeSlotRecord = timeSlots.find(
          (ts) =>
            Number(ts.court_id) === Number(activeCourt?.court_id) &&
            ts.slot_date === dateStr &&
            ts.start_time.slice(0, 5) === startTime24
        );

        // Check if date or slot is blocked via Block Dates (turf_closures / turf_blocked_slots)
        const isDateClosed = closures.some((c) => c.closure_date === dateStr);
        const isSlotBlockedByTime = blockedSlots.some(
          (b) =>
            b.blocked_date === dateStr &&
            b.is_blocked &&
            startTime24 >= b.start_time.slice(0, 5) &&
            startTime24 < b.end_time.slice(0, 5)
        );

        const isExplicitlyBlocked =
          isDateClosed ||
          isSlotBlockedByTime ||
          (timeSlotRecord && !timeSlotRecord.is_available && !timeSlotRecord.is_booked);

        const isBooked = Boolean(timeSlotRecord?.is_booked);
        const isUnavailable = Boolean(timeSlotRecord?.is_conflict_unavailable);

        // Availability priority: in-memory -> block dates / booked / conflict -> court_time_slots -> default true
        const slotAvailable =
          memOverride?.available !== undefined
            ? memOverride.available
            : !isExplicitlyBlocked && !isBooked && !isUnavailable;

        // Pricing priority:
        // 1. In-memory temporary override
        // 2. Specific date override (slot_price_overrides)
        // 3. Weekly day-specific rule (slot_price_rules)
        // 4. Weekly everyday rule (slot_price_rules, day_of_week IS NULL)
        // If no override or rule is set by admin, it is strictly UNCONFIGURED (null / "--")!
        // NEVER show dummy court base prices or auto-generated fallback prices!
        const slotPrice: number | null =
          memOverride?.price !== undefined
            ? memOverride.price
            : dateOverride
            ? Number(dateOverride.price)
            : dayRule
            ? Number(dayRule.price)
            : everyDayRule
            ? Number(everyDayRule.price)
            : null;

        list.push({
          id: slotKey,
          date: dateStr,
          time,
          price: slotPrice,
          available: slotAvailable,
          isBooked,
          isUnavailable,
          isBlocked: Boolean(isExplicitlyBlocked),
        });
      });
    });

    return list;
  }, [
    days,
    selectedSportId,
    selectedCourtType,
    basePrice,
    slotOverrides,
    priceOverrides,
    priceRules,
    timeSlots,
    closures,
    blockedSlots,
    activeCourt?.court_id,
  ]);

  const findSlot = (date: string, time: string) =>
    slots.find((s) => s.date === date && s.time === time);

  // Helper to resolve court without touching turf_courts.amount
  async function resolveCourt(): Promise<Court> {
    const court = await ensureCourtExists(selectedSportId, selectedCourtType, courts);
    // If court wasn't in local state yet, add it
    if (!courts.some((c) => c.court_id === court.court_id)) {
      setCourts((prev) => [...prev, court]);
    }
    return court;
  }

  // 1. Individual Time Slot Update -> Saves strictly to slot_price_overrides
  // (DOES NOT touch turf_courts.amount!)
  async function saveSelected() {
    if (!selected) return;

    if (!price || price.trim() === "") {
      await clearSelectedPrice();
      return;
    }

    const amount = Number(price);
    if (!Number.isFinite(amount) || amount < 0) {
      setNotice("Enter a valid price.");
      return;
    }

    try {
      setBusy(true);
      setNotice("Saving...");

      const court = await resolveCourt();
      const startTime24 = timeLabelTo24h(selected.time);

      // Save date-specific override in slot_price_overrides!
      await savePriceOverride({
        court_id: Number(court.court_id),
        slot_date: selected.date,
        start_time: startTime24,
        price: amount,
      });

      // Refresh overrides and time-slots for displayed week
      const fromDate = dateKey(days[0]);
      const toDate = dateKey(days[7]);
      const [freshOverrides, freshSlots] = await Promise.all([
        getPriceOverrides(Number(court.court_id), fromDate, toDate),
        getTimeSlots(Number(court.court_id), fromDate, toDate),
      ]);
      setPriceOverrides(freshOverrides);
      setTimeSlots(freshSlots);

      setSlotOverrides((prev) => ({
        ...prev,
        [selected.id]: { ...prev[selected.id], price: amount },
      }));

      setSelected({ ...selected, price: amount });
      setNotice(
        `Saved date-specific price (₹${amount}) to slot_price_overrides for ${selected.date} (${selected.time})!`
      );
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Failed to save price override");
    } finally {
      setBusy(false);
    }
  }

  // Clear / Reset price for selected slot (removes override & rule)
  async function clearSelectedPrice() {
    if (!selected) return;
    try {
      setBusy(true);
      setNotice("Clearing price...");

      const court = await resolveCourt();
      const startTime24 = timeLabelTo24h(selected.time);

      // Delete date override if present
      const matchOverride = priceOverrides.find(
        (o) =>
          Number(o.court_id) === Number(court.court_id) &&
          o.slot_date === selected.date &&
          o.start_time.slice(0, 5) === startTime24
      );
      if (matchOverride) {
        // Removing the date-specific override resets this date to the weekly price.
        await deletePriceOverride(matchOverride.override_id);
      } else {
        // No override: the price comes from a recurring rule shared by other dates.
        // Prefer the weekday-specific rule (it wins over the every-day rule).
        const dayOfWeek = new Date(`${selected.date}T12:00:00`).getDay();
        const sameCourtHour = (r: (typeof priceRules)[number]) =>
          Number(r.court_id) === Number(court.court_id) &&
          r.start_time.slice(0, 5) === startTime24;
        const matchRule =
          priceRules.find((r) => sameCourtHour(r) && r.day_of_week === dayOfWeek) ??
          priceRules.find((r) => sameCourtHour(r) && r.day_of_week === null);
        if (matchRule) {
          const scope =
            matchRule.day_of_week === null ? "EVERY day" : "every week on this weekday";
          const confirmed = window.confirm(
            `This price comes from a recurring rule. Clearing it removes the ${startTime24} price for ${scope}, not just this date. Continue?`
          );
          if (!confirmed) {
            setNotice("");
            return;
          }
          await deletePriceRule(matchRule.rule_id);
        }
      }

      // Refresh data
      const fromDate = dateKey(days[0]);
      const toDate = dateKey(days[7]);
      const [freshRules, freshOverrides, freshSlots] = await Promise.all([
        getPriceRules(Number(court.court_id)),
        getPriceOverrides(Number(court.court_id), fromDate, toDate),
        getTimeSlots(Number(court.court_id), fromDate, toDate),
      ]);
      setPriceRules(freshRules);
      setPriceOverrides(freshOverrides);
      setTimeSlots(freshSlots);

      setSlotOverrides((prev) => {
        const next = { ...prev };
        if (next[selected.id]) {
          next[selected.id] = { ...next[selected.id], price: undefined };
        }
        return next;
      });

      setSelected({ ...selected, price: null });
      setPrice("");
      setNotice(`Price cleared for ${selected.date} (${selected.time})!`);
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Failed to clear price");
    } finally {
      setBusy(false);
    }
  }

  // 2. Block / Unblock Selected Slot -> Updates court_time_slots.is_available
  async function toggleBlock() {
    if (!selected) return;
    const nextAvailable = !selected.available;

    try {
      setBusy(true);
      const court = await resolveCourt();
      const startTime24 = timeLabelTo24h(selected.time);

      const matchingSlot = timeSlots.find(
        (ts) =>
          Number(ts.court_id) === Number(court.court_id) &&
          ts.slot_date === selected.date &&
          ts.start_time.slice(0, 5) === startTime24
      );

      if (matchingSlot) {
        await updateTimeSlot(matchingSlot.slot_id, {
          is_available: nextAvailable,
          blocked_reason: nextAvailable ? null : "Blocked by admin",
        });
      } else {
        const nextHour = parseInt(startTime24.split(":")[0], 10) + 1;
        const endTime24 = `${pad(nextHour)}:00`;
        const res = await fetch("/api/time-slots", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            court_id: Number(court.court_id),
            slot_date: selected.date,
            start_time: startTime24,
            end_time: endTime24,
            amount: selected.price !== null ? selected.price : Number(court.amount ?? 0),
            is_available: nextAvailable,
            blocked_reason: nextAvailable ? null : "Blocked by admin",
          }),
        });
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData?.message || "Failed to save block status");
        }
      }

      // Refresh slots from database
      const fromDate = dateKey(days[0]);
      const toDate = dateKey(days[7]);
      const freshSlots = await getTimeSlots(Number(court.court_id), fromDate, toDate);
      setTimeSlots(freshSlots);

      setSlotOverrides((prev) => ({
        ...prev,
        [selected.id]: { ...prev[selected.id], available: nextAvailable },
      }));

      setSelected({ ...selected, available: nextAvailable });
      setNotice(
        nextAvailable
          ? "Slot is available for booking now (is_available = true)."
          : "Slot has been blocked (is_available = false)."
      );
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Failed to toggle slot availability");
    } finally {
      setBusy(false);
    }
  }

  // 3. Bulk Update -> Saves weekly recurring rules to slot_price_rules
  // (DOES NOT touch turf_courts.amount!)
  async function applyBulk() {
    const amount = Number(bulkPrice);
    // Number("") is 0, so an empty box would silently save a ₹0 price for every hour
    if (bulkPrice.trim() === "" || !Number.isFinite(amount) || amount < 0) {
      setBulkNotice("Enter a valid bulk price.");
      return;
    }

    const isAllTimes = bulkTime === "ALL";
    const targetTimes = isAllTimes ? TIMES : [bulkTime];

    try {
      setBusy(true);
      setBulkNotice("Saving...");

      const court = await resolveCourt();

      // Batch upsert weekly recurring rules in a single API call
      await savePriceRulesBulk({
        court_id: Number(court.court_id),
        day_of_week: null,
        start_times: targetTimes.map(timeLabelTo24h),
        price: amount,
      });

      // Refresh weekly rules and slots
      const fromDate = dateKey(days[0]);
      const toDate = dateKey(days[7]);
      const [freshRules, freshSlots] = await Promise.all([
        getPriceRules(Number(court.court_id)),
        getTimeSlots(Number(court.court_id), fromDate, toDate),
      ]);
      setPriceRules(freshRules);
      setTimeSlots(freshSlots);

      const dates = new Set(days.map(dateKey));
      const nextOverrides = { ...slotOverrides };

      slots.forEach((s) => {
        if (dates.has(s.date) && (isAllTimes || s.time === bulkTime)) {
          nextOverrides[s.id] = { ...nextOverrides[s.id], price: amount };
        }
      });

      setSlotOverrides(nextOverrides);
      setBulkNotice(
        `Saved weekly recurring rules (₹${amount}) to slot_price_rules for ${courtTypeToLabel(
          selectedCourtType
        )} across ${isAllTimes ? "all hours" : bulkTime}!`
      );
    } catch (e) {
      setBulkNotice(e instanceof Error ? e.message : "Failed to apply bulk update");
    } finally {
      setBusy(false);
    }
  }

  function shiftWeek(delta: number) {
    const next = addDays(start, delta * 7);
    if (next < today) return;
    setStart(next);
    setSelected(null);
  }

  const selectedSportName =
    sports.find((s) => String(s.sport_id) === String(selectedSportId))?.sport_name ||
    "Selected Sport";

  return (
    <main className="tsp-page">
      <div className="tsp-title">
        <div>
          <h1>Time Slots &amp; Pricing</h1>
          <p>
            Manage operating hours, availability and pricing for your turf
            {rulesLoading ? (
              <span className="ml-2 inline-block rounded bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                Loading...
              </span>
            ) : priceRules.length > 0 ? (
              <span className="ml-2 inline-block rounded bg-lime-100 px-2 py-0.5 text-xs font-semibold text-lime-800">
                {priceRules.length} price rule{priceRules.length > 1 ? "s" : ""} connected
              </span>
            ) : null}
          </p>
          {loadError && (
            <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 border border-red-200">
              {loadError}
            </p>
          )}
        </div>
      </div>

      <div className="tsp-layout">
        <section className="tsp-calendar-panel">
          <div className="tsp-filters">
            <label>
              Sport
              <select
                value={selectedSportId}
                onChange={(e) => {
                  const newSportId = e.target.value;
                  setSelectedSportId(newSportId);
                  setSelected(null);
                  const activeSport = sports.find(
                    (s) => String(s.sport_id) === String(newSportId)
                  );
                  if (activeSport?.sport_name?.toLowerCase() === "football") {
                    setSelectedCourtType("combined");
                  }
                }}
              >
                {sports.length === 0 ? (
                  <option value="">No sports available</option>
                ) : (
                  sports.map((s) => (
                    <option key={String(s.sport_id)} value={String(s.sport_id)}>
                      {s.sport_name}
                    </option>
                  ))
                )}
              </select>
            </label>

            <label>
              Court Type
              <select
                value={selectedCourtType}
                onChange={(e) => {
                  setSelectedCourtType(e.target.value);
                  setSelected(null);
                }}
              >
                {courtOptions.map((ct) => (
                  <option key={ct.value} value={ct.value}>
                    {ct.label}
                  </option>
                ))}
              </select>
            </label>

            <div className="tsp-view-switch">
              <button
                className={view === "week" ? "active" : ""}
                onClick={() => setView("week")}
              >
                Week View
              </button>

              <button
                className={view === "calendar" ? "active" : ""}
                onClick={() => setView("calendar")}
              >
                Calendar View
              </button>
            </div>
          </div>

          <div className="tsp-date-nav">
            <button
              onClick={() => shiftWeek(-1)}
              disabled={dateKey(start) === dateKey(today)}
              aria-label="Previous week"
            >
              <ChevronLeft />
            </button>

            <CalendarDays />

            <strong>
              {dayLabel(days[0])} – {dayLabel(days[7])}, {days[0].getFullYear()}
            </strong>

            <button onClick={() => shiftWeek(1)} aria-label="Next week">
              <ChevronRight />
            </button>
          </div>

          {view === "week" ? (
            <div className="tsp-table-scroll">
              <table className="tsp-grid">
                <thead>
                  <tr>
                    <th>Time Slot</th>
                    {days.map((d, i) => {
                      const isClosed = closures.some((c) => c.closure_date === dateKey(d));
                      return (
                        <th key={dateKey(d)}>
                          {dayLabel(d)}
                          {i === 0 && dateKey(d) === dateKey(today) && <small>Today</small>}
                          {isClosed && (
                            <small style={{ display: "block", color: "#dc2626", fontWeight: 700 }}>
                              Closed
                            </small>
                          )}
                        </th>
                      );
                    })}
                  </tr>
                </thead>

                <tbody>
                  {TIMES.map((time) => (
                    <tr key={time}>
                      <th>{time}</th>

                      {days.map((d) => {
                        const slot = findSlot(dateKey(d), time);

                        return (
                          <td key={dateKey(d)}>
                            {slot && (() => {
                              const isBooked = Boolean(slot.isBooked);
                              const isUnavailable = Boolean(slot.isUnavailable);
                              const isBlocked =
                                Boolean(slot.isBlocked) ||
                                (!slot.available && !isBooked && !isUnavailable);

                              let slotClass = "";
                              let slotText = "";

                              if (isBooked) {
                                slotClass = "booked";
                                slotText = "Booked";
                              } else if (isUnavailable) {
                                slotClass = "unavailable";
                                slotText = "Unavailable";
                              } else if (isBlocked) {
                                slotClass = "blocked";
                                slotText = "Blocked";
                              } else if (slot.price === null) {
                                slotClass = "empty";
                                slotText = "--";
                              } else {
                                slotClass = "";
                                slotText = `₹${slot.price.toLocaleString("en-IN")}`;
                              }

                              return (
                                <button
                                  className={`tsp-slot ${slotClass} ${selected?.id === slot.id ? "selected" : ""}`}
                                  onClick={() => {
                                    setSelected(slot);
                                    setPrice(slot.price !== null ? String(slot.price) : "");
                                    setNotice("");
                                  }}
                                >
                                  {slotText}
                                  {selected?.id === slot.id && (
                                    <Pencil className="tsp-cell-pencil" size={13} />
                                  )}
                                </button>
                              );
                            })()}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="tsp-calendar-days">
              {days.map((d) => (
                <button
                  key={dateKey(d)}
                  onClick={() => {
                    const s = findSlot(dateKey(d), TIMES[0]);
                    if (s) {
                      setSelected(s);
                      setPrice(s.price !== null ? String(s.price) : "");
                    }
                  }}
                >
                  <strong>{d.getDate()}</strong>
                  <span>{dayLabel(d)}</span>
                  <small>
                    {slots.filter((s) => s.date === dateKey(d) && s.available).length}{" "}
                    available slots
                  </small>
                </button>
              ))}
            </div>
          )}

          <div className="tsp-legend">
            <span>
              <i className="standard" />
              Available (Price set)
            </span>
            <span>
              <i className="empty" />
              Not Set (Empty)
            </span>
            <span>
              <i className="blocked" />
              Blocked
            </span>
          </div>
        </section>

        <aside className="tsp-sidebar">
          <section className="tsp-side-card">
            <div className="tsp-card-heading">
              <Pencil />
              <div>
                <h2>Edit Selected Slot</h2>
                <p>Update price or availability for one date and time.</p>
              </div>
            </div>

            {selected ? (
              <>
                <div className="tsp-selected-info">
                  <p>
                    <CalendarDays />
                    <b>Date</b>
                    <span>{longDate(selected.date)}</span>
                  </p>

                  <p>
                    <span className="tsp-info-icon">●</span>
                    <b>Sport</b>
                    <span>{selectedSportName}</span>
                  </p>

                  <p>
                    <Layers3 />
                    <b>Court</b>
                    <span>{courtTypeToLabel(selectedCourtType)}</span>
                  </p>

                  <p>
                    <Clock3 />
                    <b>Time Slot</b>
                    <span>{selected.time}</span>
                  </p>
                </div>

                <label className="tsp-field">
                  Price (₹)
                  <input
                    type="number"
                    min="0"
                    placeholder="Enter price"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                  />
                </label>

                <div className="tsp-availability">
                  <strong>Availability</strong>
                  <span
                    className={
                      selected.isBooked
                        ? "blocked-label"
                        : selected.isUnavailable
                        ? "blocked-label"
                        : selected.available
                        ? "available-label"
                        : "blocked-label"
                    }
                  >
                    {selected.isBooked
                      ? "Booked"
                      : selected.isUnavailable
                      ? "Unavailable (Conflicting court booked)"
                      : selected.available
                      ? "Available for booking"
                      : "Blocked"}
                  </span>
                </div>

                <div className="tsp-actions">
                  <button className="primary" onClick={saveSelected} disabled={busy}>
                    <Save size={17} />
                    {busy ? "Saving..." : "Save Changes"}
                  </button>

                  <button className="danger" onClick={toggleBlock} disabled={busy}>
                    {selected.available ? <Ban size={17} /> : <Check size={17} />}
                    {selected.available ? "Block Slot" : "Unblock Slot"}
                  </button>

                  {selected.price !== null && (
                    <button
                      className="secondary full"
                      onClick={clearSelectedPrice}
                      disabled={busy}
                      style={{ gridColumn: "span 2", marginTop: 4 }}
                    >
                      Clear / Reset Price
                    </button>
                  )}
                </div>

                {notice && <p className="tsp-notice">{notice}</p>}
              </>
            ) : (
              <p className="tsp-empty-select">
                Click any slot in the week grid to edit its price or toggle availability.
              </p>
            )}
          </section>

          <section className="tsp-side-card">
            <div className="tsp-card-heading">
              <Layers3 />
              <div>
                <h2>Bulk Update</h2>
                <p>Change the price of a specific time slot across all 8 displayed dates.</p>
              </div>
            </div>

            <label className="tsp-field">
              Time Slot
              <select
                value={bulkTime}
                onChange={(e) => setBulkTime(e.target.value)}
              >
                <option value="ALL">All Time Slots (Full Day 6 AM - 10 PM)</option>
                {TIMES.map((time) => (
                  <option key={time} value={time}>
                    {time}
                  </option>
                ))}
              </select>
            </label>

            <label className="tsp-field">
              Price (₹)
              <input
                type="number"
                min="0"
                placeholder="Enter price"
                value={bulkPrice}
                onChange={(e) => setBulkPrice(e.target.value)}
              />
            </label>

            <button className="primary full" onClick={applyBulk} disabled={busy}>
              {busy ? "Saving..." : "Apply to 8 Dates"}
            </button>

            {bulkNotice && (
              <p className="tsp-notice" style={{ marginTop: 10 }}>
                {bulkNotice}
              </p>
            )}
          </section>
        </aside>
      </div>
    </main>
  );
}
