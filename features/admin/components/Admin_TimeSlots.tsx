
"use client";

import { useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  X,
  CheckCircle2,
  Ban,
  Pencil,
} from "lucide-react";

import "../admin.css";

type SlotStatus = "Available" | "Blocked";

type TimeSlot = {
  id: string;
  time: string;
  date: string;
  price: number;
  status: SlotStatus;
};

type ViewMode = "Calendar View" | "List View" | "Bulk Update";

const initialDates = [
  "2026-10-25",
  "2026-10-26",
  "2026-10-27",
  "2026-10-28",
  "2026-10-29",
  "2026-10-30",
  "2026-10-31",
];

const timeRanges = [
  "06:00 AM - 07:00 AM",
  "07:00 AM - 08:00 AM",
  "08:00 AM - 09:00 AM",
  "09:00 AM - 10:00 AM",
  "10:00 AM - 11:00 AM",
  "11:00 AM - 12:00 PM",
];

const initialSlots: TimeSlot[] = initialDates.flatMap(
  (date, dateIndex) =>
    timeRanges.map((time, timeIndex) => {
      const blocked =
        (dateIndex === 2 && timeIndex === 1) ||
        (dateIndex === 4 &&
          (timeIndex === 2 || timeIndex === 5));

      const price =
        timeIndex === 3
          ? 1000
          : timeIndex === 2 &&
            (dateIndex === 1 ||
              dateIndex === 2 ||
              dateIndex === 3)
            ? 800
            : 500;

      return {
        id: `${date}-${timeIndex}`,
        date,
        time,
        price,
        status: blocked ? "Blocked" : "Available",
      };
    })
);

function formatDate(date: string) {
  return new Date(`${date}T12:00:00`).toLocaleDateString(
    "en-IN",
    {
      weekday: "short",
      day: "numeric",
      month: "short",
    }
  );
}

