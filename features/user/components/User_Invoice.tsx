
"use client";

import { useRouter } from "next/navigation";
import { Check, CalendarDays, Clock3, MapPin, Trophy, CreditCard, ArrowRight } from "lucide-react";
import "../user.css";

export default function Invoice() {
  const router = useRouter();

  // Replace these sample values with the confirmed booking data.
  const booking = {
    id: "GSB123456",
    venue: "Apex Arena — Koramangala",
    date: "Thu, 14 Nov 2024",
    time: "5:00 PM – 6:00 PM",
    sport: "Football",
    totalPaid: 800,
  };

  return (
    <main className="invoice-page">
      <div className="invoice-card">
        <div className="invoice-success-icon">
          <Check size={38} strokeWidth={3} />
        </div>

        <h1>Booking Confirmed!</h1>
        <p className="invoice-subtitle">
          Your turf has been successfully booked.
        </p>

        <section className="invoice-details">
          <div className="invoice-row">
            <span><CreditCard size={16} /> Booking ID</span>
            <strong className="invoice-highlight">{booking.id}</strong>
          </div>

          <div className="invoice-row">
            <span><MapPin size={16} /> Venue</span>
            <strong>{booking.venue}</strong>
          </div>

          <div className="invoice-row">
            <span><CalendarDays size={16} /> Date</span>
            <strong>{booking.date}</strong>
          </div>

          <div className="invoice-row">
            <span><Clock3 size={16} /> Time</span>
            <strong>{booking.time}</strong>
          </div>

          <div className="invoice-row">
            <span><Trophy size={16} /> Sport</span>
            <strong>{booking.sport}</strong>
          </div>

          <div className="invoice-row">
            <span><CreditCard size={16} /> Total Paid</span>
            <strong className="invoice-amount">
              ₹{booking.totalPaid.toLocaleString("en-IN")}
            </strong>
            <span className="invoice-paid">✓ Paid</span>
          </div>
        </section>

        <div className="invoice-actions">
          <button
            type="button"
            className="invoice-secondary-button"
            onClick={() => router.push("/bookings")}
          >
            View My Bookings
          </button>

          <button
            type="button"
            className="invoice-primary-button"
            onClick={() => router.push("/dashboard")}
          >
            Book Another Turf <ArrowRight size={18} />
          </button>
        </div>
      </div>
    </main>
  );
}
