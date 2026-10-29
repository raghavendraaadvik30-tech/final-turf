
"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Clock3,
  MapPin,
  Users,
  CircleDollarSign,
  Info,
} from "lucide-react";

import User_Payment, {
  type PaymentDetails,
} from "./User_Payment";

import "../user.css";

function BookingDetailsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const date = searchParams.get("date") ?? "";
  const time = searchParams.get("time") ?? "";
  const venue =
    searchParams.get("venue") ?? "Selected Turf";

  const [paymentType, setPaymentType] = useState<"advance" | "full">(
    "advance",
  );
  const [termsAccepted, setTermsAccepted] = useState(true);
  const [showPayment, setShowPayment] = useState(false);

  // Replace with the actual price returned by your venue API.
  const totalAmount = Number(searchParams.get("amount")) || 800;

  const paymentAmount =
    paymentType === "advance"
      ? Math.round(totalAmount * 0.25)
      : totalAmount;

  const formattedDate = date
    ? new Date(`${date}T12:00:00`).toLocaleDateString("en-IN", {
      weekday: "short",
      day: "2-digit",
      month: "short",
      year: "numeric",
    })
    : "Date not selected";

  const payment: PaymentDetails = {
    venue,
    date,
    time,
    amount: paymentAmount,
    paymentType,
  };

  function handlePayNow() {
    if (!date || !time) {
      alert("Please select a booking date and time first.");
      router.push("/bookings");
      return;
    }

    if (!termsAccepted) {
      alert("Please accept the booking terms and conditions.");
      return;
    }

    setShowPayment(true);
  }

  return (
    <main className="booking-details-page">
      <div className="booking-details-container">
        <button
          type="button"
          className="booking-details-back"
          onClick={() => router.push("/bookings")}
        >
          <ArrowLeft size={16} />
          Back
        </button>

        <header className="booking-details-heading">
          <h1>COMPLETE YOUR BOOKING</h1>
          <p>
            Review your booking details and choose a payment amount.
          </p>
        </header>

        <div className="booking-details-layout">
          {/* Booking summary */}
          <section className="booking-details-card booking-summary-card">
            <h2>Booking Summary</h2>

            <div className="booking-summary-venue">
              <img
                src="https://images.unsplash.com/photo-1522778119026-d647f0596c20?auto=format&fit=crop&w=400&q=80"
                alt="Turf venue"
              />

              <div>
                <h3>{venue}</h3>
                <p>
                  <MapPin size={14} />
                  Bangalore
                </p>
              </div>
            </div>

            <div className="booking-summary-row">
              <span>
                <CalendarDays size={15} />
                Date
              </span>
              <strong>{formattedDate}</strong>
            </div>

            <div className="booking-summary-row">
              <span>
                <Clock3 size={15} />
                Time
              </span>
              <strong>{time || "Not selected"} (1 hour)</strong>
            </div>

            <div className="booking-summary-row">
              <span>
                <CircleDollarSign size={15} />
                Sport
              </span>
              <strong>
                {searchParams.get("sport") ?? "Football"}
              </strong>
            </div>

            <div className="booking-summary-row">
              <span>
                <Users size={15} />
                Players
              </span>
              <strong>
                {searchParams.get("players") ?? "5-a-side"}
              </strong>
            </div>

            <div className="booking-summary-total">
              <strong>Total Amount</strong>
              <strong>
                ₹{totalAmount.toLocaleString("en-IN")}
              </strong>
            </div>
          </section>

          {/* Payment options */}
          <section className="booking-details-card booking-payment-card">
            <h2>Choose Payment Amount</h2>

            <div className="booking-payment-options">
              <button
                type="button"
                className={`booking-payment-option ${paymentType === "advance" ? "is-selected" : ""
                  }`}
                aria-pressed={paymentType === "advance"}
                onClick={() => setPaymentType("advance")}
              >
                <span className="booking-payment-radio">
                  {paymentType === "advance" && <span />}
                </span>

                <span className="booking-payment-option-text">
                  <span>25% Advance</span>
                  <strong>
                    ₹{Math.round(totalAmount * 0.25).toLocaleString("en-IN")}
                  </strong>
                </span>
              </button>

              <button
                type="button"
                className={`booking-payment-option ${paymentType === "full" ? "is-selected" : ""
                  }`}
                aria-pressed={paymentType === "full"}
                onClick={() => setPaymentType("full")}
              >
                <span className="booking-payment-radio">
                  {paymentType === "full" && <span />}
                </span>

                <span className="booking-payment-option-text">
                  <span>100% Full Payment</span>
                  <strong>
                    ₹{totalAmount.toLocaleString("en-IN")}
                  </strong>
                </span>
              </button>
            </div>

            <p className="booking-payment-note">
              <Info size={15} />
              {paymentType === "advance"
                ? "Pay 25% now to confirm your booking. You can pay the remaining amount later."
                : "Pay the full amount now to complete your booking payment."}
            </p>

            <label className="booking-terms">
              <input
                type="checkbox"
                checked={termsAccepted}
                onChange={(event) =>
                  setTermsAccepted(event.target.checked)
                }
              />
              <span>
                I agree to the booking terms and conditions.
              </span>
            </label>

            <button
              type="button"
              className="booking-pay-button"
              disabled={!termsAccepted || !date || !time}
              onClick={handlePayNow}
            >
              Pay Now ₹{paymentAmount.toLocaleString("en-IN")}
              <ArrowRight size={18} />
            </button>
          </section>
        </div>
      </div>

      {showPayment && (
        <User_Payment
          payment={payment}
          onClose={() => setShowPayment(false)}
        />
      )}
    </main>
  );
}

export default function User_BookingDetails() {
  return (
    <Suspense
      fallback={
        <main className="booking-details-page">
          <p>Loading booking details...</p>
        </main>
      }
    >
      <BookingDetailsContent />
    </Suspense>
  );
}
