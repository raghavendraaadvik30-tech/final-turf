import { getTurfs, type Turf } from "@/features/admin/api/turfApi";

export { getTurfs };
export type { Turf };

type Id = string | number;

export type Sport = { sport_id: Id; sport_name: string; created_at?: string };
export type CourtType = "single" | "double" | "both";
export type Court = {
  court_id: Id;
  turf_id: string;
  sport_id: Id;
  court_type: CourtType;
  amount: number | string; // Postgres NUMERIC string aagi baruthe
  is_available: boolean;
};
export type TurfSport = { turf_id: string; sport_id: Id; is_available: boolean };
export type CourtPayload = {
  turf_id: string;
  sport_id: Id;
  court_type: CourtType;
  amount: number;
  is_available: boolean;
};

export const COURT_TYPES: { value: CourtType; label: string }[] = [
  { value: "single", label: "Single" },
  { value: "double", label: "Double" },
  { value: "both", label: "Full Court" },
];

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    cache: "no-store",
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.message || json?.error || "Something went wrong");
  return (json?.data ?? json) as T;
}

function toList<T>(data: any, key: string): T[] {
  if (Array.isArray(data)) return data;
  return data?.items ?? data?.[key] ?? data?.turf_sports ?? data?.sports ?? data?.courts ?? [];
}

/* ---------- Sports ---------- */
export async function getSports() {
  return toList<Sport>(await request<any>("/api/sports?limit=100"), "sports");
}
export const createSport = (name: string) =>
  request("/api/sports", { method: "POST", body: JSON.stringify({ sport_name: name.trim() }) });
export const updateSport = (id: Id, name: string) =>
  request(`/api/sports/${id}`, { method: "PUT", body: JSON.stringify({ sport_name: name.trim() }) });
export const deleteSport = (id: Id) => request(`/api/sports/${id}`, { method: "DELETE" });

/* ---------- Courts (price + availability) ---------- */
export async function getCourts(turfId: string) {
  const list = toList<Court>(await request<any>(`/api/courts?turf_id=${turfId}&limit=100`), "courts");
  return list.filter((c) => c.turf_id === undefined || String(c.turf_id) === turfId);
}
export const createCourt = (payload: CourtPayload) =>
  request("/api/courts", {
    method: "POST",
    body: JSON.stringify({
      turf_id: payload.turf_id,
      sport_id: Number(payload.sport_id),
      court_type: payload.court_type,
      amount: Number(payload.amount),
      is_available: payload.is_available,
    }),
  });
export const updateCourt = (id: Id, payload: CourtPayload) =>
  request(`/api/courts/${id}`, {
    method: "PUT",
    body: JSON.stringify({
      sport_id: Number(payload.sport_id),
      court_type: payload.court_type,
      amount: Number(payload.amount),
      is_available: payload.is_available,
    }),
  });
export const deleteCourt = (id: Id) => request(`/api/courts/${id}`, { method: "DELETE" });

/* ---------- Turf <-> Sport mapping ---------- */
export async function getTurfSports(turfId: string) {
  const list = toList<TurfSport>(await request<any>(`/api/turf-sports?turf_id=${turfId}&limit=100`), "turfSports");
  return list.filter((t) => t.turf_id === undefined || String(t.turf_id) === turfId);
}
export const createTurfSport = (turf_id: string, sport_id: Id) =>
  request("/api/turf-sports", {
    method: "POST",
    body: JSON.stringify({ turf_id, sport_id: Number(sport_id), is_available: true }),
  });

