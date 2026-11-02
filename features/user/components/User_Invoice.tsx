
"use client";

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

const bookings: Booking[] = [
  {
    id: "GSB123456",
    sport: "Football",
    date: "2026-10-26",
    startTime: "7:00 PM",
    endTime: "8:00 PM",
    court: "Court 1 (Single Court)",
    paymentStatus: "Advance Paid",
    bookingStatus: "Upcoming",
    totalAmount: 800,
    amountPaid: 200,
  },
  {
    id: "GSB123457",
    sport: "Cricket",
    date: "2026-10-28",
    startTime: "5:00 PM",
    endTime: "6:00 PM",
    court: "Court 2 (Single Court)",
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
    court: "Combined Court",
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
    court: "Court 1 (Single Court)",
    paymentStatus: "Refunded",
    bookingStatus: "Cancelled",
    totalAmount: 800,
    amountPaid: 800,
  },
];

type UserInvoiceProps = {
  bookingId: string;
};

export default function User_Invoice({
  bookingId,
}: UserInvoiceProps) {
  const router = useRouter();

  const booking = bookings.find(
    (item) => item.id === bookingId
  );

  if (!booking) {
    return (
      <main className="invoice-page">
        <div className="invoice-card">
          <h1>Invoice Not Found</h1>
          <p>We could not find a booking with this ID.</p>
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
