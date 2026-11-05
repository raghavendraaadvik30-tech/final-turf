"use client";

import { useMemo, useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Ban,
  Layers3,
  Pencil,
  Save,
  RefreshCw,
  Info,
  Check,
  X,
} from "lucide-react";

import "../admin.css";

type Sport = "Football" | "Cricket";
type Court = "Court 1" | "Court 2" | "Combined";

type Slot = {
  id: string;
  date: string;
  time: string;
  price: number;
  available: boolean;
};

const SPORTS: Sport[] = ["Football", "Cricket"];
const COURTS: Court[] = ["Court 1", "Court 2", "Combined"];

const pad = (n: number) => String(n).padStart(2, "0");

const dateKey = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const addDays = (d: Date, n: number) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};

const TIMES = Array.from({ length: 16 }, (_, i) => {
  const fmt = (h: number) =>
    `${pad(h % 12 || 12)}:00 ${h >= 12 ? "PM" : "AM"}`;

  return `${fmt(6 + i)} - ${fmt(7 + i)}`;
});

const dayLabel = (d: Date) =>
  d.toLocaleDateString("en-IN", {
    weekday: "short",
    day: "2-digit",
    month: "short",
  });

const longDate = (s: string) =>
  new Date(`${s}T12:00:00`).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

function makeDemoSlots(start: Date): Slot[] {
  const rows: Slot[] = [];

  for (let day = 0; day < 8; day++) {
    for (const sport of SPORTS) {
      for (const court of COURTS) {
        TIMES.forEach((time, index) => {
          let price =
            index === 3 || index === 12 ? 1000 : 500;

          if (
            (index === 2 && day >= 1 && day <= 4) ||
            (index === 9 && day <= 3)
          ) {
            price = 800;
          }

          const blocked =
            (day === 1 &&
              index === 6 &&
              sport === "Football" &&
              court === "Court 1") ||
            (day === 5 &&
              index === 6 &&
              sport === "Cricket" &&
              court === "Court 2") ||
            (day === 3 &&
              index === 13 &&
              sport === "Football" &&
              court === "Court 1");

          const date = dateKey(addDays(start, day));

          rows.push({
            id: `${date}-${sport}-${court}-${index}`,
            date,
            time,
            price,
            available: !blocked,
          });
        });
      }
    }
  }

  return rows;
}

