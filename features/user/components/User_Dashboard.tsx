

"use client";

import { useEffect, useMemo, useState } from "react";

import { useRouter } from "next/navigation";

import { useUser } from "@clerk/nextjs";

import {

  CalendarDays,

  ChevronLeft,

  ChevronRight,

  Clock3,

  Goal,

  CircleDot,

  Phone,

} from "lucide-react";

import "../user.css";

type Court = "court1" | "court2" | "combined";

type Sport = "Football" | "Cricket";

type SlotStatus = "available" | "booked" | "unavailable";

const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const courts: {

  id: Court;

  title: string;

  subtitle: string;

}[] = [

    { id: "court1", title: "Court 1", subtitle: "Single Court" },

    { id: "court2", title: "Court 2", subtitle: "Single Court" },

    { id: "combined", title: "Combined", subtitle: "Court 1 + Court 2" },

  ];

const timeGroups = [

  {

    label: "Morning",

    times: ["6:00 AM", "7:00 AM", "8:00 AM", "9:00 AM"],

  },

  {

    label: "Afternoon",

    times: ["12:00 PM", "1:00 PM", "2:00 PM", "3:00 PM"],

  },

  {

    label: "Evening",

    times: ["5:00 PM", "6:00 PM", "7:00 PM", "8:00 PM", "9:00 PM"],

  },

];

// Demo data. Replace with your database availability later.

const bookedSlots: Record<Court, string[]> = {

  court1: ["7:00 AM", "2:00 PM", "7:00 PM"],

  court2: ["8:00 AM", "1:00 PM", "6:00 PM"],

  combined: [],

};

function getDateOnly(date: Date): Date {

  return new Date(date.getFullYear(), date.getMonth(), date.getDate());

}

function dateKey(date: Date): string {

  const year = date.getFullYear();

  const month = String(date.getMonth() + 1).padStart(2, "0");

  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;

}

function formatSelectedDate(date: Date): string {

  return new Intl.DateTimeFormat("en-IN", {

    weekday: "short",

    day: "2-digit",

    month: "short",

    year: "numeric",

  }).format(date);

}

