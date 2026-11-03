"use client";

import { useMemo, useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  CircleCheck,
  Ban,
  Pencil,
  Info,
} from "lucide-react";

import "../admin.css";

type Slot = {
  id: string;
  label: string;
  price: number;
};

type Day = {
  id: string;
  label: string;
  fullLabel: string;
};

type Cell = {
  price: number;
  blocked: boolean;
  custom: boolean;
};

type CellMap = Record<string, Record<string, Cell>>;
type Tab = "calendar";

const DEFAULT_PRICE = 500;
const START_HOUR = 6;
const END_HOUR = 24;

function formatHour(hour: number) {
  const value = hour % 24;
  const period = value >= 12 ? "PM" : "AM";
  const display = value % 12 || 12;

  return `${String(display).padStart(2, "0")}:00 ${period}`;
}

function createSlots(): Slot[] {
  return Array.from({ length: END_HOUR - START_HOUR }, (_, index) => {
    const start = START_HOUR + index;
    const end = start + 1;

    return {
      id: `${start}-${end}`,
      label: `${formatHour(start)} - ${formatHour(end)}`,
      price: start === 9 || start === 18 ? 1000 : DEFAULT_PRICE,
    };
  });
}

const initialSlots = createSlots();

function startOfDay(date: Date) {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
}

function dateId(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function makeDays(start: Date): Day[] {
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);

    return {
      id: dateId(date),
      label: date.toLocaleDateString("en-IN", {
        weekday: "short",
        day: "2-digit",
        month: "short",
      }),
      fullLabel: date.toLocaleDateString("en-IN", {
        weekday: "short",
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
    };
  });
}

function defaultCell(slot: Slot): Cell {
  return {
    price: slot.price,
    blocked: false,
    custom: false,
  };
}

