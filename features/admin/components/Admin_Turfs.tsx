"use client";

import { useCallback, useEffect, useState } from "react";
import { LandPlot, Pencil, Plus, Trash2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import {
  createTurf,
  deleteTurf,
  getTurfs,
  updateTurf,
  type Turf,
  type TurfFormValues,
} from "@/features/admin/api/turfApi";

const EMPTY_FORM: TurfFormValues = { email: "", contact_number: "", location: "" };

export default function Admin_Turfs() {
  const [turfs, setTurfs] = useState<Turf[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<TurfFormValues>(EMPTY_FORM);
  const [errors, setErrors] = useState<Partial<TurfFormValues>>({});
  const [saving, setSaving] = useState(false);
  const [apiError, setApiError] = useState("");

  const loadTurfs = useCallback(async () => {
    try {
      setLoading(true);
      setTurfs(await getTurfs());
    } catch (e) {
      setApiError(e instanceof Error ? e.message : "Failed to load turfs");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTurfs();
  }, [loadTurfs]);

  function openAdd() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setErrors({});
    setApiError("");
    setOpen(true);
  }

  function openEdit(turf: Turf) {
    setEditingId(turf.turf_id);
    setForm({
      email: turf.email,
      contact_number: turf.contact_number,
      location: turf.location ?? "",
    });
    setErrors({});
    setApiError("");
    setOpen(true);
  }

  function validate() {
    const next: Partial<TurfFormValues> = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()))
      next.email = "Enter a valid email address";
    if (!/^\+?[0-9]{10,15}$/.test(form.contact_number.replace(/[\s-]/g, "")))
      next.contact_number = "Enter a valid contact number";
    if (!form.location.trim())
      next.location = "Enter location";
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSave() {
    if (!validate()) return;
    try {
      setSaving(true);
      setApiError("");
      if (editingId) await updateTurf(editingId, form);
      else await createTurf(form);
      setOpen(false);
      await loadTurfs();
    } catch (e) {
      setApiError(e instanceof Error ? e.message : "Failed to save turf");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!window.confirm("Delete this turf?")) return;
    try {
      await deleteTurf(id);
      await loadTurfs();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed to delete turf");
    }
  }

  const inputClass =
    "w-full rounded-full border border-gray-300 px-4 py-2.5 text-sm outline-none focus:border-lime-500 focus:ring-2 focus:ring-lime-200";

  return (
    <div className="mx-auto max-w-[1400px] px-6 py-8">
      {/* Page header */}
      <div className="mb-6 flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Turfs</h1>
          <p className="text-sm text-slate-500">Manage turf contact information</p>
        </div>
        <button
          onClick={openAdd}
          className="flex items-center gap-2 rounded-full bg-lime-400 px-6 py-3 font-semibold text-slate-900 shadow hover:bg-lime-500"
        >
          <Plus size={18} /> Add Turf
        </button>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-lime-200 bg-white">
        <div className="grid grid-cols-[1.4fr_1fr_1.4fr_120px] bg-lime-50 px-6 py-4 text-sm font-bold text-slate-900">
          <span>Email</span>
          <span>Contact Number</span>
          <span>Location</span>
          <span className="text-right">Actions</span>
        </div>

        {loading ? (
          <p className="py-16 text-center text-slate-500">Loading...</p>
        ) : turfs.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-16">
            <LandPlot size={56} className="text-lime-500" />
            <p className="font-semibold text-slate-900">No turf contact details added yet</p>
            <button
              onClick={openAdd}
              className="flex items-center gap-2 rounded-full border border-lime-400 bg-lime-50 px-5 py-2 text-sm font-semibold text-lime-800"
            >
              <Plus size={16} /> Add Turf
            </button>
          </div>
        ) : (
          turfs.map((t) => (
            <div
              key={t.turf_id}
              className="grid grid-cols-[1.4fr_1fr_1.4fr_120px] items-center border-t px-6 py-4 text-sm"
            >
              <span>{t.email}</span>
              <span>{t.contact_number}</span>
              <span>{t.location || "—"}</span>
              <span className="flex justify-end gap-2">
                <button
                  onClick={() => openEdit(t)}
                  className="rounded-full border p-2 text-lime-700 hover:bg-lime-50"
                  aria-label="Edit turf"
                >
                  <Pencil size={16} />
                </button>
                <button
                  onClick={() => handleDelete(t.turf_id)}
                  className="rounded-full border p-2 text-red-600 hover:bg-red-50"
                  aria-label="Delete turf"
                >
                  <Trash2 size={16} />
                </button>
              </span>
            </div>
          ))
        )}
      </div>

      {apiError && !open && <p className="mt-3 text-sm text-red-600">{apiError}</p>}

      {/* Add / Edit modal */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xl rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold">
              {editingId ? "Edit Turf" : "Add Turf"}
            </DialogTitle>
          </DialogHeader>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-sm font-semibold">
                Email <span className="text-red-500">*</span>
              </label>
              <input
                className={inputClass}
                placeholder="Enter email address"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
              {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email}</p>}
            </div>

            <div>
              <label className="mb-1 block text-sm font-semibold">
                Contact Number <span className="text-red-500">*</span>
              </label>
              <input
                type="tel"
                className={inputClass}
                placeholder="Enter contact number"
                value={form.contact_number}
                onChange={(e) => setForm({ ...form, contact_number: e.target.value })}
                style={{
                  fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
                  fontWeight: 400,
                  fontSize: 16,
                  fontStyle: "normal",
                  fontVariantNumeric: "normal",
                }}
              />
              {errors.contact_number && (
                <p className="mt-1 text-xs text-red-600">{errors.contact_number}</p>
              )}
            </div>

            <div className="col-span-2">
              <label className="mb-1 block text-sm font-semibold">
                Location <span className="text-red-500">*</span>
              </label>
              <input
                className={inputClass}
                placeholder="Enter location"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
              />
              {errors.location && (
                <p className="mt-1 text-xs text-red-600">{errors.location}</p>
              )}
            </div>
          </div>

          {apiError && <p className="text-sm text-red-600">{apiError}</p>}

          <div className="flex justify-end gap-3 border-t pt-4">
            <button
              onClick={() => setOpen(false)}
              className="rounded-full border px-6 py-2.5 font-semibold"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="rounded-full bg-lime-400 px-6 py-2.5 font-semibold text-slate-900 hover:bg-lime-500 disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save Turf"}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