export default function Admin_TimeSlots() {
  const [slots, setSlots] = useState<TimeSlot[]>(initialSlots);

  const [view, setView] = useState<ViewMode>("Calendar View");

  const [selectedSlot, setSelectedSlot] =
    useState<TimeSlot | null>(null);

  const [selectedDate, setSelectedDate] =
    useState("2026-10-27");

  const [selectedTime, setSelectedTime] =
    useState(timeRanges[2]);

  const [editPrice, setEditPrice] = useState("800");

  const [editStatus, setEditStatus] =
    useState<SlotStatus>("Available");

  const [monthOffset, setMonthOffset] = useState(0);

  // Display dates based on selected month
  const displayedDates = useMemo(() => {
    const start = new Date(2026, 9 + monthOffset, 25);

    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(start);

      date.setDate(start.getDate() + index);

      return [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0"),
      ].join("-");
    });
  }, [monthOffset]);

  // Month heading
  const monthLabel = new Date(
    2026,
    9 + monthOffset,
    1
  ).toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });

  // Open selected slot in editor
  function openEditor(slot: TimeSlot) {
    setSelectedSlot(slot);
    setSelectedDate(slot.date);
    setSelectedTime(slot.time);
    setEditPrice(String(slot.price));
    setEditStatus(slot.status);
  }

  // Save individual slot changes
  function saveSlot() {
    const price = Number(editPrice);

    if (!Number.isFinite(price) || price < 0) {
      alert("Please enter a valid slot price.");
      return;
    }

    setSlots((current) =>
      current.map((slot) =>
        slot.date === selectedDate &&
          slot.time === selectedTime
          ? {
            ...slot,
            price,
            status: editStatus,
          }
          : slot
      )
    );

    setSelectedSlot(null);
  }

  // Change selected date
  function updateSelectedDate(date: string) {
    setSelectedDate(date);

    const matchingSlot = slots.find(
      (slot) =>
        slot.date === date &&
        slot.time === selectedTime
    );

    if (matchingSlot) {
      setEditPrice(String(matchingSlot.price));
      setEditStatus(matchingSlot.status);
      setSelectedSlot(matchingSlot);
    } else {
      setSelectedSlot(null);
    }
  }

  // Change selected time
  function updateSelectedTime(time: string) {
    setSelectedTime(time);

    const matchingSlot = slots.find(
      (slot) =>
        slot.date === selectedDate &&
        slot.time === time
    );

    if (matchingSlot) {
      setEditPrice(String(matchingSlot.price));
      setEditStatus(matchingSlot.status);
      setSelectedSlot(matchingSlot);
    } else {
      setSelectedSlot(null);
    }
  }

  // Apply bulk changes to displayed dates
  function applyBulkUpdate() {
    const price = Number(editPrice);

    if (!Number.isFinite(price) || price < 0) {
      alert("Please enter a valid price.");
      return;
    }

    setSlots((current) =>
      current.map((slot) =>
        displayedDates.includes(slot.date)
          ? {
            ...slot,
            price,
            status: editStatus,
          }
          : slot
      )
    );

    setView("Calendar View");
  }

  // Find slot by date and time
  function getSlot(date: string, time: string) {
    return slots.find(
      (slot) =>
        slot.date === date &&
        slot.time === time
    );
  }

  return (
    <main className="admin-timeslots-page">
      <div className="admin-timeslots-container">

        {/* Page Heading */}
        <section className="admin-timeslots-heading">
          <div>
            <h1>Time Slots &amp; Pricing</h1>
            <p>
              Manage availability and pricing for your turf
            </p>
          </div>
        </section>

        <div className="admin-timeslots-layout">

          {/* Calendar Section */}
          <section className="admin-timeslots-calendar">

            {/* Toolbar */}
            <div className="admin-timeslots-toolbar">

              <div className="admin-timeslots-tabs">
                {(
                  [
                    "Calendar View",
                    "List View",
                    "Bulk Update",
                  ] as const
                ).map((item) => (
                  <button
                    type="button"
                    key={item}
                    className={view === item ? "active" : ""}
                    onClick={() => setView(item)}
                  >
                    {item}
                  </button>
                ))}
              </div>

              {/* Month Navigation */}
              <div className="admin-timeslots-month">
                <button
                  type="button"
                  aria-label="Previous month"
                  onClick={() =>
                    setMonthOffset((value) => value - 1)
                  }
                >
                  <ChevronLeft size={17} />
                </button>

                <CalendarDays size={16} />

                <span>{monthLabel}</span>

                <button
                  type="button"
                  aria-label="Next month"
                  onClick={() =>
                    setMonthOffset((value) => value + 1)
                  }
                >
                  <ChevronRight size={17} />
                </button>
              </div>
            </div>

            {/* Bulk Update */}
            {view === "Bulk Update" && (
              <div className="admin-bulk-panel">

                <div>
                  <label htmlFor="bulk-price">
                    Set price for displayed dates (₹)
                  </label>

                  <input
                    id="bulk-price"
                    type="number"
                    min="0"
                    value={editPrice}
                    onChange={(event) =>
                      setEditPrice(event.target.value)
                    }
                  />
                </div>

                <div>
                  <label htmlFor="bulk-status">
                    Set slot status
                  </label>

                  <select
                    id="bulk-status"
                    value={editStatus}
                    onChange={(event) =>
                      setEditStatus(
                        event.target.value as SlotStatus
                      )
                    }
                  >
                    <option value="Available">
                      Available
                    </option>

                    <option value="Blocked">
                      Blocked
                    </option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={applyBulkUpdate}
                >
                  Apply to Displayed Dates
                </button>
              </div>
            )}

            {/* Calendar View */}
            {view === "Calendar View" && (
              <div className="admin-timeslots-grid-wrapper">
                <div className="admin-timeslots-grid">

                  <div className="admin-timeslots-cell admin-timeslots-cell--head">
                    Time Slot
                  </div>

                  {displayedDates.map((date) => (
                    <div
                      className="admin-timeslots-cell admin-timeslots-cell--head"
                      key={date}
                    >
                      {formatDate(date)}
                    </div>
                  ))}

                  {timeRanges.map((time) => (
                    <div
                      className="admin-timeslots-row"
                      key={time}
                    >
                      <div className="admin-timeslots-cell admin-timeslots-time">
                        {time}
                      </div>

                      {displayedDates.map((date) => {
                        const slot = getSlot(date, time);

                        return (
                          <button
                            type="button"
                            key={`${date}-${time}`}
                            className={`admin-timeslots-cell admin-slot ${slot?.status === "Blocked"
                                ? "blocked"
                                : (slot?.price ?? 0) >= 1000
                                  ? "high"
                                  : (slot?.price ?? 0) >= 800
                                    ? "medium"
                                    : "low"
                              }`}
                            onClick={() =>
                              slot && openEditor(slot)
                            }
                            disabled={!slot}
                            title={`${date} | ${time}`}
                          >
                            {slot?.status === "Blocked"
                              ? "Blocked"
                              : `₹${(
                                slot?.price ?? 0
                              ).toLocaleString("en-IN")}`}
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* List View */}
            {view === "List View" && (
              <div className="admin-timeslots-list">
                {slots
                  .filter((slot) =>
                    displayedDates.includes(slot.date)
                  )
                  .map((slot) => (
                    <button
                      type="button"
                      className="admin-timeslots-list-row"
                      key={slot.id}
                      onClick={() => openEditor(slot)}
                    >
                      <span>{formatDate(slot.date)}</span>

                      <span>{slot.time}</span>

                      <strong>
                        {slot.status === "Blocked"
                          ? "Blocked"
                          : `₹${slot.price.toLocaleString(
                            "en-IN"
                          )}`}
                      </strong>

                      <span
                        className={`admin-timeslots-list-status ${slot.status.toLowerCase()}`}
                      >
                        {slot.status}
                      </span>

                      <Pencil size={15} />
                    </button>
                  ))}
              </div>
            )}

            {/* Price Legend */}
            <div className="admin-timeslots-legend">
              <span>
                <i className="legend-low" /> ₹500
              </span>

              <span>
                <i className="legend-medium" /> ₹800
              </span>

              <span>
                <i className="legend-high" /> ₹1,000
              </span>

              <span>
                <i className="legend-blocked" /> Blocked
              </span>
            </div>

          </section>

          {/* Edit Slot Panel */}
          <aside className="admin-timeslots-editor">

            <div className="admin-timeslots-editor__header">
              <h2>
                {selectedSlot ? "Edit Slot" : "Edit Slot"}
              </h2>

              <button
                type="button"
                aria-label="Close editor"
                onClick={() => setSelectedSlot(null)}
              >
                <X size={18} />
              </button>
            </div>

            {/* Date */}
            <div className="admin-timeslots-field">
              <label htmlFor="slot-date">Date</label>

              <select
                id="slot-date"
                value={selectedDate}
                onChange={(event) =>
                  updateSelectedDate(event.target.value)
                }
              >
                {displayedDates.map((date) => (
                  <option key={date} value={date}>
                    {formatDate(date)}
                  </option>
                ))}
              </select>
            </div>

            {/* Time */}
            <div className="admin-timeslots-field">
              <label htmlFor="slot-time">Time Slot</label>

              <select
                id="slot-time"
                value={selectedTime}
                onChange={(event) =>
                  updateSelectedTime(event.target.value)
                }
              >
                {timeRanges.map((time) => (
                  <option key={time} value={time}>
                    {time}
                  </option>
                ))}
              </select>
            </div>

            {/* Price */}
            <div className="admin-timeslots-field">
              <label htmlFor="slot-price">Price (₹)</label>

              <input
                id="slot-price"
                type="number"
                min="0"
                value={editPrice}
                onChange={(event) =>
                  setEditPrice(event.target.value)
                }
              />
            </div>

            {/* Status */}
            <div className="admin-timeslots-field">
              <label>Status</label>

              <div className="admin-timeslots-status-options">

                <button
                  type="button"
                  className={
                    editStatus === "Available" ? "selected" : ""
                  }
                  onClick={() =>
                    setEditStatus("Available")
                  }
                >
                  <CheckCircle2 size={14} />
                  Available
                </button>

                <button
                  type="button"
                  className={
                    editStatus === "Blocked" ? "selected" : ""
                  }
                  onClick={() =>
                    setEditStatus("Blocked")
                  }
                >
                  <Ban size={14} />
                  Blocked
                </button>

              </div>
            </div>

            {/* Update Button */}
            <button
              type="button"
              className="admin-timeslots-update"
              onClick={saveSlot}
            >
              Update Slot
            </button>

          </aside>
        </div>
      </div>
    </main>
  );
}
