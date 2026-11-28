export type Closure = {
  closure_id: number;
  turf_id: string;
  closure_date: string; // YYYY-MM-DD
  closure_type: "Maintenance" | "Holiday";
  title: string;
  description: string | null;
  created_by?: number | null;
  created_at?: string;
  updated_at?: string;
};

export type BlockedSlot = {
  blocked_slot_id: number;
  turf_id: string;
  blocked_date: string; // YYYY-MM-DD
  start_time: string; // HH:mm
  end_time: string; // HH:mm
  reason: string | null;
  is_blocked: boolean;
  created_by?: number | null;
  created_at?: string;
  updated_at?: string;
};

export type UnifiedBlockedItem = {
  id: string; // "closure-1" or "slot-2"
  dbId: number;
  type: "closure" | "slot";
  date: string; // YYYY-MM-DD
  time: string; // "Complete Day" or "06:00 PM - 10:00 PM"
  reason: string;
  closureType?: "Maintenance" | "Holiday";
};

// The list APIs cap limit at 100, so read every page to avoid silently
// dropping future closures / blocked slots once history grows past 100 rows.
async function fetchAllPages<T>(baseUrl: string, key: string, errorMsg: string): Promise<T[]> {
  const out: T[] = [];
  let page = 1;
  let totalPages = 1;
  do {
    const sep = baseUrl.includes("?") ? "&" : "?";
    const res = await fetch(`${baseUrl}${sep}limit=100&page=${page}`, { cache: "no-store" });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(json?.message || errorMsg);
    }
    const items = json?.data?.[key];
    if (Array.isArray(items)) out.push(...items);
    totalPages = Number(json?.data?.pagination?.total_pages ?? 1) || 1;
    page += 1;
  } while (page <= totalPages && page <= 50);
  return out;
}

export async function fetchClosures(turfId?: string): Promise<Closure[]> {
  const url = turfId
    ? `/api/closures?turf_id=${encodeURIComponent(turfId)}`
    : `/api/closures`;
  return fetchAllPages<Closure>(url, "closures", "Failed to fetch closures");
}

export async function createClosure(payload: {
  turf_id: string;
  closure_date: string;
  closure_type: "Maintenance" | "Holiday";
  title: string;
  description?: string | null;
}): Promise<Closure> {
  const res = await fetch("/api/closures", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.message || "Failed to create closure");
  return json?.data ?? json;
}

export async function deleteClosure(id: number): Promise<void> {
  const res = await fetch(`/api/closures/${id}`, { method: "DELETE" });
  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    throw new Error(json?.message || "Failed to delete closure");
  }
}

export async function fetchBlockedSlots(turfId?: string): Promise<BlockedSlot[]> {
  const url = turfId
    ? `/api/blocked-slots?turf_id=${encodeURIComponent(turfId)}`
    : `/api/blocked-slots`;
  return fetchAllPages<BlockedSlot>(url, "blocked_slots", "Failed to fetch blocked slots");
}

export async function createBlockedSlot(payload: {
  turf_id: string;
  blocked_date: string;
  start_time: string;
  end_time: string;
  reason?: string;
  is_blocked?: boolean;
}): Promise<BlockedSlot> {
  const res = await fetch("/api/blocked-slots", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.message || "Failed to block time slot");
  return json?.data ?? json;
}

export async function deleteBlockedSlot(id: number): Promise<void> {
  const res = await fetch(`/api/blocked-slots/${id}`, { method: "DELETE" });
  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    throw new Error(json?.message || "Failed to delete blocked slot");
  }
}

