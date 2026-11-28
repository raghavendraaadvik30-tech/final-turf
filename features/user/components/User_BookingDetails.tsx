
"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useUser } from "@clerk/nextjs";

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

import User_Payment from "./User_Payment";
import "../user.css";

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

function BookingDetailsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useUser();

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

  const [paymentType, setPaymentType] = useState<"advance" | "full" | "pay_at_turf">(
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

  // Dynamic booking price fetched from court_time_slots / price rules
  const [pricePerSlot, setPricePerSlot] = useState<number | null>(null);
  const [slotDetails, setSlotDetails] = useState<any[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(true);
  const [slotsError, setSlotsError] = useState<string | null>(null);
  const [isDateClosed, setIsDateClosed] = useState(false);
  const [closureReason, setClosureReason] = useState("");

  useEffect(() => {
    if (!date) {
      setSlotsLoading(false);
      return;
    }
    let active = true;
    (async () => {
      try {
        setSlotsLoading(true);
        setSlotsError(null);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
          throw new Error("Invalid booking date. Please select your slots again.");
        }
        const res = await fetch(`/api/public/slots?date=${encodeURIComponent(date)}`, {
          cache: "no-store",
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json?.success) {
          throw new Error(json?.message || "Failed to load slot details");
        }
        if (active) {
          if (json?.data?.is_closed) {
            setIsDateClosed(true);
            setClosureReason(json.data.closure_reason || "Maintenance / Closed");
            setSlotDetails([]);
          } else {
            setIsDateClosed(false);
            setClosureReason("");
            const slots: any[] = json?.data?.slots ?? [];
            const matchingCourtSlots = slots.filter(
              (s) =>
                s.sport_name?.toLowerCase() === sport.toLowerCase() &&
                s.court_type === court
            );

            const matched = selectedTimes
              .map((t) => {
                const t24 = formatTimeTo24h(t);
                return matchingCourtSlots.find(
                  (s) => s.start_time.slice(0, 5) === t24
                );
              })
              .filter(Boolean);

            // Every selected hour must still exist and be bookable; otherwise the
            // user would be shown (and charged for) fewer hours than selected.
            const allBookable =
              matched.length === selectedTimes.length &&
              matched.every(
                (s: any) => s.is_available && Number(s.amount) > 0
              );

            if (!allBookable) {
              setSlotsError(
                "One or more selected slots are no longer available. Please re-select your slots."
              );
            }

            setSlotDetails(allBookable ? matched : []);

            if (matched.length > 0) {
              const avg = Math.round(
                matched.reduce(
                  (acc: number, s: any) => acc + Number(s.amount || 0),
                  0
                ) / matched.length
              );
              setPricePerSlot(avg);
            } else if (matchingCourtSlots.length > 0 && matchingCourtSlots[0].amount) {
              setPricePerSlot(Number(matchingCourtSlots[0].amount));
            } else {
              setPricePerSlot(null);
            }
          }
        }
      } catch (err) {
        if (active) {
          setSlotsError(
            err instanceof Error ? err.message : "Failed to load slot pricing"
          );
          setSlotDetails([]);
        }
      } finally {
        if (active) setSlotsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [date, court, sport, selectedTimes.join(",")]);

  const totalAmount = useMemo(() => {
    if (slotDetails.length > 0) {
      return slotDetails.reduce(
        (sum: number, s: any) => sum + Number(s.amount || 0),
        0
      );
    }
    return pricePerSlot !== null ? totalHours * pricePerSlot : 0;
  }, [slotDetails, totalHours, pricePerSlot]);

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
      router.push("/dashboard");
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

    if (slotsLoading) {
      return;
    }

    if (slotsError || slotDetails.length === 0 || totalAmount <= 0) {
      alert(slotsError || "Selected slots are no longer available. Please re-select your slots.");
      router.push("/dashboard");
      return;
    }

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
                style={{
                  fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
                  fontWeight: 400,
                  fontSize: 16,
                  fontStyle: "normal",
                  fontVariantNumeric: "normal",
                }}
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
            <h2>Choose Payment Option</h2>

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
                  <small>1. 25% Advance Payment</small>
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
                  <small>2. 100% Full Payment</small>
                  <strong>
                    ₹{totalAmount.toLocaleString("en-IN")}
                  </strong>
                </div>
              </button>

              <button
                type="button"
                className={`booking-payment-option ${paymentType === "pay_at_turf" ? "selected" : ""
                  }`}
                onClick={() => setPaymentType("pay_at_turf")}
              >
                <span className="booking-payment-radio">
                  {paymentType === "pay_at_turf" && <span />}
                </span>

                <div>
                  <small>3. Pay at Turf</small>
                  <strong>
                    Pay at Venue (₹{totalAmount.toLocaleString("en-IN")})
                  </strong>
                </div>
              </button>

            </div>

            <p className="booking-payment-note">
              <Info size={16} />

              {paymentType === "advance" &&
                `Pay 25% advance (₹${advanceAmount.toLocaleString("en-IN")}) now via UPI QR. Remaining ₹${remainingAmount.toLocaleString("en-IN")} will be collected at the turf venue.`}
              {paymentType === "full" &&
                `Pay 100% full amount (₹${totalAmount.toLocaleString("en-IN")}) now via UPI QR.`}
              {paymentType === "pay_at_turf" &&
                `No online payment required now. You can pay the total amount of ₹${totalAmount.toLocaleString("en-IN")} directly at the venue before starting your game.`}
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

            {isDateClosed && (
              <div
                style={{
                  background: "#fff1f2",
                  border: "1px solid #fecdd3",
                  color: "#be123c",
                  padding: "12px 16px",
                  borderRadius: 10,
                  marginTop: 16,
                  fontWeight: 600,
                  fontSize: 13,
                }}
              >
                ⚠️ This date is blocked by admin ({closureReason}). Online bookings cannot be completed.
              </div>
            )}

            {slotsError && (
              <div
                style={{
                  background: "#fef2f2",
                  border: "1px solid #fecaca",
                  color: "#991b1b",
                  padding: "12px 16px",
                  borderRadius: 10,
                  marginTop: 16,
                  fontWeight: 600,
                  fontSize: 13,
                }}
              >
                {slotsError}
              </div>
            )}

            <button
              type="button"
              className="booking-pay-button"
              disabled={!termsAccepted || totalHours === 0 || isDateClosed || slotsLoading || Boolean(slotsError) || totalAmount <= 0}
              onClick={handlePayNow}
            >
              {slotsLoading ? (
                "Loading..."
              ) : paymentType === "pay_at_turf" ? (
                <>
                  Confirm Booking (Pay at Turf)
                  <ArrowRight size={19} />
                </>
              ) : (
                <>
                  Pay Now ₹{paymentAmount.toLocaleString("en-IN")}
                  <ArrowRight size={19} />
                </>
              )}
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
            phone: phone.trim(),
            userName: user?.fullName || user?.firstName || user?.username || "",
            slots: slotDetails.map((s) => ({
              slot_id: Number(s.slot_id),
              start_time: s.start_time,
              amount: Number(s.amount),
            })),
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
          <p>Loading...</p>
        </main>
      }
    >
      <BookingDetailsContent />
    </Suspense>
  );
}
