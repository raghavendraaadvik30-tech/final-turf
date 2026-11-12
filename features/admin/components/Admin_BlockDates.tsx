"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  X,
  Clock3,
} from "lucide-react";
import {
  fetchClosures,
  createClosure,
  deleteClosure,
  fetchBlockedSlots,
  createBlockedSlot,
  deleteBlockedSlot,
} from "@/features/admin/api/blockDatesApi";
import { getTurfs, createTurf } from "@/features/admin/api/turfApi";
import "../admin.css";

type BlockedDateItem = {
  id: string;
  dbId: number;
  type: "closure" | "slot";
  date: string; // YYYY-MM-DD
  time: string; // "Complete Day" or "06:00 PM - 10:00 PM"
  reason: string;
};

const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const startTimes = [
  "06:00 AM", "07:00 AM", "08:00 AM", "09:00 AM", "10:00 AM",
  "11:00 AM", "12:00 PM", "01:00 PM", "02:00 PM", "03:00 PM",
  "04:00 PM", "05:00 PM", "06:00 PM", "07:00 PM", "08:00 PM",
  "09:00 PM", "10:00 PM",
];
const endTimes = [
  "07:00 AM", "08:00 AM", "09:00 AM", "10:00 AM", "11:00 AM",
  "12:00 PM", "01:00 PM", "02:00 PM", "03:00 PM", "04:00 PM",
  "05:00 PM", "06:00 PM", "07:00 PM", "08:00 PM", "09:00 PM",
  "10:00 PM", "11:00 PM",
];

