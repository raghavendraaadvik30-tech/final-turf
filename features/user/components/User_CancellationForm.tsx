"use client";

import { useState } from "react";
import {
  X,
  MessageCircle,
  CalendarDays,
  CreditCard,
  Clock3,
  Trophy,
  AlertCircle,
} from "lucide-react";

type Booking = {
  id: string;
  sport: string;
  date: string;
  startTime: string;
  endTime: string;
  totalAmount: number;
  amountPaid: number;
};

type Props = {
  booking: Booking;
  customerName?: string;
  onClose: () => void;
  onCancelled?: () => void;
};

// GameSpot admin WhatsApp number with India country code
const ADMIN_WHATSAPP = "919380649339";

export default function User_CancellationForm({
  booking,
  customerName = "",
  onClose,
  onCancelled,
}: Props) {
  const [name, setName] = useState(customerName);
  const [phone, setPhone] = useState("");
  const [reason, setReason] = useState("");
  const [refund, setRefund] = useState(String(booking.amountPaid));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleDirectCancel() {
    if (!reason.trim()) {
      setError("Please provide a reason for cancellation.");
      return;
    }

    try {
      setLoading(true);
      setError("");

      const res = await fetch(`/api/bookings/${booking.id}/cancel`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cancel_reason: reason.trim() }),
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.message || "Failed to cancel booking");
      }

      alert("Booking has been successfully cancelled in the system.");
      if (onCancelled) onCancelled();
      onClose();
    } catch (err: any) {
      setError(err?.message || "Cancellation failed");
    } finally {
      setLoading(false);
    }
  }

  function handleWhatsApp() {
    if (!name.trim() || !phone.trim() || !reason.trim() || !refund.trim()) {
      alert("Please fill in all fields.");
      return;
    }

    if (!/^[6-9]\d{9}$/.test(phone)) {
      alert("Enter a valid 10-digit phone number.");
      return;
    }

    const refundAmount = Number(refund);

    if (
      !Number.isFinite(refundAmount) ||
      refundAmount < 0 ||
      refundAmount > booking.amountPaid
    ) {
      alert("Enter a valid refund amount not exceeding the amount paid.");
      return;
    }

    const message = `
GAME SPOT - CANCELLATION REQUEST

Customer Name: ${name}
Booking ID: ${booking.id}
Sport: ${booking.sport}
Booking Date: ${booking.date}
Time: ${booking.startTime} - ${booking.endTime}
Phone Number: ${phone}
Reason: ${reason}
Amount Paid: ₹${booking.amountPaid}
Refund Amount Requested: ₹${refundAmount}

Please review my cancellation request.
`;

    const url = `https://wa.me/${ADMIN_WHATSAPP}?text=${encodeURIComponent(message)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  return (
    <div className="cancel-overlay" onClick={onClose}>
      <section
        className="cancel-modal"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          className="cancel-close"
          onClick={onClose}
          type="button"
          aria-label="Close cancellation form"
        >
          <X size={22} />
        </button>

        <div className="cancel-heading">
          <span className="cancel-icon">
            <X size={20} />
          </span>
          <h2>Cancel Booking</h2>
          <p>
            Submit your cancellation request to GameSpot.
          </p>
        </div>

        <div className="cancel-booking-info">
          <h3>Booking Information</h3>

          <div>
            <span>
              <Trophy size={16} /> Sport:
            </span>
            <strong>{booking.sport}</strong>
          </div>

          <div>
            <span>
              <CalendarDays size={16} /> Date:
            </span>
            <strong>{booking.date}</strong>
          </div>

          <div>
            <span>
              <Clock3 size={16} /> Time:
            </span>
            <strong>
              {booking.startTime} – {booking.endTime}
            </strong>
          </div>

          <div>
            <span>
              <CreditCard size={16} /> Paid Amount:
            </span>
            <strong>₹{booking.amountPaid}</strong>
          </div>
        </div>

        <div className="cancel-form">
          <label htmlFor="cancel-name">Customer Name *</label>
          <input
            id="cancel-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
          />

          <label htmlFor="cancel-phone">Phone Number *</label>
          <input
            id="cancel-phone"
            type="tel"
            inputMode="numeric"
            maxLength={10}
            value={phone}
            onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
            placeholder="10-digit mobile number"
            style={{
              fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
              fontWeight: 400,
              fontSize: 16,
              fontStyle: "normal",
              fontVariantNumeric: "normal",
            }}
          />

          <label htmlFor="cancel-reason">
            Reason for Cancellation *
          </label>
          <textarea
            id="cancel-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Explain why you want to cancel..."
            rows={3}
          />

          {error && (
            <p style={{ color: "#dc2626", fontSize: 13, display: "flex", alignItems: "center", gap: 6, margin: "6px 0" }}>
              <AlertCircle size={15} /> {error}
            </p>
          )}

          <small style={{ color: "#64748b", fontSize: 12 }}>
            Cancelling your booking frees up the time slot. Refund eligibility is subject to the turf cancellation policy.
          </small>
        </div>

        <button
          className="cancel-whatsapp-btn"
          type="button"
          style={{ background: "#dc2626", color: "#fff", marginBottom: 8 }}
          disabled={loading}
          onClick={handleDirectCancel}
        >
          {loading ? "Cancelling in System..." : "Confirm Cancellation in System"}
        </button>

        <button
          className="cancel-whatsapp-btn"
          type="button"
          onClick={handleWhatsApp}
        >
          <MessageCircle size={19} />
          Contact Support on WhatsApp
        </button>

        <button
          className="cancel-keep-btn"
          type="button"
          onClick={onClose}
        >
          Keep My Booking
        </button>
      </section>
    </div>
  );
}
