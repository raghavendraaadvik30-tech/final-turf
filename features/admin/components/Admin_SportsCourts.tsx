"use client";

import { useCallback, useEffect, useState } from "react";
import {
  getSports,
  getTurfs,
  type Sport,
  type Turf,
} from "@/features/admin/api/sportsCourtsApi";
import SportsPanel from "./sports-courts/SportsPanel";
import CourtTypesPanel from "./sports-courts/CourtTypesPanel";
import TurfConfigPanel from "./sports-courts/TurfConfigPanel";

export default function Admin_SportsCourts() {
  const [sports, setSports] = useState<Sport[]>([]);
  const [turfs, setTurfs] = useState<Turf[]>([]);
  const [error, setError] = useState("");

  const loadSports = useCallback(async () => {
    try {
      setSports(await getSports());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load sports");
    }
  }, []);

  useEffect(() => {
    loadSports();
    getTurfs()
      .then(setTurfs)
      .catch(() => setTurfs([]));
  }, [loadSports]);

  return (
    <div className="mx-auto max-w-[1400px] space-y-6 px-6 py-8">
      <div className="border-l-4 border-lime-500 pl-4">
        <h1 className="text-3xl font-bold text-slate-900">Sports &amp; Courts</h1>
        <p className="text-sm text-slate-500">
          Create and manage sports and court types with pricing and availability
        </p>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="grid gap-6 lg:grid-cols-2">
        <SportsPanel sports={sports} onChanged={loadSports} />
        <CourtTypesPanel />
      </div>

      <TurfConfigPanel sports={sports} turfs={turfs} />
    </div>
  );
}

