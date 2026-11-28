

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

const allCourts: {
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
    times: [
      "6:00 AM",
      "7:00 AM",
      "8:00 AM",
      "9:00 AM",
      "10:00 AM",
      "11:00 AM",
    ],
  },
  {
    label: "Afternoon",
    times: [
      "12:00 PM",
      "1:00 PM",
      "2:00 PM",
      "3:00 PM",
      "4:00 PM",
    ],
  },
  {
    label: "Evening",
    times: [
      "5:00 PM",
      "6:00 PM",
      "7:00 PM",
      "8:00 PM",
      "9:00 PM",
    ],
  },
];

function formatTimeTo24h(timeStr: string): string {
  const parts = timeStr.trim().split(" ");
  const timePart = parts[0];
  const period = parts[1];
  const [rawH, rawM] = timePart.split(":");
  let h = parseInt(rawH, 10);
  if (period?.toUpperCase() === "PM" && h !== 12) h += 12;
  if (period?.toUpperCase() === "AM" && h === 12) h = 0;
  return `${String(h).padStart(2, "0")}:${rawM || "00"}`;
}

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

  const [selectedCourt, setSelectedCourt] = useState<Court>("combined");

  const [selectedSport, setSelectedSport] = useState<Sport>("Football");

  const [selectedTimes, setSelectedTimes] = useState<string[]>([]);

  const [phoneNumber, setPhoneNumber] = useState("");
  const [dbSlots, setDbSlots] = useState<any[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotsError, setSlotsError] = useState<string | null>(null);
  const [closedDates, setClosedDates] = useState<{ date: string; title: string }[]>([]);
  const [isDateClosed, setIsDateClosed] = useState(false);
  const [closureReason, setClosureReason] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  // Load public closures on mount
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/public/closures", { cache: "no-store" });
        const json = await res.json().catch(() => ({}));
        if (active && res.ok && json?.data?.closures) {
          setClosedDates(
            json.data.closures.map((c: any) => ({
              date: c.closure_date,
              title: c.title || c.closure_type || "Closed",
            }))
          );
        }
      } catch {
        // Non-blocking: slot check below still enforces closures per selected date
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedDate) return;
    let active = true;
    (async () => {
      try {
        setSlotsLoading(true);
        setSlotsError(null);
        const dateStr = dateKey(selectedDate);
        const res = await fetch(`/api/public/slots?date=${dateStr}`, {
          cache: "no-store",
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json?.success) {
          throw new Error(json?.message || "Failed to load available slots");
        }
        if (active) {
          if (json?.data?.is_closed) {
            setIsDateClosed(true);
            setClosureReason(json.data.closure_reason || "Maintenance / Closed");
            setDbSlots([]);
            setSelectedTimes([]);
          } else {
            setIsDateClosed(false);
            setClosureReason("");
            setDbSlots(json?.data?.slots || []);
          }
        }
      } catch (err) {
        if (active) {
          setSlotsError(
            err instanceof Error ? err.message : "Failed to load available slots"
          );
          setDbSlots([]);
        }
      } finally {
        if (active) setSlotsLoading(false);
      }
    })();

    const onFocus = () => setReloadTick((t) => t + 1);
    window.addEventListener("focus", onFocus);

    return () => {
      active = false;
      window.removeEventListener("focus", onFocus);
    };
  }, [selectedDate, reloadTick]);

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

  // Football: Show only Combined Court. Cricket: Show Court 1, Court 2, Combined Court.
  const availableCourts = useMemo(() => {
    if (selectedSport.toLowerCase() === "football") {
      return allCourts.filter((c) => c.id === "combined");
    }
    return allCourts;
  }, [selectedSport]);

  // If user switches to Football and current court is not combined, auto-switch to combined
  useEffect(() => {
    if (selectedSport.toLowerCase() === "football" && selectedCourt !== "combined") {
      setSelectedCourt("combined");
      setSelectedTimes([]);
    }
  }, [selectedSport, selectedCourt]);

  if (!isLoaded || !today || !selectedDate || !visibleMonth || !maxDate) {

    return (

      <main className="booking-selection-page">

        <div className="booking-selection-container">

          <p>Loading...</p>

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

  function getSlotInfo(time: string): {
    status: SlotStatus;
    price: number | null;
    isBlocked: boolean;
    isUnconfigured: boolean;
  } {
    if (isDateClosed) {
      return { status: "unavailable", price: null, isBlocked: true, isUnconfigured: false };
    }

    const time24 = formatTimeTo24h(time);

    const courtSlot = dbSlots.find(
      (s) =>
        s.sport_name?.toLowerCase() === selectedSport.toLowerCase() &&
        s.court_type === selectedCourt &&
        s.start_time.slice(0, 5) === time24
    );

    // Cross-court and cross-sport booking checks on the single physical turf
    const isCombinedBooked = dbSlots.some(
      (s) =>
        s.court_type === "combined" &&
        s.start_time.slice(0, 5) === time24 &&
        Boolean(s.is_booked)
    );

    const isCourt1Booked = dbSlots.some(
      (s) =>
        s.court_type === "court1" &&
        s.start_time.slice(0, 5) === time24 &&
        Boolean(s.is_booked)
    );

    const isCourt2Booked = dbSlots.some(
      (s) =>
        s.court_type === "court2" &&
        s.start_time.slice(0, 5) === time24 &&
        Boolean(s.is_booked)
    );

    // Admin block checks across courts
    const isCombinedBlocked = dbSlots.some(
      (s) =>
        s.court_type === "combined" &&
        s.start_time.slice(0, 5) === time24 &&
        Boolean(s.is_blocked)
    );

    const isCourt1Blocked = dbSlots.some(
      (s) =>
        s.court_type === "court1" &&
        s.start_time.slice(0, 5) === time24 &&
        Boolean(s.is_blocked)
    );

    const isCourt2Blocked = dbSlots.some(
      (s) =>
        s.court_type === "court2" &&
        s.start_time.slice(0, 5) === time24 &&
        Boolean(s.is_blocked)
    );

    if (!courtSlot) {
      return { status: "unavailable", price: null, isBlocked: false, isUnconfigured: true };
    }

    // 1. Direct booking checks on selected court:
    if (selectedCourt === "combined" && isCombinedBooked) {
      return { status: "booked", price: courtSlot.amount, isBlocked: false, isUnconfigured: false };
    }
    if (selectedCourt === "court1" && isCourt1Booked) {
      return { status: "booked", price: courtSlot.amount, isBlocked: false, isUnconfigured: false };
    }
    if (selectedCourt === "court2" && isCourt2Booked) {
      return { status: "booked", price: courtSlot.amount, isBlocked: false, isUnconfigured: false };
    }

    // 2. Physical court conflict rules:
    // When Combined Court is booked -> Court 1 and Court 2 become UNAVAILABLE.
    if ((selectedCourt === "court1" || selectedCourt === "court2") && isCombinedBooked) {
      return { status: "unavailable", price: null, isBlocked: false, isUnconfigured: false };
    }

    // When Court 1 or Court 2 is booked -> Combined Court becomes UNAVAILABLE.
    if (selectedCourt === "combined" && (isCourt1Booked || isCourt2Booked)) {
      return { status: "unavailable", price: null, isBlocked: false, isUnconfigured: false };
    }

    // Slots whose start time has already passed (IST, computed by the server)
    if (courtSlot.is_past) {
      return { status: "unavailable", price: null, isBlocked: false, isUnconfigured: false };
    }

    // 3. Admin block checks:
    if (courtSlot.is_blocked) {
      return { status: "unavailable", price: null, isBlocked: true, isUnconfigured: false };
    }
    if ((selectedCourt === "court1" || selectedCourt === "court2") && isCombinedBlocked) {
      return { status: "unavailable", price: null, isBlocked: true, isUnconfigured: false };
    }
    if (selectedCourt === "combined" && (isCourt1Blocked || isCourt2Blocked)) {
      return { status: "unavailable", price: null, isBlocked: true, isUnconfigured: false };
    }

    // 4. Configured price check:
    // If no price set in admin (null, undefined, 0) -> Unconfigured!
    const slotPrice =
      courtSlot.amount !== null &&
      courtSlot.amount !== undefined &&
      Number.isFinite(Number(courtSlot.amount)) &&
      Number(courtSlot.amount) > 0
        ? Number(courtSlot.amount)
        : null;

    if (slotPrice === null) {
      return { status: "unavailable", price: null, isBlocked: false, isUnconfigured: true };
    }

    return {
      status: "available",
      price: slotPrice,
      isBlocked: false,
      isUnconfigured: false,
    };
  }

  function getSlotStatus(time: string): SlotStatus {
    return getSlotInfo(time).status;
  }

  function handleCourtChange(court: Court) {
    setSelectedCourt(court);
    setSelectedTimes([]);
  }

  function handleSportChange(sport: Sport) {
    setSelectedSport(sport);
    setSelectedTimes([]);
    if (sport === "Football") {
      setSelectedCourt("combined");
    }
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

      // Normalize "+91 98765 43210" / "919876543210" to the 10 digits the API expects
      phone: (() => {
        const digits = phoneNumber.replace(/\D/g, "");
        return digits.length === 12 && digits.startsWith("91")
          ? digits.slice(2)
          : digits;
      })(),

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

                const dateKeyStr = dateKey(date);
                const matchingClosure = closedDates.find((c) => c.date === dateKeyStr);
                const isBlockedDate = Boolean(matchingClosure);
                const isAvailable = isWithinBookingWindow(date) && !isBlockedDate;

                return (
                  <button
                    type="button"
                    key={`${currentMonth.getFullYear()}-${currentMonth.getMonth()}-${day}`}
                    className={[
                      "booking-calendar-day",
                      isSelected ? "selected" : "",
                      !isAvailable ? "disabled-day" : "",
                      isBlockedDate ? "blocked-day" : "",
                    ].join(" ")}
                    disabled={!isWithinBookingWindow(date)}
                    onClick={() => selectDay(day)}
                    aria-pressed={isSelected}
                    title={matchingClosure ? `Blocked: ${matchingClosure.title}` : undefined}
                  >
                    {day}
                    {isBlockedDate && (
                      <span
                        style={{
                          display: "block",
                          fontSize: 9,
                          color: "#be123c",
                          fontWeight: 700,
                          lineHeight: 1,
                          marginTop: 1,
                        }}
                      >
                        Closed
                      </span>
                    )}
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
              {availableCourts.map((court) => (
                <button
                  type="button"
                  key={court.id}
                  className={`booking-court-option ${
                    selectedCourt === court.id ? "selected" : ""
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

                <span
                  className="booking-phone-prefix"
                  style={{
                    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
                    fontWeight: 400,
                    fontSize: 16,
                    fontStyle: "normal",
                    fontVariantNumeric: "normal",
                  }}
                >
                  +91
                </span>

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
                  style={{
                    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
                    fontWeight: 400,
                    fontSize: 16,
                    fontStyle: "normal",
                    fontVariantNumeric: "normal",
                  }}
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
                {allCourts.find((court) => court.id === selectedCourt)?.title}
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
                <i
                  style={{
                    display: "inline-block",
                    width: 10,
                    height: 10,
                    borderRadius: "50%",
                    background: "#e11d48",
                    marginRight: 6,
                  }}
                />{" "}
                Blocked
              </span>
              <span>
                <i className="unavailable-dot" /> Unconfigured (--)
              </span>
            </div>

            {isDateClosed && (
              <div
                style={{
                  background: "#fff1f2",
                  border: "1px solid #fecdd3",
                  color: "#be123c",
                  padding: "14px 18px",
                  borderRadius: 12,
                  marginBottom: 20,
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                }}
              >
                <span style={{ fontSize: 22 }}>⚠️</span>
                <div>
                  <div style={{ fontWeight: 800, fontSize: 14 }}>Date Blocked / Closed by Admin</div>
                  <div style={{ fontSize: 12, opacity: 0.9 }}>
                    Reason: {closureReason}. All slots on this date are unavailable for online booking.
                  </div>
                </div>
              </div>
            )}

            {slotsLoading && dbSlots.length === 0 ? (
              <div style={{ padding: "24px 0", textAlign: "center", color: "#64748b", fontWeight: 600 }}>
                Loading...
              </div>
            ) : slotsError ? (
              <div
                style={{
                  background: "#fef2f2",
                  border: "1px solid #fecaca",
                  color: "#991b1b",
                  padding: "14px 16px",
                  borderRadius: 12,
                  marginBottom: 16,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                }}
              >
                <span style={{ fontSize: 13, fontWeight: 600 }}>{slotsError}</span>
                <button
                  type="button"
                  onClick={() => setReloadTick((t) => t + 1)}
                  style={{
                    border: "none",
                    background: "#dc2626",
                    color: "#fff",
                    borderRadius: 8,
                    padding: "6px 12px",
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  Retry
                </button>
              </div>
            ) : (
            timeGroups.map((group) => (

              <div className="booking-time-group" key={group.label}>

                <h3>{group.label}</h3>

                <div className="booking-time-options">

                  {group.times.map((time) => {
                    const { status, price, isBlocked, isUnconfigured } = getSlotInfo(time);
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
                          isBlocked ? "slot-blocked" : "",
                        ].join(" ")}
                        onClick={() => toggleTimeSelection(time)}
                        aria-pressed={isSelected}
                        title={
                          isBlocked
                            ? "This slot has been blocked by the admin."
                            : isUnconfigured
                            ? "Pricing not configured yet by admin for this slot."
                            : status === "booked"
                            ? "This slot has already been booked."
                            : status === "unavailable"
                            ? "This court is unavailable due to an active booking on a conflicting court."
                            : undefined
                        }
                      >
                        <strong>{time}</strong>
                        {price !== null && status === "available" && (
                          <span style={{ fontSize: 11, fontWeight: 700, color: "var(--green)" }}>
                            ₹{price}
                          </span>
                        )}
                        {status === "booked" && <small>Booked</small>}
                        {!isBlocked && !isUnconfigured && status === "unavailable" && (
                          <small style={{ color: "#64748b", fontWeight: 600 }}>Unavailable</small>
                        )}
                        {isBlocked && (
                          <small style={{ color: "#e11d48", fontWeight: 700 }}>
                            Blocked
                          </small>
                        )}
                        {isUnconfigured && status !== "booked" && !isBlocked && (
                          <small style={{ color: "#94a3b8" }}>--</small>
                        )}
                      </button>
                    );
                  })}

                </div>

              </div>

            ))
            )}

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
