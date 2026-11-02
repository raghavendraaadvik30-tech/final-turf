
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  Clock3,
  Trophy,
  CreditCard,
  CircleX,
  FileText,
  Ticket,
  CheckCircle2,
} from "lucide-react";

import User_CancellationForm from "./User_CancellationForm";
import "../user.css";

type Booking = {
  id: string;
  sport: "Football" | "Cricket";
  date: string;
  startTime: string;
  endTime: string;
  court: string;
  paymentStatus: "Advance Paid" | "Pending" | "Paid" | "Refunded";
  bookingStatus: "Upcoming" | "Completed" | "Cancelled";
  totalAmount: number;
  amountPaid: number;
};

const initialBookings: Booking[] = [
  {
    id: "GSB123456",
    sport: "Football",
    date: "2026-11-06",
    startTime: "7:00 PM",
    endTime: "8:00 PM",
    court: "Single Turf",
    paymentStatus: "Advance Paid",
    bookingStatus: "Upcoming",
    totalAmount: 800,
    amountPaid: 200,
  },
  {
    id: "GSB123457",
    sport: "Cricket",
    date: "2026-11-08",
    startTime: "5:00 PM",
    endTime: "6:00 PM",
    court: "Single Turf",
    paymentStatus: "Pending",
    bookingStatus: "Upcoming",
    totalAmount: 800,
    amountPaid: 0,
  },
  {
    id: "GSB123458",
    sport: "Football",
    date: "2026-10-18",
    startTime: "6:00 PM",
    endTime: "7:00 PM",
    court: "Single Turf",
    paymentStatus: "Paid",
    bookingStatus: "Completed",
    totalAmount: 800,
    amountPaid: 800,
  },
  {
    id: "GSB123459",
    sport: "Cricket",
    date: "2026-10-14",
    startTime: "8:00 PM",
    endTime: "9:00 PM",
    court: "Single Turf",
    paymentStatus: "Refunded",
    bookingStatus: "Cancelled",
    totalAmount: 800,
    amountPaid: 800,
  },
];

type FilterType = "All" | "Upcoming" | "Completed" | "Cancelled";

export default function User_MyBookings() {
  const router = useRouter();

  const [bookings] = useState<Booking[]>(initialBookings);
  const [activeFilter, setActiveFilter] = useState<FilterType>("All");

  const [showCancelForm, setShowCancelForm] = useState(false);
  const [selectedBooking, setSelectedBooking] =
    useState<Booking | null>(null);

  const filteredBookings =
    activeFilter === "All"
      ? bookings
      : bookings.filter(
        (booking) => booking.bookingStatus === activeFilter
      );

  function formatDate(date: string) {
    return new Date(`${date}T12:00:00`).toLocaleDateString("en-IN", {
      weekday: "short",
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }

  const filters: FilterType[] = [
    "All",
    "Upcoming",
    "Completed",
    "Cancelled",
  ];

  return (
    <main className="my-bookings-page">
      <div className="my-bookings-container">
        <div className="my-bookings-heading">
          <div>
            <h1>My Bookings</h1>
            <p>Track and manage all your turf bookings.</p>
          </div>
        </div>

        <div className="my-bookings-filters">
          {filters.map((filter) => (
            <button
              key={filter}
              type="button"
              className={activeFilter === filter ? "active" : ""}
              onClick={() => setActiveFilter(filter)}
            >
              {filter === "All" && <Ticket size={19} />}
              {filter === "Upcoming" && <Clock3 size={19} />}
              {filter === "Completed" && <CheckCircle2 size={19} />}
              {filter === "Cancelled" && <CircleX size={19} />}

              {filter} (
              {filter === "All"
                ? bookings.length
                : bookings.filter(
                  (booking) => booking.bookingStatus === filter
                ).length}
              )
            </button>
          ))}
        </div>

        <div className="my-bookings-list">
          {filteredBookings.length === 0 ? (
            <div className="my-bookings-empty">
              <Ticket size={35} />
              <h2>No bookings found</h2>
              <p>Your bookings will appear here.</p>
            </div>
          ) : (
            filteredBookings.map((booking) => (
              <article className="my-booking-card" key={booking.id}>
                <div className="my-booking-sport">
                  <span className="my-booking-sport-icon">
                    <Trophy size={29} />
                  </span>

                  <div>
                    <h3>{booking.sport}</h3>
                    <small>{booking.court}</small>
                    <small>ID: {booking.id}</small>
                  </div>
                </div>

                <div className="my-booking-info">
                  <span>
                    <CalendarDays size={19} />
                    Date
                  </span>
                  <strong>{formatDate(booking.date)}</strong>
                </div>

                <div className="my-booking-info">
                  <span>
                    <Clock3 size={19} />
                    Time
                  </span>
                  <strong>
                    {booking.startTime} – {booking.endTime}
                  </strong>
                  <small>(1 hour)</small>
                </div>

                <div className="my-booking-info">
                  <span>
                    <CreditCard size={19} />
                    Payment Status
                  </span>

                  <strong
                    className={`payment-status ${booking.paymentStatus
                      .toLowerCase()
                      .replaceAll(" ", "-")}`}
                  >
                    {booking.paymentStatus}
                  </strong>

                  <small>
                    ₹{booking.amountPaid.toLocaleString("en-IN")} of ₹
                    {booking.totalAmount.toLocaleString("en-IN")}
                  </small>
                </div>

                <div className="my-booking-actions">
                  <button
                    type="button"
                    className="my-booking-invoice-btn"
                    onClick={() =>
                      router.push(`/invoices/${booking.id}`)
                    }
                  >
                    <FileText size={17} />
                    Invoice
                  </button>

                  {booking.bookingStatus === "Upcoming" ? (
                    <button
                      type="button"
                      className="my-booking-cancel-btn"
                      onClick={() => {
                        setSelectedBooking(booking);
                        setShowCancelForm(true);
                      }}
                    >
                      <CircleX size={17} />
                      Cancel Booking
                    </button>
                  ) : (
                    <span
                      className={`booking-status ${booking.bookingStatus.toLowerCase()}`}
                    >
                      {booking.bookingStatus === "Completed"
                        ? "✓ Completed"
                        : "⊗ Cancelled"}
                    </span>
                  )}
                </div>
              </article>
            ))
          )}
        </div>
      </div>

      {/* Cancellation modal */}
      {showCancelForm && selectedBooking && (
        <User_CancellationForm
          booking={selectedBooking}
          onClose={() => {
            setShowCancelForm(false);
            setSelectedBooking(null);
          }}
        />
      )}
    </main>
  );
}
