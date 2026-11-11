export interface DashboardKpis {
  total_users: number;
  total_bookings: number;
  booked_time_slots: number;
  total_revenue: number;
  pending_payments: number;
}

export interface DailyBookingItem {
  date: string; // e.g. "10 Nov" or "Nov 10"
  raw_date: string; // "YYYY-MM-DD"
  cricket: number;
  football: number;
  total: number;
  [sportKey: string]: number | string;
}

export interface SportBookingItem {
  name: string;
  value: number;
  percentage: number;
  color: string;
}

export interface SportsBookingsData {
  items: SportBookingItem[];
  total: number;
  most_booked_sport: string;
}

export interface DateRangeInfo {
  from: string;
  to: string;
  label: string;
  days_count: number;
}

export interface AdminDashboardData {
  kpis: DashboardKpis;
  daily_bookings: DailyBookingItem[];
  sports_bookings: SportsBookingsData;
  date_range: DateRangeInfo;
}