function formatDate(date: string) {
  return new Date(`${date}T12:00:00`).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function toDateString(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function time12to24(timeStr: string): string {
  const parts = timeStr.trim().split(" ");
  const [hStr, mStr] = parts[0].split(":");
  let h = parseInt(hStr, 10);
  const period = parts[1]?.toUpperCase();
  if (period === "PM" && h !== 12) h += 12;
  if (period === "AM" && h === 12) h = 0;
  return `${String(h).padStart(2, "0")}:${mStr || "00"}`;
}

function time24to12(timeStr: string): string {
  const [hStr, mStr] = timeStr.trim().split(":");
  let h = parseInt(hStr, 10);
  const period = h >= 12 ? "PM" : "AM";
  if (h > 12) h -= 12;
  if (h === 0) h = 12;
  return `${String(h).padStart(2, "0")}:${mStr || "00"} ${period}`;
}

export default function Admin_BlockDate() {
  const [blockedDates, setBlockedDates] = useState<BlockedDateItem[]>([]);
  const [turfId, setTurfId] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const [currentMonth, setCurrentMonth] = useState(
    () => new Date(new Date().getFullYear(), new Date().getMonth(), 1)
  );
  const [selectedDate, setSelectedDate] = useState(toDateString(new Date()));
  const [showForm, setShowForm] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const [formDate, setFormDate] = useState(toDateString(new Date()));
  const [blockType, setBlockType] = useState<"full" | "custom">("full");
  const [startTime, setStartTime] = useState("06:00 PM");
  const [endTime, setEndTime] = useState("10:00 PM");
  const [reason, setReason] = useState("Maintenance");

  // Load real blocked dates from Neon DB
  async function loadData(targetTurfId?: string) {
    try {
      setLoading(true);
      setErrorMsg("");

      let tId = targetTurfId || turfId;
      if (!tId) {
        let turfsList = await getTurfs();
        if (turfsList.length === 0) {
          try {
            const created = await createTurf({
              email: "admin@gamespot.com",
              contact_number: "9876543210",
              location: "GameSpot Arena - Bengaluru",
            });
            if (created?.turf_id) {
              turfsList = [created];
            }
          } catch {
            // ignore
          }
        }
        if (turfsList.length > 0) {
          tId = turfsList[0].turf_id;
          setTurfId(tId);
        }
      }

      if (!tId) return;

      const [closuresData, blockedSlotsData] = await Promise.all([
        fetchClosures(tId),
        fetchBlockedSlots(tId),
      ]);

      const items: BlockedDateItem[] = [
        ...closuresData.map((c) => ({
          id: `closure-${c.closure_id}`,
          dbId: c.closure_id,
          type: "closure" as const,
          date: c.closure_date,
          time: "Complete Day",
          reason: c.title || c.closure_type || "Maintenance",
        })),
        ...blockedSlotsData
          .filter((s) => s.is_blocked)
          .map((s) => ({
            id: `slot-${s.blocked_slot_id}`,
            dbId: s.blocked_slot_id,
            type: "slot" as const,
            date: s.blocked_date,
            time: `${time24to12(s.start_time)} - ${time24to12(s.end_time)}`,
            reason: s.reason || "Blocked Slot",
          })),
      ];

      setBlockedDates(items);
    } catch (err: any) {
      console.error("Failed to load blocked dates:", err);
      setErrorMsg(err?.message || "Failed to load blocked dates");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  const monthLabel = currentMonth.toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });

  const calendarDays = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    return [
      ...Array(firstDay).fill(null),
      ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
    ];
  }, [currentMonth]);

  const visibleBlockedDates = useMemo(() => {
    return blockedDates
      .filter(
        (item) =>
          showAll ||
          (new Date(`${item.date}T12:00:00`).getFullYear() ===
            currentMonth.getFullYear() &&
            new Date(`${item.date}T12:00:00`).getMonth() ===
              currentMonth.getMonth())
      )
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [blockedDates, currentMonth, showAll]);

  function changeMonth(direction: number) {
    setCurrentMonth(
      (current) =>
        new Date(current.getFullYear(), current.getMonth() + direction, 1)
    );
    setShowAll(false);
  }

  function isBlocked(date: string) {
    return blockedDates.some((item) => item.date === date);
  }

  function openBlockForm() {
    setFormDate(selectedDate || toDateString(new Date()));
    setShowForm(true);
  }

  async function addBlockedDate() {
    if (!formDate) {
      alert("Please select a date.");
      return;
    }
    let activeTurfId = turfId;
    if (!activeTurfId) {
      let turfsList = await getTurfs();
      if (turfsList.length > 0) {
        activeTurfId = turfsList[0].turf_id;
        setTurfId(activeTurfId);
      }
    }

    if (!activeTurfId) {
      alert("No turf configured. Please check your master turf settings in the 'Turfs' tab.");
      return;
    }

    if (blockType === "custom") {
      const startIndex = startTimes.indexOf(startTime);
      const endIndex = endTimes.indexOf(endTime);
      if (startIndex < 0 || endIndex < 0 || endIndex <= startIndex) {
        alert("End time must be later than start time.");
        return;
      }
    }

    const time =
      blockType === "full" ? "Complete Day" : `${startTime} - ${endTime}`;
    const duplicate = blockedDates.some(
      (item) => item.date === formDate && item.time === time
    );

    if (duplicate) {
      alert("This date and time are already blocked.");
      return;
    }

    try {
      setBusy(true);

      if (blockType === "full") {
        await createClosure({
          turf_id: activeTurfId,
          closure_date: formDate,
          closure_type: reason === "Holiday" ? "Holiday" : "Maintenance",
          title: reason,
          description: "Blocked from Block Dates admin panel",
        });
      } else {
        const startTime24 = time12to24(startTime);
        const endTime24 = time12to24(endTime);
        await createBlockedSlot({
          turf_id: activeTurfId,
          blocked_date: formDate,
          start_time: startTime24,
          end_time: endTime24,
          reason,
          is_blocked: true,
        });
      }

      setSelectedDate(formDate);
      setCurrentMonth(
        new Date(Number(formDate.slice(0, 4)), Number(formDate.slice(5, 7)) - 1, 1)
      );
      setShowAll(false);
      setShowForm(false);
      await loadData(turfId);
    } catch (err: any) {
      alert(err?.message || "Failed to block date");
    } finally {
      setBusy(false);
    }
  }

  async function deleteBlockedDate(item: BlockedDateItem) {
    if (!confirm(`Are you sure you want to unblock ${item.date} (${item.time})?`)) {
      return;
    }

    try {
      setBusy(true);
      if (item.type === "closure") {
        await deleteClosure(item.dbId);
      } else {
        await deleteBlockedSlot(item.dbId);
      }
      await loadData(turfId);
    } catch (err: any) {
      alert(err?.message || "Failed to remove block");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="admin-blockdates-page">
      <div className="admin-blockdates-container">
        <section className="admin-blockdates-card">
          <div className="admin-blockdates-header">
            <div className="admin-blockdates-title">
              <span className="admin-blockdates-title-icon">
                <CalendarDays size={25} />
              </span>
              <h1>Block Dates</h1>
              {loading && (
                <span style={{ fontSize: 13, color: "#64748b", fontWeight: 500 }}>
                  (Loading...)
                </span>
              )}
            </div>

            <button
              type="button"
              className="admin-blockdates-add"
              onClick={openBlockForm}
              disabled={busy}
            >
              <Plus size={20} />
              Block Date
            </button>
          </div>

          {errorMsg && (
            <p style={{ color: "#c52222", padding: "8px 12px", background: "#fee2e2", borderRadius: 8, margin: "10px 0" }}>
              {errorMsg}
            </p>
          )}

          <div className="admin-blockdates-calendar">
            <div className="admin-blockdates-month">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => changeMonth(-1)}
              >
                <ChevronLeft size={22} />
              </button>
              <strong>
                <CalendarDays size={22} /> {monthLabel}
              </strong>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => changeMonth(1)}
              >
                <ChevronRight size={22} />
              </button>
            </div>

            <div className="admin-blockdates-grid">
              {weekdays.map((day) => (
                <div className="admin-blockdates-weekday" key={day}>
                  {day}
                </div>
              ))}

              {calendarDays.map((day, index) => {
                if (day === null) {
                  return (
                    <div
                      className="admin-blockdates-empty"
                      key={`empty-${index}`}
                    />
                  );
                }

                const date = toDateString(
                  new Date(
                    currentMonth.getFullYear(),
                    currentMonth.getMonth(),
                    day
                  )
                );
                const blocked = isBlocked(date);
                const selected = selectedDate === date;

                return (
                  <button
                    type="button"
                    key={date}
                    className={`admin-blockdates-day ${
                      blocked ? "blocked" : ""
                    } ${selected ? "selected" : ""}`}
                    onClick={() => setSelectedDate(date)}
                    aria-pressed={selected}
                    title={blocked ? "Blocked date" : "Select date"}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="admin-blockdates-list-section">
            <div className="admin-blockdates-list-header">
              <h2>{showAll ? "All Blocked Dates" : "Selected Blocked Dates"}</h2>
              <button
                type="button"
                onClick={() => setShowAll((value) => !value)}
              >
                {showAll ? "Current Month" : "View All"}
              </button>
            </div>

            <div className="admin-blockdates-list">
              {visibleBlockedDates.length > 0 ? (
                visibleBlockedDates.map((item) => (
                  <article className="admin-blockdates-list-item" key={item.id}>
                    <div className="admin-blockdates-item-date">
                      <strong>{formatDate(item.date)}</strong>
                      <span>{item.reason}</span>
                    </div>

                    <span className="admin-blockdates-item-time">
                      {item.time === "Complete Day" ? (
                        <CalendarDays size={19} />
                      ) : (
                        <Clock3 size={19} />
                      )}
                      {item.time}
                    </span>

                    <button
                      type="button"
                      className="admin-blockdates-delete"
                      aria-label={`Remove block for ${formatDate(item.date)}`}
                      onClick={() => deleteBlockedDate(item)}
                      disabled={busy}
                    >
                      <Trash2 size={20} />
                    </button>
                  </article>
                ))
              ) : (
                <div className="admin-blockdates-empty-message">
                  No blocked dates for {showAll ? "this period" : monthLabel}.
                </div>
              )}
            </div>
          </div>
        </section>
      </div>

      {showForm && (
        <div
          className="admin-blockdates-modal-overlay"
          onClick={() => setShowForm(false)}
        >
          <section
            className="admin-blockdates-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="block-date-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="admin-blockdates-modal-header">
              <div>
                <h2 id="block-date-title">Block a Date</h2>
                <p>Choose a date and define when the turf is unavailable.</p>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setShowForm(false)}
              >
                <X size={21} />
              </button>
            </div>

            <label htmlFor="block-date">Select Date</label>
            <input
              id="block-date"
              type="date"
              value={formDate}
              onChange={(event) => setFormDate(event.target.value)}
            />

            <label htmlFor="block-type">Block Type</label>
            <select
              id="block-type"
              value={blockType}
              onChange={(event) =>
                setBlockType(event.target.value as "full" | "custom")
              }
            >
              <option value="full">Complete Day</option>
              <option value="custom">Custom Time</option>
            </select>

            {blockType === "custom" && (
              <div className="admin-blockdates-time-fields">
                <div>
                  <label htmlFor="block-start">Start Time</label>
                  <select
                    id="block-start"
                    value={startTime}
                    onChange={(event) => setStartTime(event.target.value)}
                  >
                    {startTimes.map((time) => (
                      <option key={time}>{time}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="block-end">End Time</label>
                  <select
                    id="block-end"
                    value={endTime}
                    onChange={(event) => setEndTime(event.target.value)}
                  >
                    {endTimes.map((time) => (
                      <option key={time}>{time}</option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <label htmlFor="block-reason">Reason</label>
            <select
              id="block-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            >
              <option>Maintenance</option>
              <option>Holiday</option>
              <option>Private Event</option>
              <option>Weather</option>
              <option>Other</option>
            </select>

            <button
              type="button"
              className="admin-blockdates-submit"
              onClick={addBlockedDate}
              disabled={busy}
            >
              {busy ? "Saving to Database..." : "Confirm Block Date"}
            </button>
          </section>
        </div>
      )}
    </main>
  );
}
