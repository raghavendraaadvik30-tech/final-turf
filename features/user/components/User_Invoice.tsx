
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
} from "lucide-react";

import "../user.css";

type Booking = {
  id: string;
  sport: string;
  date: string;
  startTime: string;
  endTime: string;
  court: string;
  paymentStatus: string;
  bookingStatus: string;
  totalAmount: number;
  amountPaid: number;
};

type UserInvoiceProps = {
  bookingId?: string;
};

export default function User_Invoice({
  bookingId,
}: UserInvoiceProps) {
  const router = useRouter();

  const [booking, setBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!bookingId) {
      setLoading(false);
      return;
    }
    let active = true;
    (async () => {
      try {
        setLoading(true);
        const numericId = bookingId.replace(/\D/g, "") || bookingId;
        const res = await fetch(`/api/bookings/${numericId}`);
        const json = await res.json();
        if (active && json?.data) {
          const b = json.data;
          const courtName =
            b.court_type === "court1"
              ? "Court 1 (Single Court)"
              : b.court_type === "court2"
              ? "Court 2 (Single Court)"
              : "Combined Court";

          setBooking({
            id: String(b.booking_id),
            sport: b.sport_name?.toLowerCase().includes("cricket")
              ? "Cricket"
              : "Football",
            date: b.booking_date?.slice(0, 10) || "",
            startTime: b.start_time?.slice(0, 5) || "",
            endTime: b.end_time?.slice(0, 5) || "",
            court: courtName,
            paymentStatus: b.payment_status || "Paid",
            bookingStatus: b.booking_status || "Confirmed",
            totalAmount: Number(b.total_amount || 0),
            amountPaid: Number(b.amount_paid || 0),
          });
        }
      } catch (err) {
        console.error("Failed to load invoice booking", err);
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
        <div className="invoice-card">
          <h1>Loading invoice...</h1>
        </div>
      </main>
    );
  }

  if (!booking) {
    return (
      <main className="invoice-page">
        <div className="invoice-card">
          <h1>Invoice Not Found</h1>
          <p>We could not find a booking with ID {bookingId || "provided"}.</p>
          <button onClick={() => router.push("/my-bookings")}>
            Back to My Bookings
          </button>
        </div>
      </main>
    );
  }

  const remainingBalance = Math.max(
    0,
    booking.totalAmount - booking.amountPaid
  );

  const formatDate = new Date(
    `${booking.date}T12:00:00`
  ).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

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
              Booking ID: <strong>{booking.id}</strong>
            </span>
          </div>

          <div className="invoice-details">
            <div className="invoice-row">
              <span><MapPin /> Venue</span>
              <strong>GameSpot - Davanagere</strong>
            </div>

            <div className="invoice-row">
              <span><CalendarDays /> Booking Date</span>
              <strong>{formatDate}</strong>
            </div>

            <div className="invoice-row">
              <span><Clock3 /> Start Time</span>
              <strong>{booking.startTime}</strong>
            </div>

            <div className="invoice-row">
              <span><Clock3 /> End Time</span>
              <strong>{booking.endTime} (1 hour)</strong>
            </div>

            <div className="invoice-row">
              <span><Trophy /> Court</span>
              <strong>{booking.court}</strong>
            </div>

            <div className="invoice-row">
              <span><Trophy /> Sport</span>
              <strong>{booking.sport}</strong>
            </div>

            <div className="invoice-row">
              <span><Phone /> Customer Phone Number</span>
              <strong>Not provided</strong>
            </div>

            <div className="invoice-row">
              <span><CreditCard /> Payment Type</span>
              <strong>
                {booking.amountPaid === booking.totalAmount
                  ? "Full Payment"
                  : booking.amountPaid > 0
                    ? "25% Advance"
                    : "Payment Pending"}
              </strong>
            </div>

            <div className="invoice-row">
              <span><Coins /> Total Booking Amount</span>
              <strong className="invoice-amount">
                ₹{booking.totalAmount.toLocaleString("en-IN")}
              </strong>
            </div>

            <div className="invoice-row">
              <span><CreditCard /> Amount Paid</span>
              <strong className="invoice-amount">
                ₹{booking.amountPaid.toLocaleString("en-IN")}
              </strong>
            </div>

            <div className="invoice-row">
              <span><Coins /> Remaining Balance</span>
              <strong>
                ₹{remainingBalance.toLocaleString("en-IN")}
              </strong>
            </div>

            <div className="invoice-row">
              <span><CheckCircle2 /> Payment Status</span>
              <strong className="invoice-paid-status">
                {booking.paymentStatus}
              </strong>
            </div>

            <div className="invoice-row">
              <span>Booking Status</span>
              <strong>{booking.bookingStatus}</strong>
            </div>
          </div>

          <div className="invoice-footer">
            <p>Thank you for booking with GameSpot!</p>
            <button
              type="button"
              onClick={() => window.print()}
            >
              Print Invoice
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}