export default function Admin_TimeSlotsPricing() {
  const [slots, setSlots] = useState<Slot[]>(initialSlots);
  const [cells, setCells] = useState<CellMap>({});

  const [windowStart, setWindowStart] = useState(
    () => startOfDay(new Date())
  );

  const [selected, setSelected] = useState(() => ({
    dayId: dateId(startOfDay(new Date())),
    slotId: initialSlots[0].id,
  }));

  const [globalSlotId, setGlobalSlotId] = useState(initialSlots[0].id);
  const [globalPrice, setGlobalPrice] = useState(
    String(initialSlots[0].price)
  );
  const [cellPrice, setCellPrice] = useState(
    String(initialSlots[0].price)
  );

  const [activeTab, setActiveTab] = useState<Tab>("calendar");

  const calendarDays = useMemo(
    () => makeDays(windowStart),
    [windowStart]
  );

  const selectedSlot =
    slots.find((slot) => slot.id === selected.slotId) ?? slots[0];

  const selectedDay = calendarDays.find(
    (day) => day.id === selected.dayId
  );

  const monthLabel = useMemo(() => {
    const first = new Date(`${calendarDays[0].id}T12:00:00`);
    const last = new Date(`${calendarDays[6].id}T12:00:00`);

    const firstLabel = first.toLocaleDateString("en-IN", {
      month: "short",
      year: "numeric",
    });

    const lastLabel = last.toLocaleDateString("en-IN", {
      month: "short",
      year: "numeric",
    });

    return firstLabel === lastLabel
      ? first.toLocaleDateString("en-IN", {
        month: "long",
        year: "numeric",
      })
      : `${firstLabel} – ${lastLabel}`;
  }, [calendarDays]);

  function getCell(dayId: string, slot: Slot): Cell {
    return cells[dayId]?.[slot.id] ?? defaultCell(slot);
  }

  function chooseCell(dayId: string, slotId: string) {
    const slot = slots.find((item) => item.id === slotId);
    if (!slot) return;

    const cell = getCell(dayId, slot);

    setSelected({ dayId, slotId });
    setCellPrice(String(cell.price));
    setGlobalSlotId(slotId);
    setGlobalPrice(String(slot.price));
  }

  // Update selected time slot across all seven displayed dates.
  function updateAllDates() {
    const price = Number(globalPrice);

    if (
      globalPrice.trim() === "" ||
      !Number.isFinite(price) ||
      price < 0
    ) {
      alert("Please enter a valid price.");
      return;
    }

    const slot = slots.find((item) => item.id === globalSlotId);
    if (!slot) return;

    setSlots((previous) =>
      previous.map((item) =>
        item.id === globalSlotId ? { ...item, price } : item
      )
    );

    setCells((previous) => {
      const next = { ...previous };

      calendarDays.forEach((day) => {
        const dayCells = next[day.id] ?? {};
        const oldCell = dayCells[globalSlotId] ?? defaultCell(slot);

        next[day.id] = {
          ...dayCells,
          [globalSlotId]: {
            ...oldCell,
            price,
            custom: false,
          },
        };
      });

      return next;
    });

    setCellPrice(String(price));
    alert("Price updated for all seven displayed dates.");
  }

  // Update only the selected date and time.
  function updateSelectedCell() {
    const price = Number(cellPrice);

    if (
      cellPrice.trim() === "" ||
      !Number.isFinite(price) ||
      price < 0
    ) {
      alert("Please enter a valid price.");
      return;
    }

    setCells((previous) => {
      const dayCells = previous[selected.dayId] ?? {};
      const oldCell = dayCells[selected.slotId] ??
        defaultCell(selectedSlot);

      const basePrice =
        slots.find((slot) => slot.id === selected.slotId)?.price ?? price;

      return {
        ...previous,
        [selected.dayId]: {
          ...dayCells,
          [selected.slotId]: {
            ...oldCell,
            price,
            custom: price !== basePrice,
          },
        },
      };
    });

    alert("Selected cell price updated.");
  }

  function toggleSelectedBlock() {
    setCells((previous) => {
      const dayCells = previous[selected.dayId] ?? {};
      const oldCell = dayCells[selected.slotId] ??
        defaultCell(selectedSlot);

      return {
        ...previous,
        [selected.dayId]: {
          ...dayCells,
          [selected.slotId]: {
            ...oldCell,
            blocked: !oldCell.blocked,
          },
        },
      };
    });
  }

  function toggleCellBlock(dayId: string, slotId: string) {
    const slot = slots.find((item) => item.id === slotId);
    if (!slot) return;

    setCells((previous) => {
      const dayCells = previous[dayId] ?? {};
      const oldCell = dayCells[slotId] ?? defaultCell(slot);

      return {
        ...previous,
        [dayId]: {
          ...dayCells,
          [slotId]: {
            ...oldCell,
            blocked: !oldCell.blocked,
          },
        },
      };
    });
  }

  function moveWindow(amount: number) {
    setWindowStart((previous) => {
      const next = new Date(previous);
      next.setDate(next.getDate() + amount);

      const today = startOfDay(new Date());

      return next < today ? today : next;
    });
  }

  const previousDisabled =
    windowStart.getTime() <= startOfDay(new Date()).getTime();

  const selectedCell = getCell(selected.dayId, selectedSlot);

  return (
    <main className="gamespot-pricing-page">
      <div className="pricing-page-heading">
        <div className="pricing-title-mark">
          <h1>Time Slots &amp; Pricing</h1>
          <p>Manage availability and pricing for your turf</p>
        </div>
      </div>

      <div className="pricing-workspace">

        {/* LEFT: Calendar and Bulk Update */}
        <section className="pricing-calendar-panel">

          <div className="pricing-toolbar">
            <div className="pricing-tabs">
              <button
                type="button"
                className={activeTab === "calendar" ? "active" : ""}
                onClick={() => setActiveTab("calendar")}
              >
                Calendar View
              </button>


            </div>

            <div className="pricing-month-control">
              <button
                type="button"
                disabled={previousDisabled}
                onClick={() => moveWindow(-7)}
              >
                <ChevronLeft size={20} />
              </button>

              <CalendarDays size={20} />
              <strong>{monthLabel}</strong>

              <button
                type="button"
                onClick={() => moveWindow(7)}
              >
                <ChevronRight size={20} />
              </button>
            </div>
          </div>

          {activeTab === "calendar" ? (
            <div className="pricing-grid-scroll">
              <table className="pricing-grid">
                <thead>
                  <tr>
                    <th className="pricing-time-heading">Time Slot</th>

                    {calendarDays.map((day) => (
                      <th key={day.id}>{day.label}</th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {slots.map((slot) => (
                    <tr key={slot.id}>
                      <th className="pricing-time-label">
                        {slot.label}
                      </th>

                      {calendarDays.map((day) => {
                        const cell = getCell(day.id, slot);

                        const isSelected =
                          selected.dayId === day.id &&
                          selected.slotId === slot.id;

                        const cellClass = cell.blocked
                          ? "blocked"
                          : cell.custom
                            ? "custom"
                            : cell.price >= 1000
                              ? "premium"
                              : "available";

                        return (
                          <td key={`${day.id}-${slot.id}`}>
                            <div
                              className={`pricing-cell ${cellClass} ${isSelected ? "selected" : ""
                                }`}
                            >
                              <button
                                type="button"
                                className="pricing-cell-main"
                                onClick={() =>
                                  chooseCell(day.id, slot.id)
                                }
                              >
                                {cell.blocked
                                  ? "Blocked"
                                  : `₹${cell.price.toLocaleString("en-IN")}`}
                              </button>

                              <button
                                type="button"
                                className="pricing-cell-block"
                                title={
                                  cell.blocked
                                    ? "Unblock slot"
                                    : "Block slot"
                                }
                                onClick={() => {
                                  chooseCell(day.id, slot.id);
                                  toggleCellBlock(day.id, slot.id);
                                }}
                              >
                                {cell.blocked ? (
                                  <CircleCheck size={15} />
                                ) : (
                                  <Ban size={15} />
                                )}
                              </button>

                              {isSelected && (
                                <span className="pricing-selected-pencil">
                                  <Pencil size={13} />
                                </span>
                              )}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="pricing-bulk-view">
              <h2>Bulk Update Pricing</h2>
              <p>
                Update one time slot across all seven displayed dates.
              </p>

              <label>Time Slot</label>

              <select
                value={globalSlotId}
                onChange={(event) => {
                  const id = event.target.value;
                  setGlobalSlotId(id);

                  const slot = slots.find((item) => item.id === id);
                  if (slot) setGlobalPrice(String(slot.price));
                }}
              >
                {slots.map((slot) => (
                  <option key={slot.id} value={slot.id}>
                    {slot.label}
                  </option>
                ))}
              </select>

              <label>New Price (₹)</label>

              <input
                type="number"
                min="0"
                value={globalPrice}
                onChange={(event) => setGlobalPrice(event.target.value)}
              />

              <button
                type="button"
                className="pricing-primary-button"
                onClick={updateAllDates}
              >
                <RefreshCw size={17} />
                Update All Dates
              </button>
            </div>
          )}

          <div className="pricing-legend">
            <span>
              <i className="legend-available" />
              Available
            </span>

            <span>
              <i className="legend-custom" />
              Custom Price
            </span>

            <span>
              <i className="legend-blocked" />
              Blocked
            </span>
          </div>
        </section>

        {/* RIGHT: Editing panels */}
        <aside className="pricing-edit-sidebar">

          <section className="pricing-side-card">
            <div className="pricing-side-title">
              <h2>Edit Time Slot (All Dates)</h2>
              <Info size={17} />
            </div>

            <label>Time Slot</label>

            <select
              value={globalSlotId}
              onChange={(event) => {
                const id = event.target.value;
                setGlobalSlotId(id);

                const slot = slots.find((item) => item.id === id);
                if (slot) setGlobalPrice(String(slot.price));
              }}
            >
              {slots.map((slot) => (
                <option key={slot.id} value={slot.id}>
                  {slot.label}
                </option>
              ))}
            </select>

            <label>Price (₹)</label>

            <input
              type="number"
              min="0"
              value={globalPrice}
              onChange={(event) => setGlobalPrice(event.target.value)}
            />

            <button
              type="button"
              className="pricing-primary-button"
              onClick={updateAllDates}
            >
              <RefreshCw size={17} />
              Update for All Dates
            </button>
          </section>

          <section className="pricing-side-card">
            <h2>Edit Selected Cell</h2>

            <label>Date &amp; Time</label>

            <div className="pricing-selected-value">
              <CalendarDays size={19} />
              <span>
                {selectedDay?.fullLabel ?? selected.dayId}
                {" • "}
                {selectedSlot.label}
              </span>
            </div>

            <label>Price (₹)</label>

            <input
              type="number"
              min="0"
              value={cellPrice}
              onChange={(event) => setCellPrice(event.target.value)}
            />

            <div className="pricing-cell-actions">
              <button
                type="button"
                className="pricing-update-cell"
                onClick={updateSelectedCell}
              >
                <CircleCheck size={17} />
                Update Price
              </button>

              <button
                type="button"
                className="pricing-block-cell"
                onClick={toggleSelectedBlock}
              >
                {selectedCell.blocked ? (
                  <CircleCheck size={17} />
                ) : (
                  <Ban size={17} />
                )}

                {selectedCell.blocked
                  ? "Unblock Slot"
                  : "Block Slot"}
              </button>
            </div>
          </section>
        </aside>
      </div>
    </main>
  );
}