"use client";

import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { X, CheckCircle2 } from "lucide-react";
import "../user.css";

export type PaymentSlot = {
  slot_id: number;
  start_time: string;
  amount: number;
};

export type PaymentDetails = {
  venue: string;
  date: string;
  time: string;
  amount: number;
  paymentType: "advance" | "full";
  qrPayload?: string;
  slots?: PaymentSlot[];
  phone?: string;
  userName?: string;
};

type UserPaymentProps = {
  payment: PaymentDetails;
  onClose: () => void;
};

export default function User_Payment({ payment, onClose }: UserPaymentProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  // Standard live UPI QR payload: Google Pay, PhonePe, Paytm, etc.
  const defaultUpi = `upi://pay?pa=gamespot@upi&pn=GameSpot+Turf&am=${payment.amount}&cu=INR&tn=Booking_${payment.date}`;
  const [qrPayload, setQrPayload] = useState(payment.qrPayload || defaultUpi);

  async function handleConfirmBooking() {
    if (!payment.slots || payment.slots.length === 0) {
      setError("No slot IDs found. Please return and select your slots again.");
      return;
    }

    try {
      setLoading(true);
      setError("");

      for (const slot of payment.slots) {
        const res = await fetch("/api/bookings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            slot_id: slot.slot_id,
            user_name: payment.userName || "Customer",
            phone_number: payment.phone || "9876543210",
            payment_type: payment.paymentType,
          }),
        });

        if (!res.ok) {
          const json = await res.json().catch(() => ({}));
          throw new Error(json?.message || "Failed to confirm booking");
        }
      }

      setSuccess(true);
    } catch (err: any) {
      setError(err?.message || "Booking failed");
    } finally {
      setLoading(false);
    }
  }

  const formattedDate = payment.date
    ? new Date(`${payment.date}T12:00:00`).toLocaleDateString("en-IN", {
        weekday: "short",
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "Date unavailable";

  return (
    <div
      className="booking-payment-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="payment-title"
    >
      <section className="booking-scan-panel">
        <button
          type="button"
          className="booking-scan-close"
          aria-label="Close payment"
          onClick={onClose}
        >
          <X size={21} />
        </button>

        {success ? (
          <div style={{ textAlign: "center", padding: "24px 12px" }}>
            <CheckCircle2 size={56} style={{ color: "#16a34a", margin: "0 auto 16px" }} />
            <h2 style={{ fontSize: 22, fontWeight: 800, color: "#0f172a", marginBottom: 8 }}>
              Booking Confirmed!
            </h2>
            <p style={{ color: "#64748b", fontSize: 14, marginBottom: 20 }}>
              Your reservation for <strong>{formattedDate}</strong> ({payment.time}) has been saved in the database.
            </p>
            <button
              type="button"
              className="booking-pay-button"
              onClick={() => {
                onClose();
                window.location.href = "/dashboard";
              }}
            >
              Back to Dashboard
            </button>
          </div>
        ) : (
          <>
            <div className="booking-scan-heading">
              <h2 id="payment-title">Scan &amp; Pay</h2>
              <p>
                {payment.paymentType === "advance"
                  ? "25% Advance Payment"
                  : "100% Full Payment"}
              </p>
              <strong>₹{payment.amount.toLocaleString("en-IN")}</strong>
            </div>

            <div className="booking-demo-qr">
              <QRCodeSVG
                value={qrPayload}
                size={180}
                level="M"
                includeMargin
                title="Payment QR code"
              />
            </div>

            <p className="booking-scan-instructions">
              Scan using any UPI app (GPay, PhonePe, Paytm), then click confirm below.
            </p>

            {error && (
              <p className="booking-payment-error" role="alert">
                {error}
              </p>
            )}

            <button
              type="button"
              className="booking-pay-button"
              disabled={loading}
              onClick={handleConfirmBooking}
              style={{ marginTop: 12, marginBottom: 12 }}
            >
              {loading ? "Confirming in Database..." : "I Have Paid — Confirm Booking"}
            </button>

            <div className="booking-scan-summary">
              <p>
                <span>Venue</span>
                <strong>{payment.venue}</strong>
              </p>
              <p>
                <span>Date</span>
                <strong>{formattedDate}</strong>
              </p>
              <p>
                <span>Time</span>
                <strong>{payment.time}</strong>
              </p>
              <p>
                <span>Amount</span>
                <strong>₹{payment.amount.toLocaleString("en-IN")}</strong>
              </p>
            </div>

            <button
              type="button"
              className="booking-scan-dismiss"
              onClick={onClose}
            >
              Cancel
            </button>
          </>
        )}
      </section>
    </div>
  );
}
