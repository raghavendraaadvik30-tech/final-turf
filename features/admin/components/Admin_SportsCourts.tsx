"use client";

import { useCallback, useEffect, useState } from "react";
import {
  getSports,
  type Sport,
} from "@/features/admin/api/sportsCourtsApi";
import SportsPanel from "./sports-courts/SportsPanel";
import CourtTypesPanel from "./sports-courts/CourtTypesPanel";


export default function Admin_SportsCourts() {
  const [sports, setSports] = useState<Sport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadSports = useCallback(async () => {
    try {
      setError("");
      setSports(await getSports());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load sports");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSports();
  }, [loadSports]);

  return (
    <div className="mx-auto max-w-[1400px] space-y-6 px-6 py-8">
      <div className="border-l-4 border-lime-500 pl-4">
        <h1 className="text-3xl font-bold text-slate-900">Sports &amp; Courts</h1>
        <p className="text-sm text-slate-500">
          Create and manage sports and court types with pricing and availability
        </p>
        
      </div>

      {error && (
        <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{error}</span>
          <button
            type="button"
            onClick={loadSports}
            className="rounded-lg bg-red-600 px-3 py-1 text-xs font-semibold text-white hover:bg-red-700"
          >
            Retry
          </button>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {loading ? (
          <div className="rounded-2xl border border-lime-200 bg-white p-6 text-center text-sm text-slate-500">
            Loading...
          </div>
        ) : (
          <SportsPanel sports={sports} onChanged={loadSports} />
        )}
        <CourtTypesPanel />
      </div>

     
    </div>
  );
}

