
"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  Clock3,
  CreditCard,
  CircleCheck,
  CircleX,
  Ticket,
  CircleDollarSign,
  Trophy,
} from "lucide-react";
import "../user.css";

type BookingStatus = "Upcoming" | "Completed" | "Cancelled";
type PaymentStatus = "Advance Paid" | "Pending" | "Paid" | "Refunded";

type Booking = {
  id: string;
  sport: "Football" | "Cricket";
  date: string;
  time: string;
  paymentStatus: PaymentStatus;
  status: BookingStatus;
  amount: number;
  paid: number;
};

const initialBookings: Booking[] = [
  {
    id: "GSB123456",
    sport: "Football",
    date: "Sun, 26 Oct 2026",
    time: "7:00 PM – 8:00 PM",
    paymentStatus: "Advance Paid",
    status: "Upcoming",
    amount: 800,
    paid: 200,
  },
  {
    id: "GSB123457",
    sport: "Cricket",
    date: "Tue, 28 Oct 2026",
    time: "5:00 PM – 6:00 PM",
    paymentStatus: "Pending",
    status: "Upcoming",
    amount: 800,
    paid: 0,
  },
  {
    id: "GSB123458",
    sport: "Football",
    date: "Sat, 18 Oct 2026",
    time: "6:00 PM – 7:00 PM",
    paymentStatus: "Paid",
    status: "Completed",
    amount: 800,
    paid: 800,
  },
  {
    id: "GSB123459",
    sport: "Cricket",
    date: "Tue, 14 Oct 2026",
    time: "8:00 PM – 9:00 PM",
    paymentStatus: "Refunded",
    status: "Cancelled",
    amount: 800,
    paid: 800,
  },
];

type Filter = "All" | BookingStatus;

export default function User_MyBookings() {
  const router = useRouter();
  const [bookings, setBookings] = useState(initialBookings);
  const [activeFilter, setActiveFilter] = useState<Filter>("All");

  const counts = useMemo(
    () => ({
      All: bookings.length,
      Upcoming: bookings.filter((b) => b.status === "Upcoming").length,
      Completed: bookings.filter((b) => b.status === "Completed").length,
      Cancelled: bookings.filter((b) => b.status === "Cancelled").length,
    }),
    [bookings]
  );

  const filteredBookings = useMemo(
    () =>
      activeFilter === "All"
        ? bookings
        : bookings.filter((booking) => booking.status === activeFilter),
    [bookings, activeFilter]
  );

  function cancelBooking(id: string) {
    const confirmed = window.confirm(
      "Are you sure you want to cancel this booking?"
    );

    if (!confirmed) return;

    setBookings((current) =>
      current.map((booking) =>
        booking.id === id
          ? {
            ...booking,
            status: "Cancelled",
            paymentStatus: booking.paid > 0 ? "Refunded" : "Pending",
          }
          : booking
      )
    );
  }

  function paymentClass(status: PaymentStatus) {
    return `my-bookings-payment-status ${status
      .toLowerCase()
      .replaceAll(" ", "-")}`;
  }

  return (
    <main className="my-bookings-page">
      <div className="my-bookings-container">
        <header className="my-bookings-heading">
          <h1>My Bookings</h1>
          <p>Track and manage all your turf bookings.</p>
        </header>

        <div className="my-bookings-tabs" role="tablist" aria-label="Booking filters">
          {(
            [
              { label: "All", icon: Ticket },
              { label: "Upcoming", icon: Clock3 },
              { label: "Completed", icon: CircleCheck },
              { label: "Cancelled", icon: CircleX },
            ] as const
          ).map(({ label, icon: Icon }) => (
            <button
              key={label}
              type="button"
              role="tab"
              aria-selected={activeFilter === label}
              className={`my-bookings-tab ${activeFilter === label ? "active" : ""
                }`}
              onClick={() => setActiveFilter(label)}
            >
              <Icon size={20} />
              <span>{label} ({counts[label]})</span>
            </button>
          ))}
        </div>

        <section className="my-bookings-list" aria-label="Your bookings">
          {filteredBookings.map((booking) => {
            const isUpcoming = booking.status === "Upcoming";

            return (
              <article className="my-booking-row" key={booking.id}>
                <div className="my-booking-sport">
                  <div className="my-booking-sport-icon">
                    <Trophy size={27} />
                  </div>
                  <strong>{booking.sport}</strong>
                </div>

                <div className="my-booking-info">
                  <div className="my-booking-info-label">
                    <CalendarDays size={20} />
                    <span>Date</span>
                  </div>
                  <strong>{booking.date}</strong>
                </div>

                <div className="my-booking-info">
                  <div className="my-booking-info-label">
                    <Clock3 size={20} />
                    <span>Time</span>
                  </div>
                  <strong>{booking.time}</strong>
                  <small>(1 hour)</small>
                </div>

                <div className="my-booking-payment">
                  <div className="my-booking-info-label">
                    <CreditCard size={20} />
                    <span>Payment Status</span>
                  </div>

                  <span className={paymentClass(booking.paymentStatus)}>
                    {booking.paymentStatus}
                  </span>

                  <small>
                    {booking.paymentStatus === "Advance Paid"
                      ? `₹${booking.paid} of ₹${booking.amount}`
                      : `₹${booking.amount}`}
                  </small>
                </div>

                <div className="my-booking-action">
                  {isUpcoming ? (
                    <button
                      type="button"
                      className="my-booking-cancel"
                      onClick={() => cancelBooking(booking.id)}
                    >
                      <CircleX size={18} />
                      Cancel Booking
                    </button>
                  ) : (
                    <button
                      type="button"
                      className={`my-booking-status-button ${booking.status.toLowerCase()}`}
                      disabled
                    >
                      {booking.status === "Completed" ? (
                        <CircleCheck size={18} />
                      ) : (
                        <CircleX size={18} />
                      )}
                      {booking.status}
                    </button>
                  )}
                </div>
              </article>
            );
          })}

          {filteredBookings.length === 0 && (
            <div className="my-bookings-empty">
              <CircleDollarSign size={34} />
              <h2>No {activeFilter.toLowerCase()} bookings</h2>
              <p>Your bookings will appear here.</p>
              <button
                type="button"
                onClick={() => router.push("/dashboard")}
              >
                Book a Turf
              </button>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
