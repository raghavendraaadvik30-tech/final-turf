"use client";

import { useMemo, useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import "../admin.css";

type BlockedDate = {
  id: number;
  date: string;
  time: string;
  reason: string;
};

const initialBlockedDates: BlockedDate[] = [
  {
    id: 1,
    date: "2026-10-23",
    time: "06:00 PM - 10:00 PM",
    reason: "Maintenance",
  },
  {
    id: 2,
    date: "2026-10-28",
    time: "Complete Day",
    reason: "Private Event",
  },
  {
    id: 3,
    date: "2026-11-01",
    time: "08:00 AM - 12:00 PM",
    reason: "Maintenance",
  },
];

const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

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
  const [blockedDates, setBlockedDates] = useState(initialBlockedDates);
  const [currentMonth, setCurrentMonth] = useState(
    new Date(2026, 9, 1)
  );
  const [selectedDate, setSelectedDate] = useState("2026-10-23");
  const [showForm, setShowForm] = useState(false);

  const [formDate, setFormDate] = useState("2026-10-23");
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

  const visibleBlockedDates = blockedDates
    .filter((item) => {
      const date = new Date(`${item.date}T12:00:00`);
      return (
        date.getFullYear() === currentMonth.getFullYear() &&
        date.getMonth() === currentMonth.getMonth()
      );
    })
    .sort((a, b) => a.date.localeCompare(b.date));

  function changeMonth(direction: number) {
    setCurrentMonth(
      (current) =>
        new Date(
          current.getFullYear(),
          current.getMonth() + direction,
          1
        )
    );
  }

  function isBlocked(date: string) {
    return blockedDates.some((item) => item.date === date);
  }

  function openBlockForm() {
    const date = selectedDate || toDateString(new Date());

    setFormDate(date);
    setShowForm(true);
  }

  function addBlockedDate() {
    if (!formDate) {
      alert("Please select a date.");
      return;
    }

    const time =
      blockType === "full"
        ? "Complete Day"
        : `${startTime} - ${endTime}`;

    if (blockType === "custom" && startTime === endTime) {
      alert("Start time and end time cannot be the same.");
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
    setCurrentMonth(
      new Date(
        Number(formDate.slice(0, 4)),
        Number(formDate.slice(5, 7)) - 1,
        1
      )
    );
    setShowForm(false);
  }

  function deleteBlockedDate(id: number) {
    setBlockedDates((current) =>
      current.filter((item) => item.id !== id)
    );
  }

  return (
    <main className="admin-blockdates-page">
      <div className="admin-blockdates-container">
        <section className="admin-blockdates-card">
          <div className="admin-blockdates-header">
            <div className="admin-blockdates-title">
              <CalendarDays size={19} />
              <h1>Block Dates</h1>
            </div>

            <button
              type="button"
              className="admin-blockdates-add"
              onClick={openBlockForm}
            >
              <Plus size={16} />
              Block Date
            </button>
          </div>

          <div className="admin-blockdates-calendar">
            <div className="admin-blockdates-month">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => changeMonth(-1)}
              >
                <ChevronLeft size={17} />
              </button>

              <strong>{monthLabel}</strong>

              <button
                type="button"
                aria-label="Next month"
                onClick={() => changeMonth(1)}
              >
                <ChevronRight size={17} />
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
                    className={`admin-blockdates-day ${blocked ? "blocked" : ""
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
              <h2>Selected Blocked Dates</h2>

              <button
                type="button"
                onClick={() =>
                  setCurrentMonth(
                    new Date(
                      Number(selectedDate.slice(0, 4)),
                      Number(selectedDate.slice(5, 7)) - 1,
                      1
                    )
                  )
                }
              >
                View All
              </button>
            </div>

            <div className="admin-blockdates-list">
              {visibleBlockedDates.length > 0 ? (
                visibleBlockedDates.map((item) => (
                  <article
                    className="admin-blockdates-list-item"
                    key={item.id}
                  >
                    <div className="admin-blockdates-item-date">
                      <strong>{formatDate(item.date)}</strong>
                      <span>{item.reason}</span>
                    </div>

                    <span className="admin-blockdates-item-time">
                      {item.time}
                    </span>

                    <button
                      type="button"
                      aria-label={`Remove block for ${formatDate(item.date)}`}
                      onClick={() => deleteBlockedDate(item.id)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </article>
                ))
              ) : (
                <div className="admin-blockdates-empty-message">
                  No blocked dates for {monthLabel}.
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
              <h2 id="block-date-title">Block a Date</h2>

              <button
                type="button"
                aria-label="Close"
                onClick={() => setShowForm(false)}
              >
                <X size={19} />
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
              <option value="custom">Custom Time</option>
              <option value="full">Complete Day</option>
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
                    {[
                      "06:00 AM", "07:00 AM", "08:00 AM",
                      "09:00 AM", "10:00 AM", "11:00 AM",
                      "12:00 PM", "01:00 PM", "02:00 PM",
                      "03:00 PM", "04:00 PM", "05:00 PM",
                      "06:00 PM", "07:00 PM", "08:00 PM",
                      "09:00 PM", "10:00 PM",
                    ].map((time) => (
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
                    {[
                      "07:00 AM", "08:00 AM", "09:00 AM",
                      "10:00 AM", "11:00 AM", "12:00 PM",
                      "01:00 PM", "02:00 PM", "03:00 PM",
                      "04:00 PM", "05:00 PM", "06:00 PM",
                      "07:00 PM", "08:00 PM", "09:00 PM",
                      "10:00 PM", "11:00 PM",
                    ].map((time) => (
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
              <option>Private Event</option>
              <option>Weather</option>
              <option>Other</option>
            </select>

            <button
              type="button"
              className="admin-blockdates-submit"
              onClick={addBlockedDate}
            >
              Confirm Block Date
            </button>
          </section>
        </div>
      )}
    </main>
  );
}