export default function User_Booking() {

  const router = useRouter();

  const { user, isLoaded } = useUser();

  const playerName =

    user?.fullName ||

    user?.firstName ||

    user?.username ||

    "Player";

  const [today, setToday] = useState<Date | null>(null);

  const [selectedDate, setSelectedDate] = useState<Date | null>(null);

  const [visibleMonth, setVisibleMonth] = useState<Date | null>(null);

  const [selectedCourt, setSelectedCourt] = useState<Court>("court1");

  const [selectedSport, setSelectedSport] = useState<Sport>("Football");

  const [selectedTimes, setSelectedTimes] = useState<string[]>([]);

  const [phoneNumber, setPhoneNumber] = useState("");

  // Initialize the calendar using the current date.

  useEffect(() => {

    const current = getDateOnly(new Date());

    setToday(current);

    setSelectedDate(current);

    setVisibleMonth(

      new Date(current.getFullYear(), current.getMonth(), 1)

    );

  }, []);

  // The user can book today and the following six days.

  const maxDate = useMemo(() => {

    if (!today) return null;

    const lastDate = new Date(today);

    lastDate.setDate(lastDate.getDate() + 6);

    return lastDate;

  }, [today]);

  const calendarDays = useMemo(() => {

    if (!visibleMonth) return [];

    const year = visibleMonth.getFullYear();

    const month = visibleMonth.getMonth();

    const firstDay = new Date(year, month, 1).getDay();

    const totalDays = new Date(year, month + 1, 0).getDate();

    return [

      ...Array.from({ length: firstDay }, () => null),

      ...Array.from({ length: totalDays }, (_, index) => index + 1),

    ];

  }, [visibleMonth]);

  if (!isLoaded || !today || !selectedDate || !visibleMonth || !maxDate) {

    return (

      <main className="booking-selection-page">

        <div className="booking-selection-container">

          <p>Loading your booking details...</p>

        </div>

      </main>

    );

  }

  const bookingToday = today;

  const bookingMaxDate = maxDate;

  const bookingSelectedDate = selectedDate;

  const currentMonth = visibleMonth;

  function isWithinBookingWindow(date: Date): boolean {

    const selected = getDateOnly(date);

    return (

      selected >= bookingToday &&

      selected <= bookingMaxDate

    );

  }

  function changeMonth(amount: number) {

    setVisibleMonth((current) => {

      if (!current) return null;

      const nextMonth = new Date(

        current.getFullYear(),

        current.getMonth() + amount,

        1

      );

      const firstAllowedMonth = new Date(

        bookingToday.getFullYear(),

        bookingToday.getMonth(),

        1

      );

      const lastAllowedMonth = new Date(

        bookingMaxDate.getFullYear(),

        bookingMaxDate.getMonth(),

        1

      );

      if (

        nextMonth < firstAllowedMonth ||

        nextMonth > lastAllowedMonth

      ) {

        return current;

      }

      return nextMonth;

    });

  }

  function selectDay(day: number) {

    const date = new Date(

      currentMonth.getFullYear(),

      currentMonth.getMonth(),

      day

    );

    if (!isWithinBookingWindow(date)) return;

    setSelectedDate(date);

    setSelectedTimes([]);

  }

  function getSlotStatus(time: string): SlotStatus {

    // Example unavailable slot.

    if (time === "9:00 AM" && selectedCourt === "combined") {

      return "unavailable";

    }

    const court1Booked = bookedSlots.court1.includes(time);

    const court2Booked = bookedSlots.court2.includes(time);

    const combinedBooked = bookedSlots.combined.includes(time);

    // A combined booking blocks both individual courts.

    if (

      (selectedCourt === "court1" ||

        selectedCourt === "court2") &&

      combinedBooked

    ) {

      return "booked";

    }

    if (selectedCourt === "court1" && court1Booked) {

      return "booked";

    }

    if (selectedCourt === "court2" && court2Booked) {

      return "booked";

    }

    // Combined court requires both individual courts to be free.

    if (

      selectedCourt === "combined" &&

      (court1Booked || court2Booked || combinedBooked)

    ) {

      return "booked";

    }

    return "available";

  }

  function handleCourtChange(court: Court) {

    setSelectedCourt(court);

    setSelectedTimes([]);

  }

  function handleSportChange(sport: Sport) {

    setSelectedSport(sport);

    setSelectedTimes([]);

  }

  function handlePhoneChange(value: string) {

    // Allow digits, spaces, + and hyphens.

    const cleaned = value.replace(/[^\d+\s-]/g, "");

    setPhoneNumber(cleaned);

  }

  function isValidPhoneNumber(value: string): boolean {

    const digits = value.replace(/\D/g, "");

    // Accept 10-digit Indian mobile numbers or 91 + 10 digits.

    return (

      /^[6-9]\d{9}$/.test(digits) ||

      /^91[6-9]\d{9}$/.test(digits)

    );

  }

  function toggleTimeSelection(time: string) {
    setSelectedTimes((current) =>
      current.includes(time)
        ? current.filter((selected) => selected !== time)
        : [...current, time].sort((a, b) => {
          const toMinutes = (value: string) => {
            const [clock, period] = value.split(" ");
            let [hours, minutes] = clock.split(":").map(Number);
            if (period === "PM" && hours !== 12) hours += 12;
            if (period === "AM" && hours === 12) hours = 0;
            return hours * 60 + minutes;
          };
          return toMinutes(a) - toMinutes(b);
        })
    );
  }

  function handleContinue() {
    if (selectedTimes.length === 0) {
      alert("Please select at least one available time slot.");
      return;
    }

    if (!phoneNumber.trim()) {

      alert("Please enter your phone number.");

      return;

    }

    if (!isValidPhoneNumber(phoneNumber)) {

      alert("Please enter a valid 10-digit Indian mobile number.");

      return;

    }

    const params = new URLSearchParams({

      date: dateKey(bookingSelectedDate),

      court: selectedCourt,

      sport: selectedSport,

      time: selectedTimes.join(","),
      times: selectedTimes.join(","),

      phone: phoneNumber.trim(),

      venue: "GameSpot - Davanagere",

    });

    router.push(`/bookings/details?${params.toString()}`);

  }

  const monthLabel = currentMonth.toLocaleDateString("en-IN", {

    month: "long",

    year: "numeric",

  });

  const previousMonthDisabled =

    currentMonth.getFullYear() === bookingToday.getFullYear() &&

    currentMonth.getMonth() === bookingToday.getMonth();

  const nextMonthDisabled =

    currentMonth.getFullYear() === bookingMaxDate.getFullYear() &&

    currentMonth.getMonth() === bookingMaxDate.getMonth();

  return (

    <main className="booking-selection-page">

      <div className="booking-selection-container">

        {/* Dynamic Welcome Banner */}

        <section className="user-dashboard__header">

          <h1 className="user-dashboard__welcome-title">

            WELCOME BACK,{" "}

            <span>{playerName.toUpperCase()}</span>

          </h1>

        </section>

        <header className="booking-selection-heading">

          <h1>Select Date &amp; Time</h1>

          <p>Select your date, court, sport and available time slot.</p>

        </header>

        <div className="booking-selection-grid">

          {/* DATE CALENDAR */}

          <section className="booking-panel calendar-panel">

            <div className="booking-panel-title">

              <CalendarDays />

              <h2>Select Date</h2>

            </div>

            <div className="booking-calendar-header">

              <button

                type="button"

                disabled={previousMonthDisabled}

                onClick={() => changeMonth(-1)}

                aria-label="Previous month"

              >

                <ChevronLeft />

              </button>

              <strong>{monthLabel}</strong>

              <button

                type="button"

                disabled={nextMonthDisabled}

                onClick={() => changeMonth(1)}

                aria-label="Next month"

              >

                <ChevronRight />

              </button>

            </div>

            <div className="booking-calendar-grid">

              {weekdays.map((day) => (

                <div className="booking-weekday" key={day}>

                  {day}

                </div>

              ))}

              {calendarDays.map((day, index) => {

                if (day === null) {

                  return (

                    <div

                      className="booking-empty-day"

                      key={`empty-${index}`}

                    />

                  );

                }

                const date = new Date(

                  currentMonth.getFullYear(),

                  currentMonth.getMonth(),

                  day

                );

                const isSelected =

                  dateKey(date) === dateKey(bookingSelectedDate);

                const isAvailable = isWithinBookingWindow(date);

                return (

                  <button

                    type="button"

                    key={`${currentMonth.getFullYear()}-${currentMonth.getMonth()}-${day}`}

                    className={[

                      "booking-calendar-day",

                      isSelected ? "selected" : "",

                      !isAvailable ? "disabled-day" : "",

                    ].join(" ")}

                    disabled={!isAvailable}

                    onClick={() => selectDay(day)}

                    aria-pressed={isSelected}

                  >

                    {day}

                  </button>

                );

              })}

            </div>

            <p className="booking-calendar-note">

              <CircleDot size={14} />

              Booking available for the next 7 days only.

            </p>

          </section>

          {/* COURT, SPORT, PHONE AND TIME SLOTS */}

          <section className="booking-panel availability-panel">

            {/* Select Court */}

            <div className="booking-panel-title">

              <Goal />

              <h2>Select Court</h2>

            </div>

            <div className="booking-court-options">

              {courts.map((court) => (

                <button

                  type="button"

                  key={court.id}

                  className={`booking-court-option ${selectedCourt === court.id ? "selected" : ""

                    }`}

                  onClick={() => handleCourtChange(court.id)}

                  aria-pressed={selectedCourt === court.id}

                >

                  <CircleDot size={17} />

                  <Goal size={24} />

                  <strong>{court.title}</strong>

                  <span>{court.subtitle}</span>

                </button>

              ))}

            </div>

            <div className="booking-section-divider" />

            {/* Select Sport */}

            <div className="booking-panel-title">

              <CircleDot />

              <h2>Select Sport</h2>

            </div>

            <div className="booking-sport-options">

              {(["Football", "Cricket"] as Sport[]).map((sport) => (

                <button

                  type="button"

                  key={sport}

                  className={`booking-sport-option ${selectedSport === sport ? "selected" : ""

                    }`}

                  onClick={() => handleSportChange(sport)}

                  aria-pressed={selectedSport === sport}

                >

                  <CircleDot size={18} />

                  <strong>{sport}</strong>

                </button>

              ))}

            </div>

            <div className="booking-section-divider" />

            {/* Phone Number */}

            <div className="booking-panel-title">

              <Phone />

              <h2>Contact Number</h2>

            </div>

            <div className="booking-phone-field">

              <label htmlFor="booking-phone">

                Phone Number <span>\*</span>

              </label>

              <div className="booking-phone-input-wrapper">

                <Phone size={18} />

                <span className="booking-phone-prefix">+91</span>

                <input

                  id="booking-phone"

                  type="tel"

                  inputMode="numeric"

                  autoComplete="tel"

                  placeholder="Enter your 10-digit mobile number"

                  value={phoneNumber}

                  onChange={(event) =>

                    handlePhoneChange(event.target.value)

                  }

                  maxLength={14}

                  aria-label="Phone number"

                />

              </div>

              <small>

                Enter the number we can use to contact you about your booking.

              </small>

            </div>

            <div className="booking-section-divider" />

            {/* Available Time Slots */}

            <div className="booking-panel-title">

              <Clock3 />

              <h2>

                Available Time Slots -{" "}

                {courts.find((court) => court.id === selectedCourt)?.title}

              </h2>

            </div>

            <p className="booking-multi-select-hint">
              Select one or more available time slots. Tap a selected slot again to remove it.
            </p>

            <div className="booking-slot-legend">

              <span>

                <i className="available-dot" /> Available

              </span>

              <span>

                <i className="booked-dot" /> Booked

              </span>

              <span>

                <i className="unavailable-dot" /> Not Available

              </span>

            </div>

            {timeGroups.map((group) => (

              <div className="booking-time-group" key={group.label}>

                <h3>{group.label}</h3>

                <div className="booking-time-options">

                  {group.times.map((time) => {

                    const status = getSlotStatus(time);

                    const isSelected = selectedTimes.includes(time);

                    return (

                      <button

                        type="button"

                        key={time}

                        disabled={status !== "available"}

                        className={[

                          "booking-time-slot",

                          status,

                          isSelected ? "selected" : "",

                        ].join(" ")}

                        onClick={() => toggleTimeSelection(time)}

                        aria-pressed={isSelected}

                      >

                        <strong>{time}</strong>

                        {status === "booked" && (

                          <small>Booked</small>

                        )}

                        {status === "unavailable" && (

                          <small>Unavailable</small>

                        )}

                      </button>

                    );

                  })}

                </div>

              </div>

            ))}

            {/* Continue */}

            <div className="booking-selection-summary" aria-live="polite">
              <span>
                {selectedTimes.length === 0
                  ? "No time slots selected"
                  : `${selectedTimes.length} time slot${selectedTimes.length === 1 ? "" : "s"} selected`}
              </span>
              {selectedTimes.length > 0 && (
                <strong>{selectedTimes.join(" • ")}</strong>
              )}
            </div>

            <button
              type="button"
              className="booking-continue-button"
              disabled={selectedTimes.length === 0 || !phoneNumber.trim()}
              onClick={handleContinue}
            >
              Continue <ChevronRight size={19} />
            </button>

          </section>

        </div>

      </div>

    </main>

  );

}
