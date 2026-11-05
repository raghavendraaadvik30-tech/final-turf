"use client";

import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import {
  createSport,
  deleteSport,
  updateSport,
  type Sport,
} from "@/features/admin/api/sportsCourtsApi";
import { ActiveBadge, formatDate, sportIcon } from "./helpers";

type Props = { sports: Sport[]; onChanged: () => void };

export default function SportsPanel({ sports, onChanged }: Props) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Sport | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function openAdd() {
    setEditing(null);
    setName("");
    setError("");
    setOpen(true);
  }

  function openEdit(s: Sport) {
    setEditing(s);
    setName(s.sport_name);
    setError("");
    setOpen(true);
  }

  async function handleSave() {
    if (name.trim().length < 2) return setError("Enter a valid sport name");
    try {
      setSaving(true);
      setError("");
      if (editing) await updateSport(editing.sport_id, name);
      else await createSport(name);
      setOpen(false);
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save sport");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(s: Sport) {
    if (!window.confirm(`Delete "${s.sport_name}"?`)) return;
    try {
      await deleteSport(s.sport_id);
      onChanged();
    } catch (e) {
      // courts/bookings ge link aagiddre DB RESTRICT inda error baruthe
      alert(e instanceof Error ? e.message : "Cannot delete this sport (it is in use)");
    }
  }

  return (
    <div className="rounded-2xl border border-lime-200 bg-white p-6">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Sports (Master Data)</h2>
          <p className="text-xs text-slate-500">Create sports that will appear in bookings</p>
        </div>
        <button
          onClick={openAdd}
          className="flex items-center gap-1 rounded-lg bg-lime-500 px-4 py-2 text-sm font-semibold text-white hover:bg-lime-600"
        >
          <Plus size={16} /> Add Sport
        </button>
      </div>

      <div className="grid grid-cols-[40px_1.3fr_1fr_1fr_90px] bg-lime-50 px-4 py-3 text-xs font-bold">
        <span>#</span>
        <span>Sport Name</span>
        <span>Status</span>
        <span>Created At</span>
        <span className="text-right">Actions</span>
      </div>

      {sports.length === 0 ? (
        <p className="py-8 text-center text-sm text-slate-500">No sports added yet</p>
      ) : (
        sports.map((s, i) => (
          <div
            key={String(s.sport_id)}
            className="grid grid-cols-[40px_1.3fr_1fr_1fr_90px] items-center border-t px-4 py-3 text-sm"
          >
            <span>{i + 1}</span>
            <span className="flex items-center gap-2 font-semibold">
              <span className="text-xl">{sportIcon(s.sport_name)}</span>
              {s.sport_name}
            </span>
            <span>
              <ActiveBadge />
            </span>
            <span className="text-xs text-slate-600">{formatDate(s.created_at)}</span>
            <span className="flex justify-end gap-2">
              <button
                onClick={() => openEdit(s)}
                className="rounded-lg border p-2 hover:bg-lime-50"
                aria-label="Edit sport"
              >
                <Pencil size={14} />
              </button>
              <button
                onClick={() => handleDelete(s)}
                className="rounded-lg border border-red-200 bg-red-50 p-2 text-red-600 hover:bg-red-100"
                aria-label="Delete sport"
              >
                <Trash2 size={14} />
              </button>
            </span>
          </div>
        ))
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">
              {editing ? "Edit Sport" : "Add Sport"}
            </DialogTitle>
          </DialogHeader>

          <div>
            <label className="mb-1 block text-sm font-semibold">
              Sport Name <span className="text-red-500">*</span>
            </label>
            <input
              className="w-full rounded-full border border-gray-300 px-4 py-2.5 text-sm outline-none focus:border-lime-500 focus:ring-2 focus:ring-lime-200"
              placeholder="e.g. Badminton"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
          </div>

          <div className="flex justify-end gap-3 border-t pt-4">
            <button onClick={() => setOpen(false)} className="rounded-full border px-6 py-2.5 font-semibold">
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="rounded-full bg-lime-400 px-6 py-2.5 font-semibold text-slate-900 hover:bg-lime-500 disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save"}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

