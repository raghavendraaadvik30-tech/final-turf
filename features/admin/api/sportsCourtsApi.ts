import { getTurfs, type Turf } from "@/features/admin/api/turfApi";

export { getTurfs };
export type { Turf };

type Id = string | number;

export type Sport = { sport_id: Id; sport_name: string; created_at?: string };
export type CourtType = "court1" | "court2" | "combined";
export type Court = {
  court_id: Id;
  sport_id: Id;
  sport_name?: string;
  court_type: CourtType;
  amount: number | string; // Postgres NUMERIC
  is_available: boolean;
};
export type TurfSport = { turf_sport_id?: Id; sport_id: Id; is_available: boolean };
export type CourtPayload = {
  sport_id: Id;
  court_type: CourtType;
  amount: number;
  is_available: boolean;
};

export const COURT_TYPES: { value: CourtType; label: string }[] = [
  { value: "court1", label: "Court 1" },
  { value: "court2", label: "Court 2" },
  { value: "combined", label: "Combined Court" },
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
export async function getCourts(sportId?: Id) {
  const url = sportId ? `/api/courts?sport_id=${sportId}&limit=100` : `/api/courts?limit=100`;
  return toList<Court>(await request<any>(url), "courts");
}
export const createCourt = (payload: CourtPayload) =>
  request("/api/courts", {
    method: "POST",
    body: JSON.stringify({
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

/* ---------- Active Turf Sports ---------- */
export async function getTurfSports() {
  return toList<TurfSport>(await request<any>("/api/turf-sports?limit=100"), "turfSports");
}
export const createTurfSport = (sport_id: Id) =>
  request("/api/turf-sports", {
    method: "POST",
    body: JSON.stringify({ sport_id: Number(sport_id), is_available: true }),
  });
