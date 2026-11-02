
"use client";

import { useState } from "react";
import {
  X,
  MessageCircle,
  CalendarDays,
  CreditCard,
  Clock3,
  Trophy,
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
};

// GameSpot admin WhatsApp number with India country code
const ADMIN_WHATSAPP = "919380649339";

export default function User_CancellationForm({
  booking,
  customerName = "",
  onClose,
}: Props) {
  const [name, setName] = useState(customerName);
  const [phone, setPhone] = useState("");
  const [reason, setReason] = useState("");
  const [refund, setRefund] = useState(
    String(booking.amountPaid)
  );

  function handleWhatsApp() {
    if (
      !name.trim() ||
      !phone.trim() ||
      !reason.trim() ||
      !refund.trim()
    ) {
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
      alert(
        "Enter a valid refund amount not exceeding the amount paid."
      );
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
            <CircleXIcon />
          </span>
          <h2>Cancel Booking</h2>
          <p>
            Submit your cancellation request to GameSpot.
          </p>
        </div>

        <div className="cancel-booking-info">
          <h3>Booking Information</h3>

          <p>
            <Trophy size={16} />
            Sport: <strong>{booking.sport}</strong>
          </p>

          <p>
            Booking ID: <strong>{booking.id}</strong>
          </p>

          <p>
            <CalendarDays size={16} />
            Date: <strong>{booking.date}</strong>
          </p>

          <p>
            <Clock3 size={16} />
            Time:{" "}
            <strong>
              {booking.startTime} - {booking.endTime}
            </strong>
          </p>

          <p>
            <CreditCard size={16} />
            Amount Paid:{" "}
            <strong>₹{booking.amountPaid}</strong>
          </p>
        </div>

        <div className="cancel-form">
          <label htmlFor="cancel-name">Customer Name *</label>
          <input
            id="cancel-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Enter your full name"
          />

          <label htmlFor="cancel-phone">Phone Number *</label>
          <input
            id="cancel-phone"
            type="tel"
            inputMode="numeric"
            maxLength={10}
            value={phone}
            onChange={(e) =>
              setPhone(
                e.target.value.replace(/\D/g, "").slice(0, 10)
              )
            }
            placeholder="Enter 10-digit mobile number"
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

          <label htmlFor="cancel-refund">
            Refund Amount Requested (₹) *
          </label>
          <input
            id="cancel-refund"
            type="number"
            min="0"
            max={booking.amountPaid}
            value={refund}
            onChange={(e) => setRefund(e.target.value)}
            placeholder="Enter refund amount"
          />

          <small>
            Refund eligibility will be subject to GameSpot's
            cancellation policy. The refund is not automatic.
          </small>
        </div>

        <button
          className="cancel-whatsapp-btn"
          type="button"
          onClick={handleWhatsApp}
        >
          <MessageCircle size={19} />
          Continue to WhatsApp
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

function CircleXIcon() {
  return <X size={20} />;
}
