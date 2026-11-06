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

export async function fetchClosures(turfId?: string): Promise<Closure[]> {
  try {
    const url = turfId ? `/api/closures?turf_id=${turfId}&limit=100` : `/api/closures?limit=100`;
    const res = await fetch(url, { cache: "no-store" });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) return [];
    return json?.data?.closures ?? json?.data ?? [];
  } catch (err) {
    console.error("Failed to fetch closures:", err);
    return [];
  }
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
  try {
    const url = turfId
      ? `/api/blocked-slots?turf_id=${turfId}&limit=100`
      : `/api/blocked-slots?limit=100`;
    const res = await fetch(url, { cache: "no-store" });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) return [];
    return json?.data?.blocked_slots ?? json?.data ?? [];
  } catch (err) {
    console.error("Failed to fetch blocked slots:", err);
    return [];
  }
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

