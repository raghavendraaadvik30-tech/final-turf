"use client";

import { useRef, useState } from "react";
import {
  X,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  FileText,
  Banknote,
  QrCode,
  ShieldCheck,
  CalendarDays,
  Clock3,
  MapPin,
  Smartphone,
  CopyCheck,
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
  slots?: PaymentSlot[];
  phone?: string;
  userName?: string;
};

type UserPaymentProps = {
  payment: PaymentDetails;
  onClose: () => void;
};

const formatRupees = (amount: number) =>
  `₹${Number(amount || 0).toLocaleString("en-IN")}`;

export default function User_Payment({
  payment,
  onClose,
}: UserPaymentProps) {
  const router = useRouter();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [createdBookingId, setCreatedBookingId] = useState<number | null>(null);
  const [utrNumber, setUtrNumber] = useState("");
  const [slotUtrs, setSlotUtrs] = useState<Record<number, string>>({});
  const [customerName, setCustomerName] = useState(payment.userName || "");
  const [customerPhone, setCustomerPhone] = useState(payment.phone || "");
  const [qrImageError, setQrImageError] = useState(false);
  // Guards against double submission and lets a retry skip slots already booked
  const submittingRef = useRef(false);
  const bookedSlotIdsRef = useRef<Map<number, number>>(new Map());

  const isPayAtTurf = payment.paymentType === "pay_at_turf";
  const isAdvance = payment.paymentType === "advance";
  const isMultiSlotUpi = !isPayAtTurf && (payment.slots?.length ?? 0) > 1;

  const formattedDate = payment.date
    ? new Date(`${payment.date}T12:00:00`).toLocaleDateString("en-IN", {
      weekday: "short",
      day: "2-digit",
      month: "short",
      year: "numeric",
    })
    : "Date unavailable";

  const paymentLabel = isPayAtTurf
    ? "Pay at Turf"
    : isAdvance
      ? "25% Advance"
      : "100% Full Payment";

  async function handleConfirmBooking() {
    if (submittingRef.current) return;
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

    const utrsToSubmit: (string | null)[] = [];

    if (!isPayAtTurf) {
      if (qrImageError) {
        setError("The payment QR image is not available yet. Please contact the turf administrator.");
        return;
      }

      if (isMultiSlotUpi) {
        const seen = new Set<string>();
        for (const slot of payment.slots) {
          const val = (slotUtrs[slot.slot_id] || "").trim();
          if (!/^[0-9]{12}$/.test(val)) {
            setError(`Please enter a valid 12-digit UTR number for the ${slot.start_time.slice(0, 5)} slot.`);
            return;
          }
          if (seen.has(val)) {
            setError("Each slot requires a unique 12-digit UTR number from a separate UPI payment.");
            return;
          }
          seen.add(val);
          utrsToSubmit.push(val);
        }
      } else {
        const cleanUtr = utrNumber.trim();
        if (!/^[0-9]{12}$/.test(cleanUtr)) {
          setError("Please enter the exact 12-digit UPI UTR / Transaction Reference number from your payment receipt.");
          return;
        }
        utrsToSubmit.push(cleanUtr);
      }
    }

    try {
      submittingRef.current = true;
      setLoading(true);
      setError("");

      const booked = bookedSlotIdsRef.current;

      for (let i = 0; i < payment.slots.length; i++) {
        const slot = payment.slots[i];
        if (booked.has(slot.slot_id)) continue; // already booked in a previous attempt

        const res = await fetch("/api/bookings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            slot_id: slot.slot_id,
            user_name: customerName.trim(),
            phone_number: customerPhone.trim(),
            payment_type: payment.paymentType,
            utr_number: isPayAtTurf ? null : utrsToSubmit[i],
          }),
        });

        const json = await res.json().catch(() => ({}));

        if (!res.ok) {
          const reason = json?.message || "Failed to submit booking";
          if (booked.size > 0) {
            throw new Error(
              `${booked.size} of ${payment.slots.length} slots were booked, but the ${slot.start_time.slice(0, 5)} slot failed: ${reason}. ` +
                "You can retry (booked slots will not be booked again) or check My Bookings.",
            );
          }
          throw new Error(reason);
        }

        if (json?.data?.booking_id) {
          booked.set(slot.slot_id, Number(json.data.booking_id));
        }
      }

      const firstId = payment.slots
        .map((s) => booked.get(s.slot_id))
        .find((id): id is number => typeof id === "number") ?? null;

      setCreatedBookingId(firstId);
      setSuccess(true);
      try {
        sessionStorage.removeItem("gamespot_terms_accepted");
      } catch {
        // sessionStorage unavailable; nothing to clear
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Booking submission failed. Please try again.",
      );
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  }

  const inputStyle: React.CSSProperties = {
    width: "100%",
    minHeight: 46,
    boxSizing: "border-box",
    border: "1px solid #d8e0e8",
    borderRadius: 10,
    padding: "11px 13px",
    color: "#142b25",
    background: "#fff",
    fontSize: 14,
    outline: "none",
  };

  const labelStyle: React.CSSProperties = {
    display: "block",
    marginBottom: 6,
    color: "#263b35",
    fontSize: 12,
    fontWeight: 700,
  };

  const primaryButtonStyle: React.CSSProperties = {
    width: "100%",
    minHeight: 48,
    border: 0,
    borderRadius: 12,
    background: "#c6ff4d",
    color: "#071b16",
    fontSize: 14,
    fontWeight: 800,
    cursor: "pointer",
    padding: "12px 16px",
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="payment-title"
      onClick={(event) => {
        if (event.target === event.currentTarget && !loading) onClose();
      }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        padding: "16px",
        background: "rgba(5, 15, 12, 0.66)",
        backdropFilter: "blur(5px)",
      }}
    >
      <section
        style={{
          position: "relative",
          width: "100%",
          maxWidth: 560,
          maxHeight: "min(92vh, 900px)",
          overflowY: "auto",
          background: "#f8faf9",
          border: "1px solid rgba(255,255,255,.7)",
          borderRadius: 22,
          boxShadow: "0 24px 80px rgba(0,0,0,.28)",
          color: "#10251f",
        }}
      >
        <div
          style={{
            position: "sticky",
            top: 0,
            zIndex: 2,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            padding: "17px 22px",
            background: "#071b16",
            color: "#fff",
            borderRadius: "21px 21px 0 0",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div
              style={{
                width: 36,
                height: 36,
                display: "grid",
                placeItems: "center",
                borderRadius: 11,
                background: "#c6ff4d",
                color: "#071b16",
              }}
            >
              {isPayAtTurf ? <Banknote size={20} /> : <QrCode size={20} />}
            </div>
            <div>
              <div style={{ fontSize: 16, fontWeight: 900, letterSpacing: ".2px" }}>
                {isPayAtTurf ? "Confirm Your Booking" : "Secure UPI Payment"}
              </div>
              <div style={{ color: "#c6d4ce", fontSize: 11, marginTop: 2 }}>
                GAMESPOT · PLAY MORE. BOOK SMART.
              </div>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close payment"
            onClick={onClose}
            disabled={loading}
            style={{
              width: 36,
              height: 36,
              display: "grid",
              placeItems: "center",
              border: "1px solid rgba(255,255,255,.25)",
              borderRadius: 10,
              background: "transparent",
              color: "#fff",
              cursor: loading ? "not-allowed" : "pointer",
            }}
          >
            <X size={20} />
          </button>
        </div>

        {success ? (
          <div style={{ padding: "34px 26px 28px", textAlign: "center" }}>
            <div
              style={{
                width: 68,
                height: 68,
                display: "grid",
                placeItems: "center",
                margin: "0 auto 16px",
                borderRadius: "50%",
                background: "#e9fbd0",
                color: "#247a24",
              }}
            >
              <CheckCircle2 size={38} />
            </div>
            <h2 style={{ margin: 0, color: "#10251f", fontSize: 25, fontWeight: 900 }}>
              Booking Request Submitted!
            </h2>
            <div
              style={{
                display: "inline-flex",
                marginTop: 12,
                padding: "7px 12px",
                borderRadius: 99,
                background: "#fff4d6",
                color: "#8a5a00",
                fontSize: 12,
                fontWeight: 800,
              }}
            >
              {isPayAtTurf ? "Payment pending · Pay at turf" : "Payment pending · UTR verification"}
            </div>
            <p style={{ color: "#60716b", fontSize: 14, lineHeight: 1.6, margin: "16px 0 20px" }}>
              Your reservation request for <strong>{formattedDate}</strong> ({payment.time}) has been recorded.
              {isPayAtTurf
                ? " Please pay at the turf before your session."
                : " The turf administrator will verify your UTR before confirming payment."}
            </p>

            <div
              style={{
                padding: 16,
                borderRadius: 14,
                border: "1px solid #e0e8e3",
                background: "#fff",
                textAlign: "left",
                marginBottom: 22,
              }}
            >
              {[
                ["Amount submitted", formatRupees(payment.amount)],
                ["Payment mode", paymentLabel],
                ["Payment status", "Pending verification"],
                ["Booking date", formattedDate],
              ].map(([label, value]) => (
                <div
                  key={label}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 14,
                    padding: "7px 0",
                    borderBottom: label === "Booking date" ? 0 : "1px solid #edf1ee",
                    fontSize: 13,
                  }}
                >
                  <span style={{ color: "#718079" }}>{label}</span>
                  <strong style={{ color: "#18352b", textAlign: "right" }}>{value}</strong>
                </div>
              ))}
            </div>

            <div style={{ display: "grid", gap: 10 }}>
              {createdBookingId && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    router.push(`/invoices/${createdBookingId}`);
                  }}
                  style={primaryButtonStyle}
                >
                  <FileText size={16} style={{ verticalAlign: "middle", marginRight: 7 }} />
                  View Invoice
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  router.push("/my-bookings");
                }}
                style={{
                  ...primaryButtonStyle,
                  background: "#071b16",
                  color: "#fff",
                }}
              >
                My Bookings <ArrowRight size={16} style={{ verticalAlign: "middle", marginLeft: 6 }} />
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  router.push("/dashboard");
                }}
                style={{
                  border: 0,
                  background: "transparent",
                  color: "#64756d",
                  padding: 10,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Back to Dashboard
              </button>
            </div>
          </div>
        ) : (
          <div style={{ padding: "22px 24px 24px" }}>
            <div style={{ textAlign: "center", marginBottom: 18 }}>
              <div
                style={{
                  display: "inline-flex",
                  padding: "6px 11px",
                  borderRadius: 99,
                  background: "#edf7e2",
                  color: "#3e741e",
                  fontSize: 11,
                  fontWeight: 800,
                  letterSpacing: ".4px",
                  textTransform: "uppercase",
                }}
              >
                {paymentLabel}
              </div>
              <h2
                id="payment-title"
                style={{
                  margin: "10px 0 4px",
                  fontSize: 24,
                  lineHeight: 1.2,
                  fontWeight: 900,
                  color: "#10251f",
                }}
              >
                {isPayAtTurf ? "Pay when you play" : "Scan & pay via UPI"}
              </h2>
              <p style={{ margin: 0, color: "#708078", fontSize: 13 }}>
                {isPayAtTurf
                  ? "No online payment is required right now."
                  : "Complete your payment using any UPI app."}
              </p>
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 12,
                padding: "14px 16px",
                border: "1px solid #e1e9e3",
                borderRadius: 14,
                background: "#fff",
                marginBottom: 16,
              }}
            >
              <div>
                <div style={{ color: "#75847d", fontSize: 11, fontWeight: 700, textTransform: "uppercase" }}>
                  {isPayAtTurf ? "Payable at venue" : "Amount to pay now"}
                </div>
                <div style={{ color: "#17833c", fontSize: 30, fontWeight: 900, lineHeight: 1.2, marginTop: 3 }}>
                  {formatRupees(payment.amount)}
                </div>
              </div>
              <div
                style={{
                  padding: "8px 10px",
                  borderRadius: 10,
                  background: "#f0f8e8",
                  color: "#3d6c22",
                  fontSize: 11,
                  fontWeight: 800,
                  textAlign: "center",
                }}
              >
                <ShieldCheck size={18} style={{ display: "block", margin: "0 auto 4px" }} />
                Admin verified
              </div>
            </div>

            {!isPayAtTurf ? (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "minmax(0, 1fr)",
                  justifyItems: "center",
                  padding: "18px 14px",
                  border: "1px solid #e1e9e3",
                  borderRadius: 16,
                  background: "#fff",
                  marginBottom: 14,
                }}
              >
                <div
                  style={{
                    width: 232,
                    height: 232,
                    display: "grid",
                    placeItems: "center",
                    padding: 10,
                    boxSizing: "border-box",
                    border: qrImageError ? "1px dashed #e4a0a0" : "1px solid #e0e7e2",
                    borderRadius: 14,
                    background: "#fff",
                  }}
                >
                  {!qrImageError ? (
                    <img
                      src="/qr-upi.jpeg"
                      alt="GameSpot client UPI payment QR code"
                      onError={() => setQrImageError(true)}
                      style={{
                        display: "block",
                        width: "100%",
                        height: "100%",
                        objectFit: "contain",
                        borderRadius: 8,
                      }}
                    />
                  ) : (
                    <div style={{ textAlign: "center", padding: 12 }}>
                      <div
                        style={{
                          width: 54,
                          height: 54,
                          display: "grid",
                          placeItems: "center",
                          margin: "0 auto 10px",
                          borderRadius: 14,
                          background: "#fff1f1",
                          color: "#c24141",
                        }}
                      >
                        <QrCode size={30} />
                      </div>
                      <strong style={{ display: "block", color: "#9b3030", fontSize: 13 }}>
                        QR code not uploaded
                      </strong>
                      <span style={{ display: "block", color: "#8b6a6a", fontSize: 11, lineHeight: 1.5, marginTop: 6 }}>
                        The turf&apos;s payment QR will appear here once it is added.
                      </span>
                    </div>
                  )}
                </div>
                <div style={{ marginTop: 12, textAlign: "center" }}>
                  <div style={{ color: "#263b35", fontSize: 13, fontWeight: 800 }}>
                    {qrImageError ? "Payment QR unavailable" : "Open your UPI app and scan"}
                  </div>
                  <div style={{ color: "#7a8982", fontSize: 11, marginTop: 4 }}>
                    Google Pay · PhonePe · Paytm
                  </div>
                </div>
              </div>
            ) : (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 13,
                  padding: 16,
                  borderRadius: 14,
                  background: "#eff9e7",
                  border: "1px solid #d5ebc5",
                  marginBottom: 14,
                }}
              >
                <div style={{ color: "#397d2b" }}><Banknote size={30} /></div>
                <div>
                  <strong style={{ display: "block", color: "#285c24", fontSize: 14 }}>Pay at the turf</strong>
                  <span style={{ display: "block", color: "#587650", fontSize: 12, lineHeight: 1.5, marginTop: 3 }}>
                    Pay {formatRupees(payment.amount)} at the venue before your session starts.
                  </span>
                </div>
              </div>
            )}

            {!isPayAtTurf && (
              <div
                style={{
                  display: "flex",
                  gap: 9,
                  alignItems: "flex-start",
                  padding: "10px 12px",
                  borderRadius: 11,
                  background: "#f0f5f2",
                  color: "#52655c",
                  fontSize: 11,
                  lineHeight: 1.55,
                  marginBottom: 16,
                }}
              >
                <CopyCheck size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>After paying, copy the 12-digit UTR / transaction reference from your UPI app receipt. Your payment remains pending until the GameSpot admin verifies it.</span>
              </div>
            )}

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr",
                gap: 12,
                padding: 16,
                border: "1px solid #e1e9e3",
                borderRadius: 14,
                background: "#fff",
              }}
            >
              <div>
                <label htmlFor="gamespot-customer-name" style={labelStyle}>Customer name *</label>
                <input
                  id="gamespot-customer-name"
                  type="text"
                  autoComplete="name"
                  value={customerName}
                  onChange={(event) => setCustomerName(event.target.value)}
                  placeholder="Enter your full name"
                  style={inputStyle}
                />
              </div>

              <div>
                <label htmlFor="gamespot-customer-phone" style={labelStyle}>Phone number *</label>
                <div style={{ position: "relative" }}>
                  <Smartphone
                    size={17}
                    style={{ position: "absolute", left: 13, top: 14, color: "#819088" }}
                  />
                  <input
                    id="gamespot-customer-phone"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel"
                    maxLength={10}
                    value={customerPhone}
                    onChange={(event) => setCustomerPhone(event.target.value.replace(/\D/g, ""))}
                    placeholder="10-digit mobile number"
                    style={{
                      ...inputStyle,
                      paddingLeft: 40,
                      fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
                      fontWeight: 400,
                      fontSize: 16,
                      fontStyle: "normal",
                      fontVariantNumeric: "normal",
                    }}
                  />
                </div>
              </div>

              {!isPayAtTurf && !isMultiSlotUpi && (
                <div>
                  <label htmlFor="gamespot-utr" style={labelStyle}>UPI UTR / transaction reference *</label>
                  <input
                    id="gamespot-utr"
                    type="text"
                    inputMode="numeric"
                    maxLength={12}
                    value={utrNumber}
                    onChange={(event) => setUtrNumber(event.target.value.replace(/\D/g, ""))}
                    placeholder="Enter 12-digit UTR number"
                    style={{
                      ...inputStyle,
                      borderColor: utrNumber.length === 12 ? "#69b64a" : "#d8e0e8",
                      fontWeight: 700,
                      letterSpacing: 1.2,
                    }}
                  />
                  <div style={{ display: "flex", justifyContent: "space-between", marginTop: 5 }}>
                    <span style={{ color: "#819088", fontSize: 10 }}>Find this in your UPI payment receipt</span>
                    <span style={{ color: utrNumber.length === 12 ? "#25833c" : "#819088", fontSize: 10, fontWeight: 700 }}>
                      {utrNumber.length}/12
                    </span>
                  </div>
                </div>
              )}

              {isMultiSlotUpi && payment.slots && (
                <div style={{ display: "grid", gap: 10 }}>
                  <div style={{ fontSize: 11, color: "#52655c", fontWeight: 600 }}>
                    Each booked hour requires its own 12-digit UPI UTR reference:
                  </div>
                  {payment.slots.map((slot) => {
                    const val = slotUtrs[slot.slot_id] || "";
                    const slotAmt = isAdvance ? Math.round(slot.amount * 0.25) : slot.amount;
                    return (
                      <div key={slot.slot_id}>
                        <label htmlFor={`gamespot-utr-${slot.slot_id}`} style={labelStyle}>
                          UTR for {slot.start_time.slice(0, 5)} ({formatRupees(slotAmt)}) *
                        </label>
                        <input
                          id={`gamespot-utr-${slot.slot_id}`}
                          type="text"
                          inputMode="numeric"
                          maxLength={12}
                          value={val}
                          onChange={(event) =>
                            setSlotUtrs((prev) => ({
                              ...prev,
                              [slot.slot_id]: event.target.value.replace(/\D/g, ""),
                            }))
                          }
                          placeholder="Enter 12-digit UTR number"
                          style={{
                            ...inputStyle,
                            borderColor: val.length === 12 ? "#69b64a" : "#d8e0e8",
                            fontWeight: 700,
                            letterSpacing: 1.2,
                          }}
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {error && (
              <div
                role="alert"
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 8,
                  padding: "11px 12px",
                  marginTop: 13,
                  borderRadius: 10,
                  background: "#fff1f1",
                  color: "#b42323",
                  fontSize: 12,
                  lineHeight: 1.5,
                }}
              >
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{error}</span>
              </div>
            )}

            <button
              type="button"
              disabled={
                loading ||
                !customerName.trim() ||
                !/^[6-9]\d{9}$/.test(customerPhone.trim()) ||
                (!isPayAtTurf &&
                  (qrImageError ||
                    (isMultiSlotUpi
                      ? !payment.slots?.every(
                          (s) => (slotUtrs[s.slot_id] || "").trim().length === 12,
                        )
                      : utrNumber.length !== 12)))
              }
              onClick={handleConfirmBooking}
              style={{
                ...primaryButtonStyle,
                marginTop: 16,
                opacity:
                  loading ||
                  !customerName.trim() ||
                  !/^[6-9]\d{9}$/.test(customerPhone.trim()) ||
                  (!isPayAtTurf &&
                    (qrImageError ||
                      (isMultiSlotUpi
                        ? !payment.slots?.every(
                            (s) => (slotUtrs[s.slot_id] || "").trim().length === 12,
                          )
                        : utrNumber.length !== 12)))
                    ? 0.55
                    : 1,
                cursor: loading ? "wait" : "pointer",
              }}
            >
              {loading
                ? "Submitting booking..."
                : isPayAtTurf
                  ? "Confirm Booking · Pay at Turf"
                  : qrImageError
                    ? "Payment QR Not Available"
                    : "I Have Paid · Submit UTR"}
              {!loading && <ArrowRight size={17} style={{ verticalAlign: "middle", marginLeft: 7 }} />}
            </button>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                gap: 10,
                padding: "14px 2px 2px",
                marginTop: 14,
                borderTop: "1px solid #e6ece8",
              }}
            >
              <div style={{ display: "flex", gap: 8, minWidth: 0 }}>
                <MapPin size={15} style={{ color: "#72914b", flexShrink: 0, marginTop: 2 }} />
                <div style={{ minWidth: 0 }}>
                  <div style={{ color: "#89958f", fontSize: 10 }}>VENUE</div>
                  <strong style={{ display: "block", color: "#34483f", fontSize: 11, overflowWrap: "anywhere" }}>
                    {payment.venue}
                  </strong>
                </div>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <CalendarDays size={15} style={{ color: "#72914b", flexShrink: 0, marginTop: 2 }} />
                <div>
                  <div style={{ color: "#89958f", fontSize: 10 }}>DATE</div>
                  <strong style={{ color: "#34483f", fontSize: 11 }}>{formattedDate}</strong>
                </div>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <Clock3 size={15} style={{ color: "#72914b", flexShrink: 0, marginTop: 2 }} />
                <div>
                  <div style={{ color: "#89958f", fontSize: 10 }}>TIME</div>
                  <strong style={{ color: "#34483f", fontSize: 11 }}>{payment.time}</strong>
                </div>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <Banknote size={15} style={{ color: "#72914b", flexShrink: 0, marginTop: 2 }} />
                <div>
                  <div style={{ color: "#89958f", fontSize: 10 }}>PAYMENT TYPE</div>
                  <strong style={{ color: "#34483f", fontSize: 11 }}>{paymentLabel}</strong>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              style={{
                display: "block",
                margin: "13px auto 0",
                padding: 8,
                border: 0,
                background: "transparent",
                color: "#74827b",
                fontSize: 12,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Cancel and go back
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
