export interface Booking {
  booking_id: number;
  slot_id: number;
  court_id: number;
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
  payment_type: "advance" | "full";
  payment_status: "Pending" | "Advance Paid" | "Paid" | "Refunded";
  booking_status: "Confirmed" | "Pending" | "Cancelled" | "Completed";
  created_at: string;
  updated_at: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  total_pages: number;
}

export interface PaginatedBookings {
  bookings: Booking[];
  pagination: PaginationMeta;
}

