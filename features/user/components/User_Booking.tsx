
"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock3,
} from "lucide-react";

import "../user.css";

const timeGroups = [
  {
    label: "Morning",
    times: ["6:00 AM", "7:00 AM", "8:00 AM"],
  },
  {
    label: "Afternoon",
    times: ["12:00 PM", "1:00 PM", "2:00 PM", "3:00 PM"],
  },
  {
    label: "Evening",
    times: [
      "5:00 PM",
      "6:00 PM",
      "7:00 PM",
      "8:00 PM",
      "9:00 PM",
      "10:00 PM",
    ],
  },
];

const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function formatSelectedDate(date: Date) {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export default function User_Booking() {
  const router = useRouter();

  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [selectedTime, setSelectedTime] = useState("5:00 PM");
  const [visibleMonth, setVisibleMonth] = useState<Date | null>(null);

  useEffect(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    setSelectedDate(today);
    setVisibleMonth(
      new Date(today.getFullYear(), today.getMonth(), 1),
    );
  }, []);

  const calendarDays = useMemo(() => {
    if (!visibleMonth) return [];

    const year = visibleMonth.getFullYear();
    const month = visibleMonth.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    return [
      ...Array.from({ length: firstWeekday }, () => null),
      ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
    ];
  }, [visibleMonth]);

  if (!selectedDate || !visibleMonth) {
    return (
      <main className="user-booking-page">
        <div className="user-booking-container">
          <p>Loading available dates...</p>
        </div>
      </main>
    );
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const currentMonth: Date = visibleMonth;
  const currentDate: Date = selectedDate;

  const monthLabel = visibleMonth.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  function changeMonth(amount: number) {
    setVisibleMonth(
      (current) =>
        current
          ? new Date(
            current.getFullYear(),
            current.getMonth() + amount,
            1,
          )
          : null,
    );
  }

  function selectDay(day: number) {
    const date = new Date(
      currentMonth.getFullYear(),
      currentMonth.getMonth(),
      day,
    );

    date.setHours(0, 0, 0, 0);

    if (date < today) return;

    setSelectedDate(date);
  }

  function continueBooking() {
    if (!selectedTime) return;

    const date = [
      currentDate.getFullYear(),
      String(currentDate.getMonth() + 1).padStart(2, "0"),
      String(currentDate.getDate()).padStart(2, "0"),
    ].join("-");

    const params = new URLSearchParams({
      date,
      time: selectedTime,
      venue: "Apex Arena — Koramangala",
    });

    router.push(`/bookings/details?${params.toString()}`);
  }

  return (
    <main className="user-booking-page">
      <div className="user-booking-container">
        <button
          type="button"
          className="user-booking-back"
          onClick={() => router.push("/dashboard")}
        >
          <ArrowLeft size={17} />
          Back to Dashboard
        </button>

        <div className="user-booking-heading">
          <h1>Select Date &amp; Time</h1>
          <p>Apex Arena — Koramangala</p>
        </div>

        <div className="user-booking-layout">
          <section className="user-booking-panel">
            <div className="user-booking-panel-heading">
              <CalendarDays size={19} />
              <h2>Select Date</h2>
            </div>

            <div className="user-booking-calendar-header">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => changeMonth(-1)}
                disabled={
                  visibleMonth.getFullYear() === today.getFullYear() &&
                  visibleMonth.getMonth() === today.getMonth()
                }
              >
                <ChevronLeft size={21} />
              </button>

              <span>{monthLabel}</span>

              <button
                type="button"
                aria-label="Next month"
                onClick={() => changeMonth(1)}
              >
                <ChevronRight size={21} />
              </button>
            </div>

            <div className="user-booking-calendar">
              {weekdays.map((day) => (
                <div
                  className="user-booking-weekday"
                  key={day}
                >
                  {day}
                </div>
              ))}

              {calendarDays.map((day, index) => {
                if (day === null) {
                  return (
                    <div
                      className="user-booking-calendar-empty"
                      key={`empty-${index}`}
                    />
                  );
                }

                const date = new Date(
                  visibleMonth.getFullYear(),
                  visibleMonth.getMonth(),
                  day,
                );
                date.setHours(0, 0, 0, 0);

                const isSelected =
                  date.getTime() === selectedDate.getTime();
                const isPast = date < today;

                return (
                  <button
                    type="button"
                    key={`${visibleMonth.getFullYear()}-${visibleMonth.getMonth()}-${day}`}
                    className={[
                      "user-booking-calendar-day",
                      isSelected ? "is-selected" : "",
                      isPast ? "is-past" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    disabled={isPast}
                    aria-pressed={isSelected}
                    onClick={() => selectDay(day)}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="user-booking-panel user-booking-slots-panel">
            <div className="user-booking-panel-heading">
              <Clock3 size={19} />
              <h2>Available Slots</h2>
            </div>

            <p className="user-booking-selected-date">
              {formatSelectedDate(selectedDate)}
            </p>

            <div className="user-booking-time-groups">
              {timeGroups.map((group) => (
                <div
                  className="user-booking-time-group"
                  key={group.label}
                >
                  <h3>{group.label}</h3>

                  <div className="user-booking-time-options">
                    {group.times.map((time) => (
                      <button
                        type="button"
                        key={time}
                        className={[
                          "user-booking-time-slot",
                          selectedTime === time ? "is-selected" : "",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                        aria-pressed={selectedTime === time}
                        onClick={() => setSelectedTime(time)}
                      >
                        {time}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              className="user-booking-continue"
              disabled={!selectedTime}
              onClick={continueBooking}
            >
              Continue <ArrowRight size={18} />
            </button>
          </section>
        </div>
      </div>
    </main>
  );
}
