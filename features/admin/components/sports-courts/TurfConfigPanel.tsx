"use client";

import { useCallback, useEffect, useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import {
  COURT_TYPES,
  createCourt,
  createTurfSport,
  deleteCourt,
  getCourts,
  getTurfSports,
  updateCourt,
  type Court,
  type CourtType,
  type Sport,
  type Turf,
  type TurfSport,
} from "@/features/admin/api/sportsCourtsApi";
import { sportIcon } from "./helpers";

type Props = { sports: Sport[]; turfs: Turf[] };

export default function TurfConfigPanel({ sports, turfs }: Props) {
  const [turfId, setTurfId] = useState("");
  const [courts, setCourts] = useState<Court[]>([]);
  const [turfSports, setTurfSports] = useState<TurfSport[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [busyKey, setBusyKey] = useState("");
  const [error, setError] = useState("");

  // modalu turf auto select
  useEffect(() => {
    if (!turfId && turfs.length > 0) setTurfId(turfs[0].turf_id);
  }, [turfs, turfId]);

  const load = useCallback(async () => {
    if (!turfId) return;
    try {
      setLoading(true);
      setError("");
      const [c, ts] = await Promise.all([getCourts(turfId), getTurfSports(turfId)]);
      setCourts(c);
      setTurfSports(ts);
      setDrafts({});
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load turf configuration");
    } finally {
      setLoading(false);
    }
  }, [turfId]);

  useEffect(() => {
    load();
  }, [load]);

  const keyOf = (sportId: string | number, type: CourtType) => `${sportId}-${type}`;

  const findCourt = (sportId: string | number, type: CourtType) =>
    courts.find((c) => String(c.sport_id) === String(sportId) && c.court_type === type);

  async function ensureTurfSport(sportId: string | number) {
    const exists = turfSports.some((t) => String(t.sport_id) === String(sportId));
    if (exists) return;
    try {
      await createTurfSport(turfId, sportId);
    } catch {
      /* already exists aadre ignore */
    }
  }

  async function savePrice(sport: Sport, type: CourtType) {
    const key = keyOf(sport.sport_id, type);
    const court = findCourt(sport.sport_id, type);
    const raw = drafts[key] ?? (court ? String(court.amount) : "");
    const amount = Number(raw);

    if (raw.trim() === "" || !Number.isFinite(amount) || amount < 0) {
      return alert("Enter a valid price");
    }

    try {
      setBusyKey(key);
      if (court) {
        await updateCourt(court.court_id, {
          turf_id: turfId,
          sport_id: sport.sport_id,
          court_type: type,
          amount,
          is_available: court.is_available,
        });
      } else {
        await ensureTurfSport(sport.sport_id);
        await createCourt({
          turf_id: turfId,
          sport_id: sport.sport_id,
          court_type: type,
          amount,
          is_available: true,
        });
      }
      await load();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed to save price");
    } finally {
      setBusyKey("");
    }
  }

  async function toggleAvailability(court: Court) {
    const key = keyOf(court.sport_id, court.court_type);
    try {
      setBusyKey(key);
      await updateCourt(court.court_id, {
        turf_id: turfId,
        sport_id: court.sport_id,
        court_type: court.court_type,
        amount: Number(court.amount),
        is_available: !court.is_available,
      });
      await load();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed to update availability");
    } finally {
      setBusyKey("");
    }
  }

  async function removeCourt(court: Court) {
    if (!window.confirm("Remove this price configuration?")) return;
    try {
      await deleteCourt(court.court_id);
      await load();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Cannot delete (bookings may exist for this court)");
    }
  }

  return (
    <div className="rounded-2xl border border-lime-200 bg-white p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Turf Configuration</h2>
          <p className="text-xs text-slate-500">
            Set price and availability for each sport and court type
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs font-bold">Select Turf</span>
          <select
            value={turfId}
            onChange={(e) => setTurfId(e.target.value)}
            className="min-w-[220px] rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-lime-500"
          >
            {turfs.length === 0 && <option value="">No turf added</option>}
            {turfs.map((t) => (
              <option key={t.turf_id} value={t.turf_id}>
                {t.turf_name ?? t.location ?? t.email}
                {t.location && t.turf_name ? ` – ${t.location}` : ""}
              </option>
            ))}
          </select>
        </div>
      </div>

      {turfs.length === 0 ? (
        <p className="py-10 text-center text-sm text-slate-500">
          Modalu <a href="/admin/turfs" className="font-semibold text-lime-700 underline">Turfs</a> page alli turf add maadi.
        </p>
      ) : sports.length === 0 ? (
        <p className="py-10 text-center text-sm text-slate-500">Modalu sports add maadi.</p>
      ) : (
        <>
          <div className="grid grid-cols-[1.2fr_1fr_1.2fr_1fr_100px] bg-lime-50 px-4 py-3 text-xs font-bold">
            <span>Sport</span>
            <span>Court Type</span>
            <span>Price per Hour (₹)</span>
            <span>Availability</span>
            <span className="text-right">Actions</span>
          </div>

          {loading && <p className="py-4 text-center text-sm text-slate-500">Loading...</p>}
          {error && <p className="py-2 text-sm text-red-600">{error}</p>}

          {sports.map((sport) =>
            COURT_TYPES.map((ct, idx) => {
              const key = keyOf(sport.sport_id, ct.value);
              const court = findCourt(sport.sport_id, ct.value);
              const value = drafts[key] ?? (court ? String(Number(court.amount)) : "");
              const busy = busyKey === key;

              return (
                <div
                  key={key}
                  className={`grid grid-cols-[1.2fr_1fr_1.2fr_1fr_100px] items-center px-4 py-2 text-sm ${
                    idx === 0 ? "border-t-2 border-lime-100" : "border-t border-gray-100"
                  }`}
                >
                  <span className="flex items-center gap-2 font-semibold">
                    {idx === 0 && (
                      <>
                        <span className="text-2xl">{sportIcon(sport.sport_name)}</span>
                        {sport.sport_name}
                      </>
                    )}
                  </span>

                  <span>
                    <span className="rounded-full border border-lime-300 bg-lime-50 px-3 py-1 text-xs font-semibold">
                      {ct.label}
                    </span>
                  </span>

                  <span>
                    <input
                      type="number"
                      min={0}
                      placeholder="Set price"
                      value={value}
                      onChange={(e) => setDrafts({ ...drafts, [key]: e.target.value })}
                      className="w-32 rounded-lg border border-gray-300 px-3 py-1.5 text-sm outline-none focus:border-lime-500"
                    />
                  </span>

                  <span className="flex items-center gap-2">
                    <button
                      disabled={!court || busy}
                      onClick={() => court && toggleAvailability(court)}
                      aria-label="Toggle availability"
                      className={`relative h-6 w-11 rounded-full transition disabled:opacity-40 ${
                        court?.is_available ? "bg-lime-500" : "bg-gray-300"
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
                          court?.is_available ? "left-[22px]" : "left-0.5"
                        }`}
                      />
                    </button>
                    <span className="text-xs">
                      {!court ? "Not set" : court.is_available ? "Available" : "Unavailable"}
                    </span>
                  </span>

                  <span className="flex justify-end gap-2">
                    <button
                      disabled={busy}
                      onClick={() => savePrice(sport, ct.value)}
                      title="Save price"
                      className="rounded-lg border p-2 hover:bg-lime-50 disabled:opacity-50"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      disabled={!court || busy}
                      onClick={() => court && removeCourt(court)}
                      title="Remove"
                      className="rounded-lg border border-red-200 bg-red-50 p-2 text-red-600 hover:bg-red-100 disabled:opacity-40"
                    >
                      <Trash2 size={14} />
                    </button>
                  </span>
                </div>
              );
            })
          )}
        </>
      )}
    </div>
  );
}