export default function Admin_TimeSlotsPricing() {
  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const [start, setStart] = useState(today);
  const [sport, setSport] = useState<Sport>("Football");
  const [court, setCourt] = useState<Court>("Court 1");

  const [view, setView] = useState<"week" | "calendar">("week");

  const [slots, setSlots] = useState<Slot[]>(() =>
    makeDemoSlots(today)
  );

  const [selected, setSelected] = useState<Slot | null>(null);
  const [price, setPrice] = useState("800");

  const [bulkTime, setBulkTime] = useState(TIMES[2]);
  const [bulkPrice, setBulkPrice] = useState("800");

  const [notice, setNotice] = useState("");

  const days = useMemo(
    () => Array.from({ length: 8 }, (_, i) => addDays(start, i)),
    [start]
  );

  const visible = slots.filter(
    (s) =>
      s.id.includes(`-${sport}-${court}-`) &&
      s.date >= dateKey(days[0]) &&
      s.date <= dateKey(days[7])
  );

  const findSlot = (date: string, time: string) =>
    visible.find((s) => s.date === date && s.time === time);

  function saveSelected() {
    if (!selected) return;

    const amount = Number(price);

    if (!Number.isFinite(amount) || amount < 0) {
      setNotice("Enter a valid price.");
      return;
    }

    setSlots((old) =>
      old.map((s) =>
        s.id === selected.id
          ? { ...s, price: amount }
          : s
      )
    );

    setSelected({ ...selected, price: amount });
    setNotice("Selected slot price saved.");
  }

  function toggleBlock() {
    if (!selected) return;

    const updated = {
      ...selected,
      available: !selected.available,
    };

    setSlots((old) =>
      old.map((s) =>
        s.id === selected.id ? updated : s
      )
    );

    setSelected(updated);

    setNotice(
      updated.available
        ? "Slot is available now."
        : "Slot has been blocked."
    );
  }

  function applyBulk() {
    const amount = Number(bulkPrice);

    if (!Number.isFinite(amount) || amount < 0) {
      setNotice("Enter a valid bulk price.");
      return;
    }

    const dates = new Set(days.map(dateKey));

    setSlots((old) =>
      old.map((s) =>
        dates.has(s.date) &&
          s.time === bulkTime &&
          s.id.includes(`-${sport}-${court}-`)
          ? { ...s, price: amount }
          : s
      )
    );

    setNotice(
      `${bulkTime} updated across the 8 displayed dates.`
    );
  }

  function shiftWeek(delta: number) {
    const next = addDays(start, delta * 7);

    if (next < today) return;

    setStart(next);
    setSelected(null);
  }

  return (
    <main className="tsp-page">
      <div className="tsp-title">
        <div>
          <h1>Time Slots & Pricing</h1>
          <p>
            Manage operating hours, availability and pricing
            for your turf
          </p>
        </div>
      </div>



      <div className="tsp-layout">
        <section className="tsp-calendar-panel">
          <div className="tsp-filters">
            <label>
              Sport
              <select
                value={sport}
                onChange={(e) => {
                  setSport(e.target.value as Sport);
                  setSelected(null);
                }}
              >
                {SPORTS.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>

            <label>
              Court Type
              <select
                value={court}
                onChange={(e) => {
                  setCourt(e.target.value as Court);
                  setSelected(null);
                }}
              >
                {COURTS.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>

            <div className="tsp-view-switch">
              <button
                className={view === "week" ? "active" : ""}
                onClick={() => setView("week")}
              >
                Week View
              </button>

              <button
                className={view === "calendar" ? "active" : ""}
                onClick={() => setView("calendar")}
              >
                Calendar View
              </button>
            </div>
          </div>

          <div className="tsp-date-nav">
            <button
              onClick={() => shiftWeek(-1)}
              disabled={dateKey(start) === dateKey(today)}
              aria-label="Previous week"
            >
              <ChevronLeft />
            </button>

            <CalendarDays />

            <strong>
              {dayLabel(days[0])} – {dayLabel(days[7])},{" "}
              {days[0].getFullYear()}
            </strong>

            <button
              onClick={() => shiftWeek(1)}
              aria-label="Next week"
            >
              <ChevronRight />
            </button>
          </div>

          {view === "week" ? (
            <div className="tsp-table-scroll">
              <table className="tsp-grid">
                <thead>
                  <tr>
                    <th>Time Slot</th>
                    {days.map((d, i) => (
                      <th key={dateKey(d)}>
                        {dayLabel(d)}
                        {i === 0 &&
                          dateKey(d) === dateKey(today) && (
                            <small>Today</small>
                          )}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {TIMES.map((time) => (
                    <tr key={time}>
                      <th>{time}</th>

                      {days.map((d) => {
                        const slot = findSlot(
                          dateKey(d),
                          time
                        );

                        return (
                          <td key={dateKey(d)}>
                            {slot && (
                              <button
                                className={`tsp-slot ${!slot.available
                                  ? "blocked"
                                  : slot.price >= 1000
                                    ? "premium"
                                    : slot.price > 500
                                      ? "custom"
                                      : ""
                                  } ${selected?.id === slot.id
                                    ? "selected"
                                    : ""
                                  }`}
                                onClick={() => {
                                  setSelected(slot);
                                  setPrice(String(slot.price));
                                  setNotice("");
                                }}
                              >
                                {slot.available
                                  ? `₹${slot.price.toLocaleString("en-IN")}`
                                  : "Blocked"}

                                {selected?.id === slot.id && (
                                  <Pencil
                                    className="tsp-cell-pencil"
                                    size={13}
                                  />
                                )}
                              </button>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="tsp-calendar-days">
              {days.map((d) => (
                <button
                  key={dateKey(d)}
                  onClick={() => {
                    const s = findSlot(
                      dateKey(d),
                      TIMES[0]
                    );

                    if (s) {
                      setSelected(s);
                      setPrice(String(s.price));
                    }
                  }}
                >
                  <strong>{d.getDate()}</strong>
                  <span>{dayLabel(d)}</span>
                  <small>
                    {
                      visible.filter(
                        (s) =>
                          s.date === dateKey(d) &&
                          s.available
                      ).length
                    }{" "}
                    available slots
                  </small>
                </button>
              ))}
            </div>
          )}

          <div className="tsp-legend">
            <span><i className="standard" />₹500 Standard</span>
            <span><i className="custom" />₹800 Custom</span>
            <span><i className="premium" />₹1,000 Premium</span>
            <span><i className="blocked" />Blocked</span>
          </div>
        </section>

        <aside className="tsp-sidebar">
          <section className="tsp-side-card">
            <div className="tsp-card-heading">
              <Pencil />
              <div>
                <h2>Edit Selected Slot</h2>
                <p>
                  Update price or availability for one date and time.
                </p>
              </div>
            </div>

            {selected ? (
              <>
                <div className="tsp-selected-info">
                  <p>
                    <CalendarDays />
                    <b>Date</b>
                    <span>{longDate(selected.date)}</span>
                  </p>

                  <p>
                    <span className="tsp-info-icon">●</span>
                    <b>Sport</b>
                    <span>{sport}</span>
                  </p>

                  <p>
                    <Layers3 />
                    <b>Court</b>
                    <span>{court}</span>
                  </p>

                  <p>
                    <Clock3 />
                    <b>Time Slot</b>
                    <span>{selected.time}</span>
                  </p>
                </div>

                <label className="tsp-field">
                  Price (₹)
                  <input
                    type="number"
                    min="0"
                    value={price}
                    onChange={(e) =>
                      setPrice(e.target.value)
                    }
                  />
                </label>

                <div className="tsp-availability">
                  <strong>Availability</strong>
                  <span
                    className={
                      selected.available
                        ? "available-label"
                        : "blocked-label"
                    }
                  >
                    {selected.available
                      ? "Available for booking"
                      : "Blocked"}
                  </span>
                </div>

                <div className="tsp-actions">
                  <button
                    className="primary"
                    onClick={saveSelected}
                  >
                    <Save size={17} />
                    Save Changes
                  </button>

                  <button
                    className="danger"
                    onClick={toggleBlock}
                  >
                    {selected.available ? (
                      <Ban size={17} />
                    ) : (
                      <Check size={17} />
                    )}

                    {selected.available
                      ? "Block Slot"
                      : "Unblock Slot"}
                  </button>
                </div>
              </>
            ) : (
              <div className="tsp-empty">
                <Info />
                <p>
                  Select a price cell in the calendar to edit
                  its price or availability.
                </p>
              </div>
            )}
          </section>

          <section className="tsp-side-card">
            <div className="tsp-card-heading">
              <Layers3 />
              <div>
                <h2>Apply Price Across Dates</h2>
                <p>
                  Update one time slot across the 8 displayed dates.
                </p>
              </div>
            </div>

            <label className="tsp-field">
              Time Slot
              <select
                value={bulkTime}
                onChange={(e) =>
                  setBulkTime(e.target.value)
                }
              >
                {TIMES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>

            <label className="tsp-field">
              Price (₹)
              <input
                type="number"
                min="0"
                value={bulkPrice}
                onChange={(e) =>
                  setBulkPrice(e.target.value)
                }
              />
            </label>

            <button
              className="primary full"
              onClick={applyBulk}
            >
              <RefreshCw size={17} />
              Update for All Dates
            </button>
          </section>

          {notice && (
            <div className="tsp-notice">
              <Check size={16} />
              {notice}
              <button
                onClick={() => setNotice("")}
                aria-label="Dismiss"
              >
                <X size={15} />
              </button>
            </div>
          )}
        </aside>
      </div>

      <p className="tsp-demo-note">
        Demo data is shown locally. Connect your API/database
        to load and save live pricing, operating hours,
        closures and blocked slots.
      </p>
    </main>
  );
}