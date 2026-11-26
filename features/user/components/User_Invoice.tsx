"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  Clock3,
  MapPin,
  Trophy,
  Phone,
  CreditCard,
  Coins,
  CheckCircle2,
  User,
  Hash,
  AlertCircle,
  Printer,
} from "lucide-react";

import "../user.css";

type Booking = {
  id: string;
  customerName: string;
  phoneNumber: string;
  sport: string;
  date: string;
  startTime: string;
  endTime: string;
  court: string;
  paymentType: "advance" | "full" | "pay_at_turf";
  paymentStatus: string;
  bookingStatus: string;
  totalAmount: number;
  amountPaid: number;
  utrNumber?: string | null;
};

type UserInvoiceProps = {
  bookingId?: string;
};

export default function User_Invoice({ bookingId }: UserInvoiceProps) {
  const router = useRouter();

  const [booking, setBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        setLoading(true);
        setError(null);

        let targetId = bookingId ? bookingId.replace(/\D/g, "") || bookingId : "";

        // If no bookingId provided (e.g. accessed via /invoices), find user's most recent booking
        if (!targetId) {
          const myRes = await fetch("/api/bookings/my-bookings?limit=1", { cache: "no-store" });
          const myJson = await myRes.json().catch(() => ({}));
          if (!myRes.ok || !myJson?.success) {
            throw new Error(myJson?.message || "Failed to load invoice");
          }
          if (myJson?.data?.bookings?.[0]?.booking_id) {
            targetId = String(myJson.data.bookings[0].booking_id);
          }
        }

        if (!targetId) {
          if (active) setLoading(false);
          return;
        }

        const res = await fetch(`/api/bookings/${targetId}`, { cache: "no-store" });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json?.success) {
          throw new Error(json?.message || "Failed to load invoice");
        }
        if (active && json?.data) {
          const b = json.data;
          const courtName =
            b.court_name ||
            (b.court_type === "court1"
              ? "Court 1 (Single Court)"
              : b.court_type === "court2"
              ? "Court 2 (Single Court)"
              : "Combined Court");

          setBooking({
            id: String(b.booking_id),
            customerName: b.user_name || "Customer",
            phoneNumber: b.phone_number || "Not provided",
            sport: b.sport_name?.toLowerCase().includes("cricket")
              ? "Cricket"
              : b.sport_name || "Football",
            date: b.booking_date?.slice(0, 10) || "",
            startTime: b.start_time?.slice(0, 5) || "",
            endTime: b.end_time?.slice(0, 5) || "",
            court: courtName,
            paymentType: b.payment_type || "full",
            paymentStatus: b.payment_status || "Pending",
            bookingStatus: b.booking_status || "Pending",
            totalAmount: Number(b.total_amount || 0),
            amountPaid: Number(b.amount_paid || 0),
            utrNumber: b.utr_number || null,
          });
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load invoice");
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [bookingId]);

  if (loading) {
    return (
      <main className="invoice-page">
        <div className="invoice-card" style={{ textAlign: "center", padding: "40px 20px" }}>
          <h1>Loading...</h1>
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="invoice-page">
        <div className="invoice-card" style={{ textAlign: "center", padding: "40px 20px" }}>
          <h1>Unable to load invoice</h1>
          <p style={{ color: "#dc2626", margin: "12px 0 20px" }}>{error}</p>
          <button
            type="button"
            className="booking-scan-dismiss"
            style={{ width: "auto", padding: "10px 20px" }}
            onClick={() => router.push("/my-bookings")}
          >
            Back to My Bookings
          </button>
        </div>
      </main>
    );
  }

  if (!booking) {
    return (
      <main className="invoice-page">
        <div className="invoice-card" style={{ textAlign: "center", padding: "40px 20px" }}>
          <h1>No Invoices Found</h1>
          <p style={{ color: "#64748b", margin: "12px 0 20px" }}>
            {bookingId
              ? `We could not find a booking with ID #${bookingId}.`
              : "You have not made any bookings yet."}
          </p>
          <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
            <button
              type="button"
              className="booking-pay-button"
              style={{ width: "auto", padding: "10px 20px" }}
              onClick={() => router.push("/dashboard")}
            >
              Book a Turf
            </button>
            <button
              type="button"
              className="booking-scan-dismiss"
              style={{ width: "auto", padding: "10px 20px" }}
              onClick={() => router.push("/my-bookings")}
            >
              Back to My Bookings
            </button>
          </div>
        </div>
      </main>
    );
  }

  const remainingBalance = Math.max(0, booking.totalAmount - booking.amountPaid);

  const formatDate = booking.date
    ? new Date(`${booking.date}T12:00:00`).toLocaleDateString("en-IN", {
        weekday: "short",
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "Date unavailable";

  const displayPaymentStatus =
    booking.paymentType === "pay_at_turf" && booking.paymentStatus === "Pending"
      ? "Payment Pending – Pay at Turf"
      : booking.paymentStatus;

  return (
    <main className="invoice-page">
      <div className="invoice-container">
        <button
          className="invoice-back"
          onClick={() => router.push("/my-bookings")}
        >
          <ArrowLeft size={18} />
          Back to My Bookings
        </button>

        <section className="invoice-card">
          <div className="invoice-title">
            <div>
              <h1>Booking Details (Invoice)</h1>
              <p>GameSpot - Davanagere</p>
            </div>

            <span>
              Booking ID: <strong>#{booking.id}</strong>
            </span>
          </div>

          <div className="invoice-details">
            <div className="invoice-row">
              <span>
                <MapPin size={16} /> Venue
              </span>
              <strong>GameSpot - Davanagere</strong>
            </div>

            <div className="invoice-row">
              <span>
                <User size={16} /> Customer Name
              </span>
              <strong>{booking.customerName}</strong>
            </div>

            <div className="invoice-row">
              <span>
                <Phone size={16} /> Customer Phone
              </span>
              <strong>{booking.phoneNumber}</strong>
            </div>

            <div className="invoice-row">
              <span>
                <CalendarDays size={16} /> Booking Date
              </span>
              <strong>{formatDate}</strong>
            </div>

            <div className="invoice-row">
              <span>
                <Clock3 size={16} /> Time Slot
              </span>
              <strong>
                {booking.startTime} – {booking.endTime} (1 hour)
              </strong>
            </div>

            <div className="invoice-row">
              <span>
                <Trophy size={16} /> Court
              </span>
              <strong>{booking.court}</strong>
            </div>

            <div className="invoice-row">
              <span>
                <Trophy size={16} /> Sport
              </span>
              <strong>{booking.sport}</strong>
            </div>

            <div className="invoice-row">
              <span>
                <CreditCard size={16} /> Payment Option
              </span>
              <strong>
                {booking.paymentType === "pay_at_turf"
                  ? "Pay at Turf (Venue Collection)"
                  : booking.paymentType === "advance"
                  ? "25% Advance Payment (UPI)"
                  : "100% Full Payment (UPI)"}
              </strong>
            </div>

            {booking.utrNumber && (
              <div className="invoice-row">
                <span>
                  <Hash size={16} /> UPI UTR Number
                </span>
                <strong style={{ fontFamily: "monospace", color: "#4f46e5" }}>
                  {booking.utrNumber}
                </strong>
              </div>
            )}

            <div className="invoice-row">
              <span>
                <Coins size={16} /> Total Booking Amount
              </span>
              <strong className="invoice-amount">
                ₹{booking.totalAmount.toLocaleString("en-IN")}
              </strong>
            </div>

            <div className="invoice-row">
              <span>
                <CreditCard size={16} /> Amount Paid
              </span>
              <strong
                className="invoice-amount"
                style={{
                  color: booking.amountPaid > 0 ? "#16a34a" : "#b45309",
                }}
              >
                ₹{booking.amountPaid.toLocaleString("en-IN")}
              </strong>
            </div>

            <div className="invoice-row">
              <span>
                <Coins size={16} /> Remaining Balance
              </span>
              <strong
                style={{
                  color: remainingBalance > 0 ? "#ea580c" : "#16a34a",
                }}
              >
                ₹{remainingBalance.toLocaleString("en-IN")}
              </strong>
            </div>

            <div className="invoice-row">
              <span>
                <CheckCircle2 size={16} /> Payment Status
              </span>
              <strong
                className="invoice-paid-status"
                style={{
                  color:
                    displayPaymentStatus === "Paid"
                      ? "#15803d"
                      : displayPaymentStatus === "Advance Paid"
                      ? "#3730a3"
                      : "#b45309",
                  background:
                    displayPaymentStatus === "Paid"
                      ? "#dcfce7"
                      : displayPaymentStatus === "Advance Paid"
                      ? "#e0e7ff"
                      : "#fef3c7",
                  padding: "4px 10px",
                  borderRadius: 14,
                  fontSize: 13,
                  fontWeight: 700,
                }}
              >
                {displayPaymentStatus}
              </strong>
            </div>

            <div className="invoice-row">
              <span>Booking Status</span>
              <strong
                style={{
                  color:
                    booking.bookingStatus === "Confirmed"
                      ? "#15803d"
                      : booking.bookingStatus === "Cancelled"
                      ? "#b91c1c"
                      : "#b45309",
                }}
              >
                {booking.bookingStatus}
              </strong>
            </div>
          </div>

          <div className="invoice-footer">
            <p>Thank you for booking with GameSpot!</p>
            <button type="button" onClick={() => window.print()}>
              <Printer size={16} style={{ display: "inline", verticalAlign: "middle", marginRight: 6 }} />
              Print Invoice
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}
