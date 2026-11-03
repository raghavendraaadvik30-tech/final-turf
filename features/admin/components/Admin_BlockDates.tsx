"use client";

import { useMemo, useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  X,
  Clock3,
} from "lucide-react";
import "../admin.css";

type BlockedDate = {
  id: number;
  date: string;
  time: string;
  reason: string;
};

const initialBlockedDates: BlockedDate[] = [
  { id: 1, date: "2026-10-23", time: "06:00 PM - 10:00 PM", reason: "Maintenance" },
  { id: 2, date: "2026-10-28", time: "Complete Day", reason: "Private Event" },
  { id: 3, date: "2026-11-01", time: "08:00 AM - 12:00 PM", reason: "Maintenance" },
];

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

export default function Admin_BlockDate() {
  const [blockedDates, setBlockedDates] = useState<BlockedDate[]>(initialBlockedDates);
  const [currentMonth, setCurrentMonth] = useState(
    () => new Date(new Date().getFullYear(), new Date().getMonth(), 1)
  );
  const [selectedDate, setSelectedDate] = useState(toDateString(new Date()));
  const [showForm, setShowForm] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const [formDate, setFormDate] = useState(toDateString(new Date()));
  const [blockType, setBlockType] = useState<"full" | "custom">("custom");
  const [startTime, setStartTime] = useState("06:00 PM");
  const [endTime, setEndTime] = useState("10:00 PM");
  const [reason, setReason] = useState("Maintenance");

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
      .filter((item) => showAll || (
        new Date(`${item.date}T12:00:00`).getFullYear() === currentMonth.getFullYear() &&
        new Date(`${item.date}T12:00:00`).getMonth() === currentMonth.getMonth()
      ))
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [blockedDates, currentMonth, showAll]);

  function changeMonth(direction: number) {
    setCurrentMonth((current) =>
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

  function addBlockedDate() {
    if (!formDate) {
      alert("Please select a date.");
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

    const time = blockType === "full" ? "Complete Day" : `${startTime} - ${endTime}`;
    const duplicate = blockedDates.some(
      (item) => item.date === formDate && item.time === time
    );

    if (duplicate) {
      alert("This date and time are already blocked.");
      return;
    }

    const newEntry: BlockedDate = {
      id: Date.now(),
      date: formDate,
      time,
      reason,
    };

    setBlockedDates((current) => [...current, newEntry]);
    setSelectedDate(formDate);
    setCurrentMonth(new Date(
      Number(formDate.slice(0, 4)),
      Number(formDate.slice(5, 7)) - 1,
      1
    ));
    setShowAll(false);
    setShowForm(false);
  }

  function deleteBlockedDate(id: number) {
    setBlockedDates((current) => current.filter((item) => item.id !== id));
  }

  return (
    <main className="admin-blockdates-page">
      <div className="admin-blockdates-container">
        <section className="admin-blockdates-card">
          <div className="admin-blockdates-header">
            <div className="admin-blockdates-title">
              <span className="admin-blockdates-title-icon"><CalendarDays size={25} /></span>
              <h1>Block Dates</h1>
            </div>

            <button type="button" className="admin-blockdates-add" onClick={openBlockForm}>
              <Plus size={20} />
              Block Date
            </button>
          </div>

          <div className="admin-blockdates-calendar">
            <div className="admin-blockdates-month">
              <button type="button" aria-label="Previous month" onClick={() => changeMonth(-1)}>
                <ChevronLeft size={22} />
              </button>
              <strong><CalendarDays size={22} /> {monthLabel}</strong>
              <button type="button" aria-label="Next month" onClick={() => changeMonth(1)}>
                <ChevronRight size={22} />
              </button>
            </div>

            <div className="admin-blockdates-grid">
              {weekdays.map((day) => (
                <div className="admin-blockdates-weekday" key={day}>{day}</div>
              ))}

              {calendarDays.map((day, index) => {
                if (day === null) {
                  return <div className="admin-blockdates-empty" key={`empty-${index}`} />;
                }

                const date = toDateString(new Date(
                  currentMonth.getFullYear(),
                  currentMonth.getMonth(),
                  day
                ));
                const blocked = isBlocked(date);
                const selected = selectedDate === date;

                return (
                  <button
                    type="button"
                    key={date}
                    className={`admin-blockdates-day ${blocked ? "blocked" : ""} ${selected ? "selected" : ""}`}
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
              <button type="button" onClick={() => setShowAll((value) => !value)}>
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
                      {item.time === "Complete Day" ? <CalendarDays size={19} /> : <Clock3 size={19} />}
                      {item.time}
                    </span>

                    <button
                      type="button"
                      className="admin-blockdates-delete"
                      aria-label={`Remove block for ${formatDate(item.date)}`}
                      onClick={() => deleteBlockedDate(item.id)}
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
        <div className="admin-blockdates-modal-overlay" onClick={() => setShowForm(false)}>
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
              <button type="button" aria-label="Close" onClick={() => setShowForm(false)}>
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
              onChange={(event) => setBlockType(event.target.value as "full" | "custom")}
            >
              <option value="custom">Custom Time</option>
              <option value="full">Complete Day</option>
            </select>

            {blockType === "custom" && (
              <div className="admin-blockdates-time-fields">
                <div>
                  <label htmlFor="block-start">Start Time</label>
                  <select id="block-start" value={startTime} onChange={(event) => setStartTime(event.target.value)}>
                    {startTimes.map((time) => <option key={time}>{time}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="block-end">End Time</label>
                  <select id="block-end" value={endTime} onChange={(event) => setEndTime(event.target.value)}>
                    {endTimes.map((time) => <option key={time}>{time}</option>)}
                  </select>
                </div>
              </div>
            )}

            <label htmlFor="block-reason">Reason</label>
            <select id="block-reason" value={reason} onChange={(event) => setReason(event.target.value)}>
              <option>Maintenance</option>
              <option>Private Event</option>
              <option>Weather</option>
              <option>Other</option>
            </select>

            <button type="button" className="admin-blockdates-submit" onClick={addBlockedDate}>
              Confirm Block Date
            </button>
          </section>
        </div>
      )}
    </main>
  );
}
