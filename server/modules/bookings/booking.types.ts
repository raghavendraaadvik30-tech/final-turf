export interface Booking {
  booking_id: number;
  slot_id: number;
  court_id: number;
  court_name?: string;
  court_type?: string;
  sport_name?: string;
  user_id: number | null;
  user_name: string | null;
  phone_number: string | null;
  booking_date: string; // "YYYY-MM-DD"
  start_time: string; // "HH:MM"
  end_time: string; // "HH:MM"
  total_amount: number;
  amount_paid: number;
  balance_amount?: number;
  payment_type: "advance" | "full" | "pay_at_turf";
  payment_status: "Pending" | "Advance Paid" | "Paid" | "Rejected" | "Refunded";
  booking_status: "Pending" | "Confirmed" | "Cancelled" | "Completed";
  utr_number?: string | null;
  payment_rejection_reason?: string | null;
  cancelled_at?: string | null;
  cancel_reason?: string | null;
  created_at: string;
  updated_at: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  total_pages: number;
}

export interface AdminBookingStats {
  total_bookings: number;
  today_bookings: number;
  pending_bookings: number;
  confirmed_bookings: number;
  cancelled_bookings: number;
  completed_bookings: number;
  total_revenue: number;
  pending_utr_count: number;
}

export interface PaginatedBookings {
  bookings: Booking[];
  pagination: PaginationMeta;
  stats?: AdminBookingStats;
}
