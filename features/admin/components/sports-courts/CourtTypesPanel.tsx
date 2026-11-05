import { COURT_TYPES } from "@/features/admin/api/sportsCourtsApi";
import { ActiveBadge } from "./helpers";

// DB alli court_type CHECK ('single','double','both') ide, so idu fixed list
export default function CourtTypesPanel() {
  return (
    <div className="rounded-2xl border border-lime-200 bg-white p-6">
      <div className="mb-4">
        <h2 className="text-lg font-bold text-slate-900">Court Types (Master Data)</h2>
        <p className="text-xs text-slate-500">
          Court types available for every sport (Single, Double, Full Court)
        </p>
      </div>

      <div className="grid grid-cols-[40px_1.5fr_1fr] bg-lime-50 px-4 py-3 text-xs font-bold">
        <span>#</span>
        <span>Court Type Name</span>
        <span>Status</span>
      </div>

      {COURT_TYPES.map((t, i) => (
        <div
          key={t.value}
          className="grid grid-cols-[40px_1.5fr_1fr] items-center border-t px-4 py-3 text-sm"
        >
          <span>{i + 1}</span>
          <span className="font-semibold">{t.label}</span>
          <span>
            <ActiveBadge />
          </span>
        </div>
      ))}
    </div>
  );
}

