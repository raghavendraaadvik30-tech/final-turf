"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import {
  Download,
  UserRound,
  Phone,
  CircleCheck,
  CircleX,
  Clock3,
  Search,
  RefreshCw,
  Eye,
  XCircle,
  AlertCircle,
  Banknote,
  Trash2,
  Loader2,
} from "lucide-react";
import * as XLSX from "xlsx";
import type { Booking, AdminBookingStats } from "@/server/modules/bookings/booking.types";
import "../admin.css";

const formatDate = (date: string) => {
  if (!date) return "N/A";
  return new Date(`${date}T12:00:00`).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatMoney = (amount: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);

export default function Admin_Bookings() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [stats, setStats] = useState<AdminBookingStats>({
    total_bookings: 0,
    today_bookings: 0,
    pending_bookings: 0,
    confirmed_bookings: 0,
    cancelled_bookings: 0,
    completed_bookings: 0,
    total_revenue: 0,
    pending_utr_count: 0,
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const [processingId, setProcessingId] = useState<number | null>(null);
  const [processingAction, setProcessingAction] = useState<
    "accept" | "reject" | "collect" | null
  >(null);
  const [deletingSelected, setDeletingSelected] = useState(false);

  // Filters
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [paymentFilter, setPaymentFilter] = useState<string>("ALL");
  const [dateFilter, setDateFilter] = useState<string>("");

  // Modals
  const [viewBooking, setViewBooking] = useState<Booking | null>(null);

  // Pay at Turf Collection in View Modal
  const [amountToCollect, setAmountToCollect] = useState<string>("");

  // Sticky bottom horizontal scrollbar synchronized with table
  const bottomScrollRef = useRef<HTMLDivElement | null>(null);
  const tableWrapRef = useRef<HTMLDivElement | null>(null);
  const tableRef = useRef<HTMLTableElement | null>(null);
  const isSyncingRef = useRef(false);
  const [scrollWidth, setScrollWidth] = useState(0);
  const [hasOverflow, setHasOverflow] = useState(false);

  useEffect(() => {
    function measure() {
      if (tableRef.current && tableWrapRef.current) {
        const sw = tableRef.current.scrollWidth;
        const cw = tableWrapRef.current.clientWidth;
        setScrollWidth(sw);
        setHasOverflow(sw > cw);
      }
    }
    measure();
    window.addEventListener("resize", measure);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined" && tableWrapRef.current) {
      observer = new ResizeObserver(() => measure());
      observer.observe(tableWrapRef.current);
    }
    return () => {
      window.removeEventListener("resize", measure);
      observer?.disconnect();
    };
  }, [bookings, loading]);

  const handleBottomScroll = () => {
    if (isSyncingRef.current) return;
    isSyncingRef.current = true;
    if (tableWrapRef.current && bottomScrollRef.current) {
      tableWrapRef.current.scrollLeft = bottomScrollRef.current.scrollLeft;
    }
    requestAnimationFrame(() => {
      isSyncingRef.current = false;
    });
  };

  const handleTableScroll = () => {
    if (isSyncingRef.current) return;
    isSyncingRef.current = true;
    if (bottomScrollRef.current && tableWrapRef.current) {
      bottomScrollRef.current.scrollLeft = tableWrapRef.current.scrollLeft;
    }
    requestAnimationFrame(() => {
      isSyncingRef.current = false;
    });
  };

  // Multi-select for batch delete from PostgreSQL
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  const isAllSelected =
    bookings.length > 0 && selectedIds.length === bookings.length;

  const toggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(bookings.map((b) => Number(b.booking_id)));
    }
  };

  const toggleSelectOne = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  // Debounce search input to prevent per-keystroke API bursts
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const loadBookings = useCallback(
    async (options?: { silent?: boolean }) => {
      const silent = options?.silent ?? false;
      try {
        if (!silent) {
          setRefreshing(true);
        }
        setLoadError(null);

        const params = new URLSearchParams();
        params.set("limit", "100");
        if (paymentFilter !== "ALL") params.set("payment_status", paymentFilter);
        if (dateFilter) params.set("booking_date", dateFilter);
        if (debouncedSearch) params.set("search", debouncedSearch);

        const res = await fetch(`/api/admin/bookings?${params.toString()}`, {
          cache: "no-store",
        });
        const json = await res.json().catch(() => ({}));

        if (!res.ok || !json?.success) {
          throw new Error(json?.message || "Failed to load bookings");
        }

        if (json?.data?.bookings) {
          setBookings(json.data.bookings);
        }
        if (json?.data?.stats) {
          setStats(json.data.stats);
        }
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Failed to load bookings";
        if (!silent) {
          setLoadError(message);
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [paymentFilter, dateFilter, debouncedSearch]
  );

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  // Auto-sync new bookings without requiring manual refresh
  useEffect(() => {
    const interval = setInterval(() => {
      if (
        typeof document !== "undefined" &&
        document.visibilityState === "visible" &&
        processingId === null &&
        !deletingSelected
      ) {
        loadBookings({ silent: true });
      }
    }, 15_000);

    const onFocus = () => {
      if (processingId === null && !deletingSelected) {
        loadBookings({ silent: true });
      }
    };
    window.addEventListener("focus", onFocus);

    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [loadBookings, processingId, deletingSelected]);

  const handleDeleteSelected = async () => {
    if (selectedIds.length === 0 || deletingSelected) return;

    try {
      setDeletingSelected(true);
      setFeedback(null);
      const res = await fetch("/api/admin/bookings", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ booking_ids: selectedIds }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.message || "Failed to delete selected bookings");
      }
      const deletedSet = new Set(selectedIds);
      setBookings((prev) =>
        prev.filter((b) => !deletedSet.has(Number(b.booking_id)))
      );
      setSelectedIds([]);
      setFeedback({
        type: "success",
        message: data?.message || "Selected bookings deleted.",
      });
      await loadBookings({ silent: true });
    } catch (err: unknown) {
      setFeedback({
        type: "error",
        message:
          err instanceof Error
            ? err.message
            : "Failed to delete selected bookings",
      });
    } finally {
      setDeletingSelected(false);
    }
  };

  // Set default collection amount when viewBooking changes
  useEffect(() => {
    if (viewBooking) {
      const remaining = Math.max(
        0,
        viewBooking.total_amount - viewBooking.amount_paid
      );
      setAmountToCollect(String(remaining));
    }
  }, [viewBooking]);

  // Accept booking (UPI verification or Pay at Turf confirmation)
  async function handleAccept(bookingId: number) {
    if (processingId === bookingId) return;
    try {
      setProcessingId(bookingId);
      setProcessingAction("accept");
      setFeedback(null);

      const res = await fetch(`/api/admin/bookings/${bookingId}/accept`, {
        method: "PATCH",
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.message || "Failed to accept booking");
      }

      const updated: Booking | undefined = json?.data;
      if (updated) {
        setBookings((prev) =>
          prev.map((b) =>
            Number(b.booking_id) === Number(bookingId) ? updated : b
          )
        );
        if (viewBooking?.booking_id === bookingId) {
          setViewBooking(updated);
        }
      }
      setFeedback({
        type: "success",
        message: `Booking #${bookingId} accepted successfully.`,
      });
      void loadBookings({ silent: true });
    } catch (err: unknown) {
      setFeedback({
        type: "error",
        message: err instanceof Error ? err.message : "Accept failed",
      });
    } finally {
      setProcessingId(null);
      setProcessingAction(null);
    }
  }

  // Reject booking with reason
  async function handleReject(bookingId: number, defaultReason?: string) {
    if (processingId === bookingId) return;
    const reason =
      defaultReason?.trim() ||
      "Invalid UTR / Transaction not found / Rejected by administrator";
    try {
      setProcessingId(bookingId);
      setProcessingAction("reject");
      setFeedback(null);

      const res = await fetch(`/api/admin/bookings/${bookingId}/reject`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.message || "Failed to reject booking");
      }

      const updated: Booking | undefined = json?.data;
      if (updated) {
        setBookings((prev) =>
          prev.map((b) =>
            Number(b.booking_id) === Number(bookingId) ? updated : b
          )
        );
        if (viewBooking?.booking_id === bookingId) {
          setViewBooking(updated);
        }
      }
      setFeedback({
        type: "success",
        message: `Booking #${bookingId} rejected and slot released.`,
      });
      void loadBookings({ silent: true });
    } catch (err: unknown) {
      setFeedback({
        type: "error",
        message: err instanceof Error ? err.message : "Reject failed",
      });
    } finally {
      setProcessingId(null);
      setProcessingAction(null);
    }
  }

  // Mark Payment Received (Venue collection for Pay at Turf or remaining balance)
  async function handleMarkPaymentReceived(bookingId: number) {
    if (processingId === bookingId) return;
    const num = Number(amountToCollect);
    if (isNaN(num) || num <= 0) {
      setFeedback({
        type: "error",
        message: "Please enter a valid positive payment amount.",
      });
      return;
    }

    try {
      setProcessingId(bookingId);
      setProcessingAction("collect");
      setFeedback(null);

      const res = await fetch(`/api/admin/bookings/${bookingId}/collect-payment`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount_received: num }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.message || "Failed to record payment");
      }

      const updated: Booking | undefined = json?.data;
      if (updated) {
        setBookings((prev) =>
          prev.map((b) =>
            Number(b.booking_id) === Number(bookingId) ? updated : b
          )
        );
        if (viewBooking?.booking_id === bookingId) {
          setViewBooking(updated);
        }
      }
      setFeedback({
        type: "success",
        message: `Payment collected for booking #${bookingId}.`,
      });
      void loadBookings({ silent: true });
    } catch (err: unknown) {
      setFeedback({
        type: "error",
        message: err instanceof Error ? err.message : "Collection failed",
      });
    } finally {
      setProcessingId(null);
      setProcessingAction(null);
    }
  }

  function exportExcel() {
    const rows = bookings.map((item, index) => ({
      "S. No.": index + 1,
      "Booking ID": item.booking_id,
      "Customer Name": item.user_name || "N/A",
      "Phone Number": item.phone_number || "N/A",
      "Sport": item.sport_name || "N/A",
      "Court": item.court_name || item.court_type,
      "Date": item.booking_date,
      "Time": `${item.start_time} - ${item.end_time}`,
      "Total (INR)": item.total_amount,
      "Paid (INR)": item.amount_paid,
      "Balance (INR)":
        item.balance_amount ?? item.total_amount - item.amount_paid,
      "Payment Option": item.payment_type,
      "Payment Status": item.payment_status,
      "UTR Number": item.utr_number || "N/A",
      "Booking Status": item.booking_status,
      "Rejection Reason": item.payment_rejection_reason || "N/A",
      "Created At": item.created_at,
    }));

    const sheet = XLSX.utils.json_to_sheet(rows);
    sheet["!cols"] = [
      { wch: 8 },
      { wch: 12 },
      { wch: 20 },
      { wch: 15 },
      { wch: 12 },
      { wch: 16 },
      { wch: 14 },
      { wch: 16 },
      { wch: 12 },
      { wch: 12 },
      { wch: 12 },
      { wch: 15 },
      { wch: 15 },
      { wch: 18 },
      { wch: 14 },
      { wch: 24 },
      { wch: 22 },
    ];
    if (rows.length) sheet["!autofilter"] = { ref: `A1:Q${rows.length + 1}` };

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, "Bookings");
    XLSX.writeFile(
      workbook,
      `GameSpot_Bookings_${new Date().toISOString().slice(0, 10)}.xlsx`
    );
  }

  return (
    <section className="gs-bookings-section">
      {/* TOOLBAR */}
      <div className="gs-bookings-toolbar">
        <div>
          <h1 style={{ fontSize: "28px", fontWeight: 800, color: "#1F2937", margin: 0, letterSpacing: "-0.5px" }}>
            Bookings
          </h1>
          <p style={{ margin: "4px 0 0", color: "#6B7280", fontSize: "14px" }}>
            Overview and management of customer bookings
          </p>
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <button
            type="button"
            className="gs-export-button"
            style={{
              background: "#f8fafc",
              color: "#334155",
              border: "1px solid #cbd5e1",
            }}
            onClick={() => loadBookings()}
            disabled={refreshing}
          >
            <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />{" "}
            Refresh
          </button>
          <button
            type="button"
            className="gs-export-button"
            onClick={exportExcel}
          >
            <Download size={18} /> Export Excel
          </button>
        </div>
      </div>

      {/* KPI METRICS CARDS */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
          gap: 12,
          marginBottom: 20,
        }}
      >
        <div
          style={{
            background: "#ffffff",
            padding: "14px 16px",
            borderRadius: 12,
            border: "1px solid #e2e8f0",
          }}
        >
          <span style={{ fontSize: 12, color: "#64748b", fontWeight: 600 }}>
            Total Bookings
          </span>
          <h3
            style={{
              fontSize: 24,
              fontWeight: 800,
              color: "#0f172a",
              margin: "4px 0 0",
            }}
          >
            {stats.total_bookings}
          </h3>
        </div>
        <div
          style={{
            background: "#f0fdf4",
            padding: "14px 16px",
            borderRadius: 12,
            border: "1px solid #bbf7d0",
          }}
        >
          <span style={{ fontSize: 12, color: "#166534", fontWeight: 600 }}>
            Today's Bookings
          </span>
          <h3
            style={{
              fontSize: 24,
              fontWeight: 800,
              color: "#15803d",
              margin: "4px 0 0",
            }}
          >
            {stats.today_bookings}
          </h3>
        </div>
        <div
          style={{
            background: "#fef3c7",
            padding: "14px 16px",
            borderRadius: 12,
            border: "1px solid #fde68a",
          }}
        >
          <span style={{ fontSize: 12, color: "#92400e", fontWeight: 600 }}>
            Pending Bookings
          </span>
          <h3
            style={{
              fontSize: 24,
              fontWeight: 800,
              color: "#b45309",
              margin: "4px 0 0",
            }}
          >
            {stats.pending_bookings}
          </h3>
        </div>
        <div
          style={{
            background: "#eff6ff",
            padding: "14px 16px",
            borderRadius: 12,
            border: "1px solid #bfdbfe",
          }}
        >
          <span style={{ fontSize: 12, color: "#1e40af", fontWeight: 600 }}>
            Confirmed Bookings
          </span>
          <h3
            style={{
              fontSize: 24,
              fontWeight: 800,
              color: "#1d4ed8",
              margin: "4px 0 0",
            }}
          >
            {stats.confirmed_bookings}
          </h3>
        </div>
        <div
          style={{
            background: "#fef2f2",
            padding: "14px 16px",
            borderRadius: 12,
            border: "1px solid #fecaca",
          }}
        >
          <span style={{ fontSize: 12, color: "#991b1b", fontWeight: 600 }}>
            Cancelled Bookings
          </span>
          <h3
            style={{
              fontSize: 24,
              fontWeight: 800,
              color: "#b91c1c",
              margin: "4px 0 0",
            }}
          >
            {stats.cancelled_bookings}
          </h3>
        </div>
        <div
          style={{
            background: "#ecfdf5",
            padding: "14px 16px",
            borderRadius: 12,
            border: "1px solid #a7f3d0",
          }}
        >
          <span style={{ fontSize: 12, color: "#065f46", fontWeight: 600 }}>
            Verified Revenue
          </span>
          <h3
            style={{
              fontSize: 22,
              fontWeight: 800,
              color: "#047857",
              margin: "4px 0 0",
            }}
          >
            {formatMoney(stats.total_revenue)}
          </h3>
        </div>
        <div
          style={{
            background: stats.pending_utr_count > 0 ? "#fff7ed" : "#f8fafc",
            padding: "14px 16px",
            borderRadius: 12,
            border:
              stats.pending_utr_count > 0
                ? "2px solid #ea580c"
                : "1px solid #e2e8f0",
          }}
        >
          <span
            style={{
              fontSize: 12,
              color: stats.pending_utr_count > 0 ? "#9a3412" : "#64748b",
              fontWeight: 700,
            }}
          >
            Pending UTR Verify
          </span>
          <h3
            style={{
              fontSize: 24,
              fontWeight: 800,
              color: stats.pending_utr_count > 0 ? "#c2410c" : "#0f172a",
              margin: "4px 0 0",
            }}
          >
            {stats.pending_utr_count}
          </h3>
        </div>
      </div>

      {/* FILTER & SEARCH CONTROLS */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 12,
          alignItems: "center",
          background: "#ffffff",
          padding: "14px 16px",
          borderRadius: 12,
          border: "1px solid #e2e8f0",
          marginBottom: 16,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            flex: "1 1 240px",
            background: "#f8fafc",
            padding: "8px 12px",
            borderRadius: 8,
            border: "1px solid #cbd5e1",
          }}
        >
          <Search size={16} color="#64748b" />
          <input
            type="text"
            placeholder="Search by customer, phone, UTR, or ID..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{
              border: "none",
              outline: "none",
              background: "transparent",
              width: "100%",
              fontSize: 13,
            }}
          />
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <label style={{ fontSize: 12, fontWeight: 600, color: "#475569" }}>
            Date:
          </label>
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            style={{
              padding: "6px 10px",
              borderRadius: 6,
              border: "1px solid #cbd5e1",
              fontSize: 13,
            }}
          />
          {dateFilter && (
            <button
              type="button"
              onClick={() => setDateFilter("")}
              style={{
                padding: "4px 8px",
                fontSize: 11,
                background: "#e2e8f0",
                borderRadius: 4,
                border: "none",
                cursor: "pointer",
              }}
            >
              Clear
            </button>
          )}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <label style={{ fontSize: 12, fontWeight: 600, color: "#475569" }}>
            Payment:
          </label>
          <select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            style={{
              padding: "6px 10px",
              borderRadius: 6,
              border: "1px solid #cbd5e1",
              fontSize: 13,
            }}
          >
            <option value="ALL">All Payments</option>
            <option value="Pending">Pending</option>
            <option value="Advance Paid">Advance Paid</option>
            <option value="Paid">Paid</option>
            <option value="Rejected">Rejected</option>
            <option value="Refunded">Refunded</option>
          </select>
        </div>
      </div>

      {/* FEEDBACK & ERROR BANNERS */}
      {feedback && (
        <div
          role="status"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
            padding: "10px 14px",
            borderRadius: 10,
            marginBottom: 14,
            background: feedback.type === "success" ? "#f0fdf4" : "#fef2f2",
            border:
              feedback.type === "success"
                ? "1px solid #bbf7d0"
                : "1px solid #fecaca",
            color: feedback.type === "success" ? "#166534" : "#991b1b",
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
            {feedback.type === "success" ? (
              <CircleCheck size={16} />
            ) : (
              <AlertCircle size={16} />
            )}
            {feedback.message}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            style={{
              border: "none",
              background: "transparent",
              cursor: "pointer",
              color: "inherit",
              fontWeight: 700,
            }}
          >
            Dismiss
          </button>
        </div>
      )}

      {loadError && (
        <div
          role="alert"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
            padding: "10px 14px",
            borderRadius: 10,
            marginBottom: 14,
            background: "#fef2f2",
            border: "1px solid #fecaca",
            color: "#991b1b",
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <AlertCircle size={16} />
            {loadError}
          </span>
          <button
            type="button"
            onClick={() => loadBookings()}
            style={{
              border: "none",
              background: "#dc2626",
              color: "#fff",
              borderRadius: 6,
              padding: "5px 12px",
              cursor: "pointer",
              fontWeight: 700,
              fontSize: 12,
            }}
          >
            Retry
          </button>
        </div>
      )}

      {/* BOOKINGS TABLE */}
      <div className="gs-bookings-card">
        <div className="gs-bookings-card-heading">
          <div>
            <h2>Booking Management</h2>
            <p>View, verify, and manage customer bookings.</p>
          </div>
          {selectedIds.length > 0 && (
            <button
              type="button"
              onClick={handleDeleteSelected}
              disabled={deletingSelected}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                background: "#dc2626",
                color: "#ffffff",
                border: "none",
                borderRadius: 8,
                padding: "8px 16px",
                fontWeight: 700,
                fontSize: 13,
                cursor: deletingSelected ? "not-allowed" : "pointer",
                opacity: deletingSelected ? 0.7 : 1,
                boxShadow: "0 2px 6px rgba(220, 38, 38, 0.3)",
              }}
            >
              <Trash2 size={16} />
              {deletingSelected
                ? "Deleting..."
                : `Delete Selected (${selectedIds.length})`}
            </button>
          )}
        </div>

        <div
          ref={tableWrapRef}
          onScroll={handleTableScroll}
          className="gs-table-wrap"
        >
          <table ref={tableRef} className="gs-bookings-table">
            <thead>
              <tr>
                <th
                  style={{
                    width: 44,
                    textAlign: "center",
                    padding: "15px 8px",
                    cursor: "pointer",
                  }}
                  onClick={(e) => {
                    if ((e.target as HTMLElement).tagName !== "INPUT") {
                      toggleSelectAll();
                    }
                  }}
                >
                  <input
                    type="checkbox"
                    checked={isAllSelected}
                    onChange={toggleSelectAll}
                    title={isAllSelected ? "Deselect all" : "Select all"}
                    aria-label="Select all bookings"
                    style={{
                      width: 17,
                      height: 17,
                      cursor: "pointer",
                      accentColor: "#58A900",
                    }}
                  />
                </th>
                <th>Booking ID</th>
                <th>Customer</th>
                <th>Phone</th>
                <th>Court</th>
                <th>Sport</th>
                <th>Date</th>
                <th>Time</th>
                <th>Total</th>
                <th>Paid</th>
                <th>Balance</th>
                <th>Option</th>
                <th>UTR</th>
                <th>Payment</th>
                <th>Booking</th>
                {/* ACTION COLUMN CONTAINS ONLY VIEW, ACCEPT, REJECT */}
                <th style={{ textAlign: "center", minWidth: 200 }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={16} className="gs-empty-state">
                    Loading...
                  </td>
                </tr>
              ) : bookings.length === 0 ? (
                <tr>
                  <td colSpan={16} className="gs-empty-state">
                    No bookings found matching your filters.
                  </td>
                </tr>
              ) : (
                bookings.map((booking) => {
                  const isPendingApproval =
                    booking.booking_status === "Pending";
                  const isConfirmed =
                    booking.booking_status === "Confirmed";
                  const isCancelled =
                    booking.booking_status === "Cancelled";
                  const isSelected = selectedIds.includes(
                    Number(booking.booking_id)
                  );

                  const isRowProcessing =
                    processingId === Number(booking.booking_id);
                  const isAccepting =
                    isRowProcessing && processingAction === "accept";
                  const isRejecting =
                    isRowProcessing && processingAction === "reject";

                  return (
                    <tr
                      key={booking.booking_id}
                      className={isSelected ? "row-selected" : ""}
                    >
                      <td
                        style={{
                          textAlign: "center",
                          padding: "10px 8px",
                          cursor: "pointer",
                        }}
                        onClick={(e) => {
                          if ((e.target as HTMLElement).tagName !== "INPUT") {
                            toggleSelectOne(Number(booking.booking_id));
                          }
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() =>
                            toggleSelectOne(Number(booking.booking_id))
                          }
                          aria-label={`Select booking #${booking.booking_id}`}
                          style={{
                            width: 17,
                            height: 17,
                            cursor: "pointer",
                            accentColor: "#58A900",
                          }}
                        />
                      </td>
                      <td style={{ fontWeight: 700, color: "#4f46e5" }}>
                        #{booking.booking_id}
                      </td>
                      <td>
                        <div className="gs-user-cell">
                          <span className="gs-user-icon">
                            <UserRound size={17} />
                          </span>
                          <strong>{booking.user_name || "Customer"}</strong>
                        </div>
                      </td>
                      <td>
                        <div className="gs-icon-cell">
                          <Phone size={15} />
                          <span>{booking.phone_number || "N/A"}</span>
                        </div>
                      </td>
                      <td>
                        <span className="gs-court-pill">
                          {booking.court_name || booking.court_type}
                        </span>
                      </td>
                      <td>
                        <span className="gs-sport-cell">
                          {booking.sport_name || "Turf"}
                        </span>
                      </td>
                      <td>
                        <span style={{ fontSize: 12, fontWeight: 600 }}>
                          {formatDate(booking.booking_date)}
                        </span>
                      </td>
                      <td>
                        <span style={{ fontSize: 12 }}>
                          {booking.start_time} – {booking.end_time}
                        </span>
                      </td>
                      <td style={{ fontWeight: 700 }}>
                        {formatMoney(booking.total_amount)}
                      </td>
                      <td
                        style={{
                          color:
                            booking.amount_paid > 0 ? "#16a34a" : "#b45309",
                          fontWeight: 700,
                        }}
                      >
                        {formatMoney(booking.amount_paid)}
                      </td>
                      <td
                        style={{
                          color:
                            (booking.balance_amount ?? 0) > 0
                              ? "#ea580c"
                              : "#16a34a",
                          fontWeight: 700,
                        }}
                      >
                        {formatMoney(
                          booking.balance_amount ??
                            Math.max(
                              0,
                              booking.total_amount - booking.amount_paid
                            )
                        )}
                      </td>
                      <td>
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            background:
                              booking.payment_type === "pay_at_turf"
                                ? "#fef3c7"
                                : "#eff6ff",
                            color:
                              booking.payment_type === "pay_at_turf"
                                ? "#92400e"
                                : "#1e40af",
                            padding: "3px 7px",
                            borderRadius: 6,
                          }}
                        >
                          {booking.payment_type === "pay_at_turf"
                            ? "Pay at Turf"
                            : booking.payment_type === "advance"
                            ? "25% Advance"
                            : "100% Full"}
                        </span>
                      </td>
                      <td>
                        {booking.utr_number ? (
                          <span
                            style={{
                              fontFamily: "monospace",
                              fontWeight: 700,
                              background:
                                booking.payment_status === "Pending"
                                  ? "#fef3c7"
                                  : "#f1f5f9",
                              color:
                                booking.payment_status === "Pending"
                                  ? "#92400e"
                                  : "#334155",
                              padding: "3px 6px",
                              borderRadius: 4,
                              fontSize: 11,
                            }}
                          >
                            {booking.utr_number}
                          </span>
                        ) : (
                          <span style={{ color: "#94a3b8", fontSize: 11 }}>
                            --
                          </span>
                        )}
                      </td>
                      <td>
                        <span
                          className={`gs-status-pill ${booking.payment_status
                            .toLowerCase()
                            .replaceAll(" ", "-")}`}
                          style={{
                            background:
                              booking.payment_status === "Paid"
                                ? "#dcfce7"
                                : booking.payment_status === "Advance Paid"
                                ? "#e0e7ff"
                                : booking.payment_status === "Rejected"
                                ? "#fee2e2"
                                : "#fef3c7",
                            color:
                              booking.payment_status === "Paid"
                                ? "#166534"
                                : booking.payment_status === "Advance Paid"
                                ? "#3730a3"
                                : booking.payment_status === "Rejected"
                                ? "#991b1b"
                                : "#92400e",
                          }}
                        >
                          {booking.payment_status}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`gs-status-pill ${booking.booking_status.toLowerCase()}`}
                        >
                          {booking.booking_status === "Confirmed" && (
                            <CircleCheck size={14} />
                          )}
                          {booking.booking_status === "Pending" && (
                            <Clock3 size={14} />
                          )}
                          {booking.booking_status === "Cancelled" && (
                            <CircleX size={14} />
                          )}
                          {booking.booking_status}
                        </span>
                      </td>

                      {/* ACTION COLUMN: ONLY VIEW, ACCEPT, REJECT */}
                      <td>
                        <div
                          style={{
                            display: "flex",
                            gap: 6,
                            justifyContent: "center",
                            alignItems: "center",
                          }}
                        >
                          {/* 1. VIEW */}
                          <button
                            type="button"
                            title="View Booking Details"
                            onClick={() => setViewBooking(booking)}
                            style={{
                              background: "#f1f5f9",
                              border: "1px solid #cbd5e1",
                              borderRadius: 6,
                              padding: "5px 9px",
                              cursor: "pointer",
                              display: "flex",
                              alignItems: "center",
                              gap: 4,
                              fontSize: 12,
                              fontWeight: 600,
                              color: "#334155",
                            }}
                          >
                            <Eye size={14} /> View
                          </button>

                          {/* 2. ACCEPT */}
                          <button
                            type="button"
                            title={
                              isConfirmed
                                ? "Booking already accepted"
                                : isCancelled
                                ? "Cancelled booking cannot be accepted"
                                : "Accept Booking"
                            }
                            disabled={!isPendingApproval || isRowProcessing}
                            onClick={() => handleAccept(booking.booking_id)}
                            style={{
                              background: isPendingApproval ? "#16a34a" : "#e2e8f0",
                              border: "none",
                              borderRadius: 6,
                              padding: "5px 10px",
                              cursor:
                                isPendingApproval && !isRowProcessing
                                  ? "pointer"
                                  : "not-allowed",
                              color: isPendingApproval ? "#ffffff" : "#94a3b8",
                              fontSize: 12,
                              fontWeight: 700,
                              display: "flex",
                              alignItems: "center",
                              gap: 4,
                              opacity: isAccepting ? 0.85 : 1,
                            }}
                          >
                            {isAccepting ? (
                              <>
                                <Loader2 size={14} className="animate-spin" /> Accepting...
                              </>
                            ) : (
                              <>
                                <CircleCheck size={14} /> Accept
                              </>
                            )}
                          </button>

                          {/* 3. REJECT */}
                          <button
                            type="button"
                            title={
                              isCancelled
                                ? "Booking already cancelled"
                                : "Reject Booking"
                            }
                            disabled={isCancelled || isRowProcessing}
                            onClick={() => {
                              const reason = booking.utr_number
                                ? "Invalid UTR / Transaction not found in bank statement"
                                : "Slot unavailable / Request rejected by administrator";
                              handleReject(booking.booking_id, reason);
                            }}
                            style={{
                              background: !isCancelled ? "#dc2626" : "#e2e8f0",
                              border: "none",
                              borderRadius: 6,
                              padding: "5px 10px",
                              cursor:
                                !isCancelled && !isRowProcessing
                                  ? "pointer"
                                  : "not-allowed",
                              color: !isCancelled ? "#ffffff" : "#94a3b8",
                              fontSize: 12,
                              fontWeight: 700,
                              display: "flex",
                              alignItems: "center",
                              gap: 4,
                              opacity: isRejecting ? 0.85 : 1,
                            }}
                          >
                            {isRejecting ? (
                              <>
                                <Loader2 size={14} className="animate-spin" /> Rejecting...
                              </>
                            ) : (
                              <>
                                <CircleX size={14} /> Reject
                              </>
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* STICKY BOTTOM HORIZONTAL SCROLLBAR */}
        {hasOverflow && (
          <div
            ref={bottomScrollRef}
            onScroll={handleBottomScroll}
            className="gs-bottom-sticky-scrollbar"
            title="Scroll horizontally"
          >
            <div style={{ width: scrollWidth, height: 1 }} />
          </div>
        )}

        <div className="gs-bookings-footer">
          Showing {bookings.length} booking{bookings.length === 1 ? "" : "s"}
        </div>
      </div>

      {/* VIEW DETAILS & INVOICE MODAL */}
      {viewBooking && (
        <div className="cancel-overlay" onClick={() => setViewBooking(null)}>
          <div
            className="cancel-modal"
            style={{ maxWidth: 560, maxHeight: "90vh", overflowY: "auto" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 16,
              }}
            >
              <div>
                <h2
                  style={{
                    fontSize: 20,
                    fontWeight: 800,
                    margin: 0,
                    color: "#0f172a",
                  }}
                >
                  Booking Details #{viewBooking.booking_id}
                </h2>
                <span
                  style={{
                    fontSize: 12,
                    color: "#64748b",
                    display: "block",
                    marginTop: 2,
                  }}
                >
                  Complete customer, slot &amp; payment information
                </span>
              </div>
              <button
                type="button"
                onClick={() => setViewBooking(null)}
                style={{
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  color: "#64748b",
                }}
              >
                <XCircle size={22} />
              </button>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 12,
                fontSize: 13,
                marginBottom: 16,
              }}
            >
              <div>
                <span style={{ color: "#64748b" }}>Customer:</span>
                <p
                  style={{
                    margin: "2px 0 0",
                    fontWeight: 700,
                    color: "#0f172a",
                  }}
                >
                  {viewBooking.user_name || "N/A"}
                </p>
              </div>
              <div>
                <span style={{ color: "#64748b" }}>Phone Number:</span>
                <p
                  style={{
                    margin: "2px 0 0",
                    fontWeight: 700,
                    color: "#0f172a",
                  }}
                >
                  {viewBooking.phone_number || "N/A"}
                </p>
              </div>
              <div>
                <span style={{ color: "#64748b" }}>Court &amp; Sport:</span>
                <p
                  style={{
                    margin: "2px 0 0",
                    fontWeight: 700,
                    color: "#0f172a",
                  }}
                >
                  {viewBooking.court_name || viewBooking.court_type} (
                  {viewBooking.sport_name})
                </p>
              </div>
              <div>
                <span style={{ color: "#64748b" }}>Date &amp; Time:</span>
                <p
                  style={{
                    margin: "2px 0 0",
                    fontWeight: 700,
                    color: "#0f172a",
                  }}
                >
                  {formatDate(viewBooking.booking_date)}
                  <br />
                  {viewBooking.start_time} – {viewBooking.end_time}
                </p>
              </div>
              <div>
                <span style={{ color: "#64748b" }}>Total Amount:</span>
                <p
                  style={{
                    margin: "2px 0 0",
                    fontWeight: 800,
                    color: "#0f172a",
                    fontSize: 15,
                  }}
                >
                  {formatMoney(viewBooking.total_amount)}
                </p>
              </div>
              <div>
                <span style={{ color: "#64748b" }}>Amount Paid:</span>
                <p
                  style={{
                    margin: "2px 0 0",
                    fontWeight: 800,
                    color: "#16a34a",
                    fontSize: 15,
                  }}
                >
                  {formatMoney(viewBooking.amount_paid)}
                </p>
              </div>
              <div>
                <span style={{ color: "#64748b" }}>Remaining Balance:</span>
                <p
                  style={{
                    margin: "2px 0 0",
                    fontWeight: 800,
                    color: "#ea580c",
                  }}
                >
                  {formatMoney(
                    viewBooking.balance_amount ??
                      Math.max(
                        0,
                        viewBooking.total_amount - viewBooking.amount_paid
                      )
                  )}
                </p>
              </div>
              <div>
                <span style={{ color: "#64748b" }}>Payment Option:</span>
                <p
                  style={{
                    margin: "2px 0 0",
                    fontWeight: 700,
                    color: "#0f172a",
                  }}
                >
                  {viewBooking.payment_type === "pay_at_turf"
                    ? "Pay at Turf"
                    : viewBooking.payment_type === "advance"
                    ? "25% Advance Payment (UPI)"
                    : "100% Full Payment (UPI)"}
                </p>
              </div>
              <div>
                <span style={{ color: "#64748b" }}>UTR Number:</span>
                <p
                  style={{
                    margin: "2px 0 0",
                    fontWeight: 800,
                    fontFamily: "monospace",
                    color: "#4f46e5",
                    fontSize: 14,
                  }}
                >
                  {viewBooking.utr_number || "None"}
                </p>
              </div>
              <div>
                <span style={{ color: "#64748b" }}>Payment Status:</span>
                <p
                  style={{
                    margin: "2px 0 0",
                    fontWeight: 700,
                    color:
                      viewBooking.payment_status === "Paid"
                        ? "#16a34a"
                        : viewBooking.payment_status === "Rejected"
                        ? "#dc2626"
                        : "#b45309",
                  }}
                >
                  {viewBooking.payment_type === "pay_at_turf" &&
                  viewBooking.payment_status === "Pending"
                    ? "Payment Pending – Pay at Turf"
                    : viewBooking.payment_status}
                </p>
              </div>
              <div>
                <span style={{ color: "#64748b" }}>Booking Status:</span>
                <p style={{ margin: "2px 0 0", fontWeight: 700 }}>
                  {viewBooking.booking_status}
                </p>
              </div>
              <div>
                <span style={{ color: "#64748b" }}>Created At:</span>
                <p style={{ margin: "2px 0 0", color: "#64748b" }}>
                  {viewBooking.created_at
                    ? new Date(viewBooking.created_at).toLocaleString("en-IN")
                    : "N/A"}
                </p>
              </div>
            </div>

            {/* Rejection / Cancellation Notes */}
            {viewBooking.payment_rejection_reason && (
              <div
                style={{
                  background: "#fef2f2",
                  padding: "10px 12px",
                  borderRadius: 8,
                  border: "1px solid #fecaca",
                  marginBottom: 16,
                }}
              >
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    color: "#991b1b",
                    display: "block",
                  }}
                >
                  Payment Rejection Reason:
                </span>
                <p
                  style={{
                    margin: "4px 0 0",
                    fontSize: 13,
                    color: "#b91c1c",
                    fontWeight: 600,
                  }}
                >
                  {viewBooking.payment_rejection_reason}
                </p>
              </div>
            )}

            {viewBooking.cancel_reason &&
              !viewBooking.payment_rejection_reason && (
                <div
                  style={{
                    background: "#fef2f2",
                    padding: "10px 12px",
                    borderRadius: 8,
                    border: "1px solid #fecaca",
                    marginBottom: 16,
                  }}
                >
                  <span
                    style={{ fontSize: 12, fontWeight: 700, color: "#991b1b" }}
                  >
                    Cancellation Reason:
                  </span>
                  <p
                    style={{
                      margin: "4px 0 0",
                      fontSize: 13,
                      color: "#b91c1c",
                    }}
                  >
                    {viewBooking.cancel_reason}
                  </p>
                  {viewBooking.cancelled_at && (
                    <small style={{ color: "#ef4444" }}>
                      Cancelled on:{" "}
                      {new Date(viewBooking.cancelled_at).toLocaleString(
                        "en-IN"
                      )}
                    </small>
                  )}
                </div>
              )}

            {/* SECTION E: MARK PAYMENT RECEIVED (Venue collection) */}
            {viewBooking.booking_status === "Confirmed" &&
              viewBooking.payment_status !== "Paid" && (
                <div
                  style={{
                    background: "#f0fdf4",
                    border: "1px solid #bbf7d0",
                    borderRadius: 10,
                    padding: "14px 16px",
                    marginBottom: 16,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      marginBottom: 8,
                    }}
                  >
                    <Banknote size={18} color="#16a34a" />
                    <strong style={{ fontSize: 14, color: "#166534" }}>
                      Mark Payment Received (Venue Collection)
                    </strong>
                  </div>
                  <p
                    style={{
                      fontSize: 12,
                      color: "#15803d",
                      margin: "0 0 10px 0",
                    }}
                  >
                    When customer pays remaining balance at the venue desk,
                    enter the amount received below to update the payment status
                    to Paid.
                  </p>

                  <div style={{ display: "flex", gap: 10 }}>
                    <div style={{ flex: 1 }}>
                      <input
                        type="number"
                        min="1"
                        max={
                          viewBooking.total_amount - viewBooking.amount_paid
                        }
                        value={amountToCollect}
                        onChange={(e) => setAmountToCollect(e.target.value)}
                        placeholder="Amount received (₹)"
                        style={{
                          width: "100%",
                          padding: "8px 10px",
                          borderRadius: 6,
                          border: "1px solid #86efac",
                          fontSize: 14,
                          fontWeight: 700,
                        }}
                      />
                    </div>
                    <button
                      type="button"
                      disabled={
                        processingId === viewBooking.booking_id &&
                        processingAction === "collect"
                      }
                      onClick={() =>
                        handleMarkPaymentReceived(viewBooking.booking_id)
                      }
                      style={{
                        background: "#16a34a",
                        color: "#ffffff",
                        padding: "8px 14px",
                        borderRadius: 6,
                        border: "none",
                        fontWeight: 700,
                        cursor:
                          processingId === viewBooking.booking_id &&
                          processingAction === "collect"
                            ? "not-allowed"
                            : "pointer",
                        fontSize: 13,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {processingId === viewBooking.booking_id &&
                      processingAction === "collect"
                        ? "Saving..."
                        : "Mark Payment Received"}
                    </button>
                  </div>
                </div>
              )}

            {/* Actions footer */}
            <div
              style={{
                display: "flex",
                gap: 10,
                justifyContent: "flex-end",
                alignItems: "center",
                marginTop: 20,
              }}
            >
              <button
                type="button"
                className="cancel-keep-btn"
                style={{ width: "auto", margin: 0, padding: "8px 20px" }}
                onClick={() => setViewBooking(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CONFIRM ACCEPT MODAL & REJECT MODAL REMOVED: 1-click direct actions */}
    </section>
  );
}
