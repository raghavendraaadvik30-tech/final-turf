
"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Clock3,
  MapPin,
  Phone,
  Goal,
  CircleDot,
  Info,
} from "lucide-react";

import User_Payment, { type PaymentDetails } from "./User_Payment";
import "../user.css";

function BookingDetailsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Booking information from the previous booking screen
  const date = searchParams.get("date") ?? "";
  const court = searchParams.get("court") ?? "court1";
  const sport = searchParams.get("sport") ?? "Football";
  const venue = searchParams.get("venue") ?? "GameSpot - Davanagere";

  // Read multiple selected time slots.
  // Supports both comma-separated and repeated times parameters.
  const rawTimes = searchParams.getAll("times");

  const selectedTimes = (
    rawTimes.length > 0
      ? rawTimes
      : [searchParams.get("time") ?? ""]
  )
    .flatMap((value) => value.split(","))
    .map((value) => value.trim())
    .filter(Boolean);

  const totalHours = selectedTimes.length;
  const time = selectedTimes[0] ?? "";

  const [phone, setPhone] = useState(
    searchParams.get("phone") ?? ""
  );

  const [paymentType, setPaymentType] = useState<"advance" | "full">(
    "advance"
  );

  const [termsAccepted, setTermsAccepted] = useState(false);
  const [showPayment, setShowPayment] = useState(false);

  // Restore agreement after returning from the Terms page
  useEffect(() => {
    const accepted =
      sessionStorage.getItem("gamespot_terms_accepted") === "true";

    setTermsAccepted(accepted);
  }, []);

  // Dynamic booking price
  const pricePerSlot = 800;

  const totalAmount = totalHours * pricePerSlot;

  const advanceAmount = Math.round(totalAmount * 0.25);

  const remainingAmount = totalAmount - advanceAmount;

  // Calculate payment according to selected payment type
  const paymentAmount =
    paymentType === "advance"
      ? advanceAmount
      : totalAmount;

  const courtLabel =
    court === "court1"
      ? "Court 1 (Single Court)"
      : court === "court2"
        ? "Court 2 (Single Court)"
        : "Combined (Court 1 + Court 2)";

  const formattedDate = date
    ? new Date(`${date}T12:00:00`).toLocaleDateString("en-IN", {
      weekday: "short",
      day: "2-digit",
      month: "short",
      year: "numeric",
    })
    : "Date not selected";

  // Keep complete booking information when opening Terms
  function openTerms() {
    const query = searchParams.toString();

    const returnTo = `/bookings/details${query ? `?${query}` : ""}`;

    sessionStorage.setItem("gamespot_terms_return", returnTo);

    router.push(`/terms?returnTo=${encodeURIComponent(returnTo)}`);
  }

  function handleTermsChange(checked: boolean) {
    setTermsAccepted(checked);

    if (checked) {
      sessionStorage.setItem("gamespot_terms_accepted", "true");
    } else {
      sessionStorage.removeItem("gamespot_terms_accepted");
    }
  }

  function handlePayNow() {
    if (!date || selectedTimes.length === 0 || !court || !sport) {
      alert("Booking details are incomplete. Please select your booking again.");
      router.push("/bookings");
      return;
    }

    if (!phone.trim()) {
      alert("Please enter your phone number.");
      return;
    }

    if (!/^[6-9]\d{9}$/.test(phone.trim())) {
      alert("Please enter a valid 10-digit Indian mobile number.");
      return;
    }

    if (!termsAccepted) {
      alert("Please read and accept the Terms & Conditions.");
      return;
    }

    const payment: PaymentDetails = {
      venue,
      date,
      time: selectedTimes.join(", "),
      amount: paymentAmount,
      paymentType,
    };

    // Open the existing payment component
    setShowPayment(true);
  }

  return (
    <main className="booking-details-page">
      <div className="booking-details-container">

        <button
          type="button"
          className="booking-details-back"
          onClick={() => router.push("/dashboard")}
        >
          <ArrowLeft size={17} />
          Back
        </button>

        <header className="booking-details-heading">
          <h1>COMPLETE YOUR BOOKING</h1>
          <p>
            Review your booking details and choose a payment amount.
          </p>
        </header>

        <div className="booking-details-landscape">

          {/* BOOKING SUMMARY */}
          <section className="booking-details-card booking-summary-card">
            <h2>Booking Summary</h2>

            <div className="booking-summary-venue">
              <img
                src="https://images.unsplash.com/photo-1522778119026-d647f0596c20?auto=format&fit=crop&w=400&q=80"
                alt="GameSpot turf"
              />

              <div>
                <h3>{venue}</h3>
                <p>
                  <MapPin size={14} />
                  Davanagere
                </p>
              </div>
            </div>

            <div className="booking-summary-row">
              <span>
                <CalendarDays size={16} />
                Date
              </span>
              <strong>{formattedDate}</strong>
            </div>

            <div className="booking-summary-row">
              <span>
                <Clock3 size={16} />
                Time
              </span>

              <strong>
                {selectedTimes.join(", ")}
                {" "}({totalHours} {totalHours === 1 ? "hour" : "hours"})
              </strong>
            </div>

            <div className="booking-summary-row">
              <span>
                <Goal size={16} />
                Court
              </span>
              <strong>{courtLabel}</strong>
            </div>

            <div className="booking-summary-row">
              <span>
                <CircleDot size={16} />
                Sport
              </span>
              <strong>{sport}</strong>
            </div>

            <div className="booking-summary-row booking-phone-row">
              <label htmlFor="booking-phone">
                <Phone size={16} />
                Phone Number
              </label>

              <input
                id="booking-phone"
                type="tel"
                value={phone}
                onChange={(event) =>
                  setPhone(
                    event.target.value.replace(/\D/g, "").slice(0, 10)
                  )
                }
                placeholder="Enter 10-digit mobile number"
                maxLength={10}
                inputMode="numeric"
              />
            </div>

            <div className="booking-summary-total">
              <strong>Total Amount</strong>
              <strong>
                ₹{totalAmount.toLocaleString("en-IN")}
              </strong>
            </div>

            <div className="booking-summary-row">
              <span>Advance Amount (25%)</span>
              <strong>
                ₹{advanceAmount.toLocaleString("en-IN")}
              </strong>
            </div>

            <div className="booking-summary-row">
              <span>Remaining Balance</span>
              <strong>
                ₹{remainingAmount.toLocaleString("en-IN")}
              </strong>
            </div>
          </section>

          {/* PAYMENT OPTIONS */}
          <section className="booking-details-card booking-payment-card">
            <h2>Choose Payment Amount</h2>

            <div className="booking-payment-options">

              <button
                type="button"
                className={`booking-payment-option ${paymentType === "advance" ? "selected" : ""
                  }`}
                onClick={() => setPaymentType("advance")}
              >
                <span className="booking-payment-radio">
                  {paymentType === "advance" && <span />}
                </span>

                <div>
                  <small>25% Advance</small>
                  <strong>
                    ₹{advanceAmount.toLocaleString("en-IN")}
                  </strong>
                </div>
              </button>

              <button
                type="button"
                className={`booking-payment-option ${paymentType === "full" ? "selected" : ""
                  }`}
                onClick={() => setPaymentType("full")}
              >
                <span className="booking-payment-radio">
                  {paymentType === "full" && <span />}
                </span>

                <div>
                  <small>100% Full Payment</small>
                  <strong>
                    ₹{totalAmount.toLocaleString("en-IN")}
                  </strong>
                </div>
              </button>

            </div>

            <p className="booking-payment-note">
              <Info size={16} />

              {paymentType === "advance"
                ? `Pay 25% now (₹${advanceAmount.toLocaleString("en-IN")}) to confirm your booking. Remaining ₹${remainingAmount.toLocaleString("en-IN")} can be paid later.`
                : "Pay the full amount now to complete your booking."}
            </p>

            <div className="booking-terms">
              <label>
                <input
                  type="checkbox"
                  checked={termsAccepted}
                  onChange={(event) =>
                    handleTermsChange(event.target.checked)
                  }
                />

                <span>
                  I agree to the Terms and Conditions.
                </span>
              </label>

              <br />

              <button
                type="button"
                className="booking-terms-link"
                onClick={openTerms}
              >
                Click to read Terms &amp; Conditions
              </button>
            </div>

            <button
              type="button"
              className="booking-pay-button"
              disabled={!termsAccepted || totalHours === 0}
              onClick={handlePayNow}
            >
              Pay Now ₹{paymentAmount.toLocaleString("en-IN")}
              <ArrowRight size={19} />
            </button>

          </section>
        </div>
      </div>

      {/* PAYMENT QR MODAL */}
      {showPayment && (
        <User_Payment
          payment={{
            venue,
            date,
            time: selectedTimes.join(", "),
            amount: paymentAmount,
            paymentType,
          }}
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
