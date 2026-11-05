import { CheckCircle2 } from "lucide-react";

export function sportIcon(name: string) {
  const n = name.toLowerCase();
  if (n.includes("cricket")) return "🏏";
  if (n.includes("football") || n.includes("soccer")) return "⚽";
  if (n.includes("badminton")) return "🏸";
  if (n.includes("tennis")) return "🎾";
  if (n.includes("basket")) return "🏀";
  return "🏟️";
}

export function formatDate(value?: string) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function ActiveBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-lime-400 bg-lime-50 px-3 py-1 text-xs font-semibold text-lime-800">
      <CheckCircle2 size={14} /> Active
    </span>
  );
}

