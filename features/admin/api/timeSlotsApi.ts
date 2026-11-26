import {
  getSports,
  getCourts,
  createCourt,
  updateCourt,
  type Sport,
  type Court,
} from "@/features/admin/api/sportsCourtsApi";

export { getSports, getCourts, createCourt, updateCourt };
export type { Sport, Court };

export type PriceRule = {
  rule_id: number;
  court_id: number;
  court_type?: string;
  sport_name?: string;
  day_of_week: number | null;
  day_name?: string;
  start_time: string;
  price: number;
  created_at?: string;
  updated_at?: string;
};

export type PriceOverride = {
  override_id: number;
  court_id: number;
  court_type?: string;
  sport_name?: string;
  slot_date: string;
  start_time: string;
  price: number;
  created_by?: number | null;
  updated_at?: string;
};

export type TimeSlot = {
  slot_id: number;
  court_id: number;
  court_type?: string;
  sport_id?: number;
  sport_name?: string;
  slot_date: string;
  start_time: string;
  end_time: string;
  amount: number;
  is_available: boolean;
  blocked_reason?: string | null;
  is_booked?: boolean;
  is_conflict_unavailable?: boolean;
  created_at?: string;
  updated_at?: string;
};

/* ---------------- Price Rules (Recurring Weekly) ---------------- */

export async function getPriceRules(courtId?: number): Promise<PriceRule[]> {
  const url = courtId
    ? `/api/price-rules?court_id=${courtId}&limit=100`
    : `/api/price-rules?limit=100`;
  const res = await fetch(url, { cache: "no-store" });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json?.message || "Failed to fetch price rules");
  }
  return json?.data?.price_rules ?? json?.data ?? [];
}

export async function savePriceRulesBulk(payload: {
  court_id: number;
  day_of_week: number | null;
  start_times: string[];
  price: number;
}): Promise<{ updated: number }> {
  const res = await fetch("/api/price-rules/bulk", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json?.message || "Failed to update price rules");
  }
  return json?.data ?? json;
}

export async function savePriceRule(payload: {
  court_id: number;
  day_of_week: number | null;
  start_time: string;
  price: number;
}): Promise<PriceRule> {
  const existingRules = await getPriceRules(payload.court_id);
  const match = existingRules.find(
    (r) =>
      Number(r.court_id) === Number(payload.court_id) &&
      r.day_of_week === payload.day_of_week &&
      r.start_time.slice(0, 5) === payload.start_time.slice(0, 5)
  );

  if (match) {
    const res = await fetch(`/api/price-rules/${match.rule_id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        day_of_week: payload.day_of_week,
        start_time: payload.start_time,
        price: payload.price,
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json?.message || "Failed to update price rule");
    return json?.data ?? json;
  } else {
    const res = await fetch("/api/price-rules", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json?.message || "Failed to create price rule");
    return json?.data ?? json;
  }
}

export async function deletePriceRule(ruleId: number): Promise<void> {
  const res = await fetch(`/api/price-rules/${ruleId}`, { method: "DELETE" });
  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    throw new Error(json?.message || "Failed to delete price rule");
  }
}

/* ---------------- Price Overrides (Date Specific) ---------------- */

export async function getPriceOverrides(
  courtId?: number,
  fromDate?: string,
  toDate?: string,
): Promise<PriceOverride[]> {
  const params = new URLSearchParams();
  if (courtId) params.set("court_id", String(courtId));
  if (fromDate) params.set("from_date", fromDate);
  if (toDate) params.set("to_date", toDate);
  params.set("limit", "100");

  const res = await fetch(`/api/price-overrides?${params.toString()}`, {
    cache: "no-store",
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json?.message || "Failed to fetch price overrides");
  }
  return json?.data?.price_overrides ?? json?.data ?? [];
}

export async function savePriceOverride(payload: {
  court_id: number;
  slot_date: string;
  start_time: string;
  price: number;
}): Promise<PriceOverride> {
  const existingOverrides = await getPriceOverrides(
    payload.court_id,
    payload.slot_date,
    payload.slot_date,
  );
  const match = existingOverrides.find(
    (o) =>
      Number(o.court_id) === Number(payload.court_id) &&
      o.slot_date === payload.slot_date &&
      o.start_time.slice(0, 5) === payload.start_time.slice(0, 5),
  );

  if (match) {
    const res = await fetch(`/api/price-overrides/${match.override_id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        slot_date: payload.slot_date,
        start_time: payload.start_time,
        price: payload.price,
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json?.message || "Failed to update price override");
    return json?.data ?? json;
  } else {
    const res = await fetch("/api/price-overrides", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json?.message || "Failed to create price override");
    return json?.data ?? json;
  }
}

export async function deletePriceOverride(overrideId: number): Promise<void> {
  const res = await fetch(`/api/price-overrides/${overrideId}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    throw new Error(json?.message || "Failed to delete price override");
  }
}

/* ---------------- Time Slots (Actual Bookable Slots) ---------------- */

export async function getTimeSlots(
  courtId?: number,
  fromDate?: string,
  toDate?: string,
): Promise<TimeSlot[]> {
  const params = new URLSearchParams();
  if (courtId) params.set("court_id", String(courtId));
  if (fromDate) params.set("from_date", fromDate);
  if (toDate) params.set("to_date", toDate);
  params.set("limit", "200");

  const res = await fetch(`/api/time-slots?${params.toString()}`, {
    cache: "no-store",
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json?.message || "Failed to fetch time slots");
  }
  return json?.data?.time_slots ?? json?.data ?? [];
}

export async function updateTimeSlot(
  slotId: number,
  payload: {
    amount?: number;
    is_available?: boolean;
    blocked_reason?: string | null;
  },
): Promise<TimeSlot> {
  const res = await fetch(`/api/time-slots/${slotId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.message || "Failed to update time slot");
  return json?.data ?? json;
}

export async function generateTimeSlots(
  courtId: number,
  fromDate: string,
  toDate: string,
): Promise<{ generated: number; court_id: number }> {
  const res = await fetch("/api/time-slots/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      court_id: courtId,
      from_date: fromDate,
      to_date: toDate,
      start_hour: 6,
      end_hour: 22,
    }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.message || "Failed to generate time slots");
  return json?.data ?? json;
}

/* ---------------- Safe Court Resolver ---------------- */
// Ensures a court row exists for (sport_id, court_type) in turf_courts table.
// STRICT RULE: DOES NOT TOUCH OR OVERWRITE turf_courts.amount!
export async function ensureCourtExists(
  sportId: number | string,
  courtType: string,
  courts: Court[],
): Promise<Court> {
  const match = courts.find(
    (c) =>
      String(c.sport_id) === String(sportId) &&
      c.court_type === courtType
  );
  if (match) return match;

  // If not found in memory, try to create with default base price 500
  try {
    const created = (await createCourt({
      sport_id: Number(sportId),
      court_type: courtType as any,
      amount: 500,
      is_available: true,
    })) as unknown as Court;
    if (created?.court_id) return created;
  } catch {
    // If conflict, re-fetch getCourts
    const fresh = await getCourts(sportId);
    const found = fresh.find(
      (c) =>
        String(c.sport_id) === String(sportId) &&
        c.court_type === courtType
    );
    if (found) return found;
  }
  throw new Error(`Court ${courtType} could not be resolved for sport ${sportId}`);
}
