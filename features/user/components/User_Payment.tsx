"use client";

import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  X,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  FileText,
  MapPin,
  Calendar,
  Clock,
  Banknote,
} from "lucide-react";
import { useRouter } from "next/navigation";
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
  paymentType: "advance" | "full" | "pay_at_turf";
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
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [createdBookingId, setCreatedBookingId] = useState<number | null>(null);
  const [utrNumber, setUtrNumber] = useState("");
  const [customerName, setCustomerName] = useState(payment.userName || "");
  const [customerPhone, setCustomerPhone] = useState(payment.phone || "");

  const isPayAtTurf = payment.paymentType === "pay_at_turf";

  // Standard live UPI QR payload: Google Pay, PhonePe, Paytm, etc.
  const defaultUpi = `upi://pay?pa=gamespot@upi&pn=GameSpot+Turf&am=${payment.amount}&cu=INR&tn=Booking_${payment.date}`;
  const [qrPayload] = useState(payment.qrPayload || defaultUpi);

  async function handleConfirmBooking() {
    if (!payment.slots || payment.slots.length === 0) {
      setError("No slot selected. Please return and select your slots again.");
      return;
    }

    if (!customerName.trim()) {
      setError("Please enter your name.");
      return;
    }

    if (!/^[6-9]\d{9}$/.test(customerPhone.trim())) {
      setError("Please enter a valid 10-digit Indian mobile number.");
      return;
    }

    let cleanUtr: string | null = null;
    if (!isPayAtTurf) {
      cleanUtr = utrNumber.trim();
      if (!/^[0-9]{12}$/.test(cleanUtr)) {
        setError(
          "Please enter the exact 12-digit UPI UTR / Transaction Reference number from your payment receipt.",
        );
        return;
      }
    }

    try {
      setLoading(true);
      setError("");

      let firstId: number | null = null;

      for (const slot of payment.slots) {
        const res = await fetch("/api/bookings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            slot_id: slot.slot_id,
            user_name: customerName.trim(),
            phone_number: customerPhone.trim(),
            payment_type: payment.paymentType,
            utr_number: cleanUtr,
          }),
        });

        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(json?.message || "Failed to confirm booking");
        }

        if (json?.data?.booking_id && !firstId) {
          firstId = Number(json.data.booking_id);
        }
      }

      setCreatedBookingId(firstId);
      setSuccess(true);
    } catch (err: any) {
      setError(err?.message || "Booking failed. Please try again.");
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
          <div style={{ textAlign: "center", padding: "24px 16px" }}>
            <CheckCircle2
              size={56}
              style={{ color: "#16a34a", margin: "0 auto 16px" }}
            />
            <h2
              style={{
                fontSize: 22,
                fontWeight: 800,
                color: "#0f172a",
                marginBottom: 6,
              }}
            >
              Booking Confirmed!
            </h2>

            <div
              style={{
                display: "inline-block",
                background: isPayAtTurf ? "#fef3c7" : "#fef3c7",
                color: isPayAtTurf ? "#92400e" : "#92400e",
                fontWeight: 700,
                fontSize: 13,
                padding: "4px 12px",
                borderRadius: 16,
                marginBottom: 16,
              }}
            >
              {isPayAtTurf
                ? "Payment Pending – Pay at Turf"
                : "Status: Pending UTR Verification"}
            </div>

            <p style={{ color: "#475569", fontSize: 14, marginBottom: 8 }}>
              Reservation for <strong>{formattedDate}</strong> ({payment.time})
              has been recorded in the database.
            </p>

            <div
              style={{
                background: "#f8fafc",
                border: "1px solid #e2e8f0",
                borderRadius: 10,
                padding: "12px 16px",
                marginBottom: 20,
                fontSize: 13,
                textAlign: "left",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  marginBottom: 6,
                }}
              >
                <span style={{ color: "#64748b" }}>Total Amount:</span>
                <strong>₹{payment.amount.toLocaleString("en-IN")}</strong>
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  marginBottom: 6,
                }}
              >
                <span style={{ color: "#64748b" }}>Amount Paid:</span>
                <strong style={{ color: isPayAtTurf ? "#b45309" : "#16a34a" }}>
                  ₹0.00 (Pending)
                </strong>
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  borderTop: "1px solid #e2e8f0",
                  paddingTop: 6,
                }}
              >
                <span style={{ color: "#64748b" }}>Remaining Balance:</span>
                <strong style={{ color: "#ea580c" }}>
                  ₹{payment.amount.toLocaleString("en-IN")}
                </strong>
              </div>
            </div>

            <div
              style={{
                display: "flex",
                gap: 10,
                justifyContent: "center",
                flexWrap: "wrap",
              }}
            >
              {createdBookingId && (
                <button
                  type="button"
                  className="booking-pay-button"
                  style={{
                    background: "#059669",
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "10px 18px",
                  }}
                  onClick={() => {
                    onClose();
                    router.push(`/invoices/${createdBookingId}`);
                  }}
                >
                  <FileText size={17} />
                  <span>View Invoice</span>
                </button>
              )}

              <button
                type="button"
                className="booking-pay-button"
                style={{
                  background: "#4f46e5",
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "10px 18px",
                }}
                onClick={() => {
                  onClose();
                  router.push("/my-bookings");
                }}
              >
                <span>My Bookings</span>
                <ArrowRight size={17} />
              </button>

              <button
                type="button"
                className="booking-scan-dismiss"
                onClick={() => {
                  onClose();
                  router.push("/dashboard");
                }}
              >
                Back to Dashboard
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="booking-scan-heading">
              <h2 id="payment-title">
                {isPayAtTurf
                  ? "Confirm Pay at Turf"
                  : "Scan & Pay via UPI QR"}
              </h2>
              <p>
                {payment.paymentType === "advance"
                  ? "25% Advance Payment via UPI"
                  : payment.paymentType === "full"
                  ? "100% Full Payment via UPI"
                  : "Payment will be collected at the venue"}
              </p>
              <strong style={{ fontSize: 28, color: "#16a34a" }}>
                ₹{payment.amount.toLocaleString("en-IN")}
              </strong>
            </div>

            {/* If Pay at Turf: Hide UPI QR and UTR input */}
            {!isPayAtTurf ? (
              <>
                <div
                  className="booking-demo-qr"
                  style={{
                    display: "flex",
                    justifyContent: "center",
                    alignItems: "center",
                    padding: "10px 0",
                  }}
                >
                  <img
                    src="/upi-qr.jpg"
                    alt="GameSpot UPI QR Code"
                    onError={(e) => {
                      (e.target as HTMLElement).style.display = "none";
                      const fallback =
                        document.getElementById("qr-svg-fallback");
                      if (fallback) fallback.style.display = "block";
                    }}
                    style={{
                      maxWidth: 220,
                      maxHeight: 220,
                      width: "auto",
                      height: "auto",
                      objectFit: "contain",
                      borderRadius: 12,
                      border: "1px solid #e2e8f0",
                      boxShadow: "0 2px 10px rgba(0,0,0,0.08)",
                      background: "#ffffff",
                      padding: 8,
                    }}
                  />
                  <div id="qr-svg-fallback" style={{ display: "none" }}>
                    <QRCodeSVG
                      value={qrPayload}
                      size={180}
                      level="M"
                      includeMargin
                      title="Payment QR code"
                    />
                  </div>
                </div>

                <p
                  className="booking-scan-instructions"
                  style={{ fontSize: 13, color: "#64748b", marginBottom: 12 }}
                >
                  Scan QR code using GPay, PhonePe, or Paytm. After payment, enter
                  your name, phone &amp; 12-digit UTR below.
                </p>
              </>
            ) : (
              <div
                style={{
                  background: "#f0fdf4",
                  border: "1px solid #bbf7d0",
                  borderRadius: 12,
                  padding: "16px",
                  margin: "12px 0 16px",
                  textAlign: "center",
                }}
              >
                <Banknote
                  size={36}
                  style={{ color: "#16a34a", margin: "0 auto 8px" }}
                />
                <h3
                  style={{
                    fontSize: 16,
                    fontWeight: 700,
                    color: "#166534",
                    marginBottom: 4,
                  }}
                >
                  Pay When You Play
                </h3>
                <p
                  style={{
                    fontSize: 13,
                    color: "#15803d",
                    lineHeight: 1.4,
                    margin: 0,
                  }}
                >
                  No online payment needed now. You will pay the full amount of{" "}
                  <strong>₹{payment.amount.toLocaleString("en-IN")}</strong> at
                  the turf desk before starting your session.
                </p>
              </div>
            )}

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 8,
                textAlign: "left",
                marginBottom: 12,
              }}
            >
              <div>
                <label
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    color: "#334155",
                    display: "block",
                    marginBottom: 2,
                  }}
                >
                  Customer Name *
                </label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Your Full Name"
                  style={{
                    width: "100%",
                    padding: "8px 10px",
                    borderRadius: 6,
                    border: "1px solid #cbd5e1",
                    fontSize: 14,
                  }}
                />
              </div>

              <div>
                <label
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    color: "#334155",
                    display: "block",
                    marginBottom: 2,
                  }}
                >
                  Phone Number *
                </label>
                <input
                  type="tel"
                  maxLength={10}
                  value={customerPhone}
                  onChange={(e) =>
                    setCustomerPhone(e.target.value.replace(/\D/g, ""))
                  }
                  placeholder="10-digit Mobile Number"
                  style={{
                    width: "100%",
                    padding: "8px 10px",
                    borderRadius: 6,
                    border: "1px solid #cbd5e1",
                    fontSize: 14,
                  }}
                />
              </div>

              {!isPayAtTurf && (
                <div>
                  <label
                    style={{
                      fontSize: 12,
                      fontWeight: 700,
                      color: "#0f172a",
                      display: "block",
                      marginBottom: 2,
                    }}
                  >
                    12-Digit UPI UTR / Ref Number *
                  </label>
                  <input
                    type="text"
                    maxLength={12}
                    value={utrNumber}
                    onChange={(e) =>
                      setUtrNumber(e.target.value.replace(/\D/g, ""))
                    }
                    placeholder="e.g. 431289562143"
                    style={{
                      width: "100%",
                      padding: "9px 10px",
                      borderRadius: 6,
                      border:
                        utrNumber.length === 12
                          ? "2px solid #16a34a"
                          : "2px solid #cbd5e1",
                      fontSize: 15,
                      fontWeight: 700,
                      letterSpacing: 1.5,
                    }}
                  />
                  <small
                    style={{
                      fontSize: 11,
                      color: utrNumber.length === 12 ? "#16a34a" : "#64748b",
                    }}
                  >
                    {utrNumber.length}/12 digits entered
                  </small>
                </div>
              )}
            </div>

            {error && (
              <p
                className="booking-payment-error"
                role="alert"
                style={{
                  color: "#dc2626",
                  background: "#fef2f2",
                  padding: "8px 12px",
                  borderRadius: 6,
                  fontSize: 13,
                  marginBottom: 10,
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <AlertCircle size={16} />
                <span>{error}</span>
              </p>
            )}

            <button
              type="button"
              className="booking-pay-button"
              disabled={
                loading ||
                (!isPayAtTurf && utrNumber.length !== 12) ||
                !customerName.trim() ||
                customerPhone.length !== 10
              }
              onClick={handleConfirmBooking}
              style={{
                marginTop: 4,
                marginBottom: 10,
                opacity:
                  !isPayAtTurf && utrNumber.length !== 12 ? 0.6 : 1,
                cursor:
                  !isPayAtTurf && utrNumber.length !== 12
                    ? "not-allowed"
                    : "pointer",
              }}
            >
              {loading
                ? "Saving to Database..."
                : isPayAtTurf
                ? "Confirm Booking (Pay at Turf)"
                : "Submit Booking for Verification"}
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
              <p>
                <span>Payment Mode</span>
                <strong>
                  {isPayAtTurf
                    ? "Pay at Turf"
                    : payment.paymentType === "advance"
                    ? "25% Advance"
                    : "100% Full"}
                </strong>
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
