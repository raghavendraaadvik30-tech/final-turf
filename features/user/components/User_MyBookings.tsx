"use client";

import { useEffect, useState, useCallback } from "react";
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
  AlertCircle,
  Hash,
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
  paymentStatus: "Advance Paid" | "Pending" | "Paid" | "Rejected" | "Refunded";
  bookingStatus: "Pending" | "Confirmed" | "Completed" | "Cancelled";
  isPast?: boolean;
  totalAmount: number;
  amountPaid: number;
  balanceAmount: number;
  utrNumber?: string | null;
};

type FilterType = "All" | "Pending" | "Confirmed" | "Completed" | "Cancelled";

export default function User_MyBookings() {
  const router = useRouter();

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<FilterType>("All");

  const [showCancelForm, setShowCancelForm] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);

  const loadBookings = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      // The API caps limit at 100, so read every page
      const allBookings: any[] = [];
      let page = 1;
      let totalPages = 1;
      do {
        const res = await fetch(`/api/bookings/my-bookings?limit=100&page=${page}`, { cache: "no-store" });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json?.success) {
          throw new Error(json?.message || "Failed to load bookings");
        }
        if (Array.isArray(json?.data?.bookings)) allBookings.push(...json.data.bookings);
        totalPages = Number(json?.data?.pagination?.total_pages ?? 1) || 1;
        page += 1;
      } while (page <= totalPages && page <= 50);

      // "Today" in IST, the turf's timezone, regardless of the device clock zone
      const todayIst = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date());

      {
        const list: Booking[] = allBookings.map((b: any) => {
          const courtName =
            b.court_name ||
            (b.court_type === "court1"
              ? "Court 1 (Single Court)"
              : b.court_type === "court2"
              ? "Court 2 (Single Court)"
              : "Combined Court");

          const rawDate = b.booking_date?.slice(0, 10) || "";
          const isPast = Boolean(rawDate) && rawDate < todayIst;
          let bStatus: "Pending" | "Confirmed" | "Completed" | "Cancelled" =
            b.booking_status || "Pending";

          if (b.booking_status === "Cancelled") {
            bStatus = "Cancelled";
          } else if (
            b.booking_status === "Completed" ||
            (isPast && b.booking_status === "Confirmed")
          ) {
            bStatus = "Completed";
          } else if (b.booking_status === "Confirmed") {
            bStatus = "Confirmed";
          } else {
            bStatus = "Pending";
          }

          const total = Number(b.total_amount || 0);
          const paid = Number(b.amount_paid || 0);
          const balance = Number(b.balance_amount ?? Math.max(0, total - paid));

          return {
            id: String(b.booking_id),
            sport: b.sport_name?.toLowerCase().includes("cricket")
              ? "Cricket"
              : "Football",
            date: rawDate,
            startTime: b.start_time?.slice(0, 5) || "",
            endTime: b.end_time?.slice(0, 5) || "",
            court: courtName,
            paymentStatus: b.payment_status || "Pending",
            bookingStatus: bStatus,
            isPast,
            totalAmount: total,
            amountPaid: paid,
            balanceAmount: balance,
            utrNumber: b.utr_number,
          };
        });
        setBookings(list);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load bookings");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const filteredBookings =
    activeFilter === "All"
      ? bookings
      : bookings.filter(
          (booking) => booking.bookingStatus === activeFilter,
        );

  function formatDate(date: string) {
    if (!date) return "N/A";
    return new Date(`${date}T12:00:00`).toLocaleDateString("en-IN", {
      weekday: "short",
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }

  const filters: FilterType[] = [
    "All",
    "Pending",
    "Confirmed",
    "Completed",
    "Cancelled",
  ];

  return (
    <main className="my-bookings-page">
      <div className="my-bookings-container">
        <div className="my-bookings-heading">
          <div>
            <h1>My Bookings</h1>
            <p>Track and manage your real-time turf reservations.</p>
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
              {filter === "Pending" && <Clock3 size={19} />}
              {filter === "Confirmed" && <CheckCircle2 size={19} />}
              {filter === "Completed" && <CheckCircle2 size={19} />}
              {filter === "Cancelled" && <CircleX size={19} />}

              {filter} (
              {filter === "All"
                ? bookings.length
                : bookings.filter(
                    (booking) => booking.bookingStatus === filter,
                  ).length}
              )
            </button>
          ))}
        </div>

        <div className="my-bookings-list">
          {loading ? (
            <div style={{ textAlign: "center", padding: "40px 10px", color: "#64748b" }}>
              Loading...
            </div>
          ) : error ? (
            <div className="my-bookings-empty">
              <AlertCircle size={35} color="#dc2626" />
              <h2>Unable to load bookings</h2>
              <p>{error}</p>
              <button
                type="button"
                onClick={loadBookings}
                className="my-booking-invoice-btn"
                style={{ marginTop: 12 }}
              >
                Retry
              </button>
            </div>
          ) : filteredBookings.length === 0 ? (
            <div className="my-bookings-empty">
              <Ticket size={35} />
              <h2>No bookings found</h2>
              <p>Your reservations will appear here.</p>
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
                    <small style={{ display: "block", color: "#64748b", fontWeight: 600 }}>
                      Booking #{booking.id}
                    </small>
                    {booking.utrNumber && (
                      <small style={{ display: "block", color: "#0f172a", fontSize: 11, fontWeight: 700 }}>
                        UTR: {booking.utrNumber}
                      </small>
                    )}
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
                    Paid: ₹{booking.amountPaid.toLocaleString("en-IN")} / Total: ₹
                    {booking.totalAmount.toLocaleString("en-IN")}
                  </small>
                  {booking.balanceAmount > 0 && (
                    <small style={{ color: "#d97706", fontWeight: 700 }}>
                      Balance Due: ₹{booking.balanceAmount.toLocaleString("en-IN")}
                    </small>
                  )}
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

                  {booking.bookingStatus === "Cancelled" ? (
                    <span className="booking-status cancelled">
                      ⊗ Cancelled
                    </span>
                  ) : booking.bookingStatus === "Completed" ? (
                    <span className="booking-status completed">
                      ✓ Completed
                    </span>
                  ) : booking.isPast ? (
                    <span className="booking-status pending">
                      ⏳ Not Verified
                    </span>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      <span
                        className={`booking-status ${
                          booking.bookingStatus === "Confirmed" ? "confirmed" : "pending"
                        }`}
                      >
                        {booking.bookingStatus === "Confirmed"
                          ? "✓ Confirmed"
                          : "⏳ Pending Verification"}
                      </span>
                      <button
                        type="button"
                        className="my-booking-cancel-btn"
                        onClick={() => {
                          setSelectedBooking(booking);
                          setShowCancelForm(true);
                        }}
                      >
                        <CircleX size={15} />
                        Cancel
                      </button>
                    </div>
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
          onCancelled={loadBookings}
        />
      )}
    </main>
  );
}
