import { pool } from "@/server/db/pool";
import type { DashboardKpis } from "./dashboard.types";

export interface DailyBookingRow {
  booking_date: string;
  sport_name: string;
  booking_count: number;
}

export interface SportBookingRow {
  sport_id: string;
  sport_name: string;
  booking_count: number;
}

export const dashboardRepository = {
  async getTotalUsers(): Promise<number> {
    const { rows } = await pool.query<{ total_users: string }>(
      "SELECT COUNT(*)::text AS total_users FROM users"
    );
    return Number(rows[0]?.total_users || 0);
  },

  async getKpis(from: string, to: string): Promise<Omit<DashboardKpis, "total_users">> {
    const query = `
      SELECT
        COUNT(*)::text AS total_bookings,
        COUNT(DISTINCT slot_id)::text AS booked_time_slots,
        COALESCE(SUM(amount_paid), 0)::text AS total_revenue,
        COALESCE(SUM(
          CASE
            WHEN payment_status = 'Pending' THEN total_amount
            WHEN payment_status = 'Advance Paid' THEN (total_amount - amount_paid)
            ELSE 0
          END
        ), 0)::text AS pending_payments
      FROM bookings
      WHERE booking_status <> 'Cancelled'
        AND booking_date >= $1
        AND booking_date <= $2
    `;

    const { rows } = await pool.query<{
      total_bookings: string;
      booked_time_slots: string;
      total_revenue: string;
      pending_payments: string;
    }>(query, [from, to]);

    const row = rows[0];

    return {
      total_bookings: Number(row?.total_bookings || 0),
      booked_time_slots: Number(row?.booked_time_slots || 0),
      total_revenue: Number(row?.total_revenue || 0),
      pending_payments: Number(row?.pending_payments || 0),
    };
  },

  async getDailyBookings(from: string, to: string): Promise<DailyBookingRow[]> {
    const query = `
      SELECT 
        TO_CHAR(b.booking_date, 'YYYY-MM-DD') AS booking_date,
        LOWER(TRIM(s.sport_name)) AS sport_name,
        COUNT(*)::int AS booking_count
      FROM bookings b
      JOIN turf_courts tc ON tc.court_id = b.court_id
      JOIN sports s ON s.sport_id = tc.sport_id
      WHERE b.booking_status <> 'Cancelled'
        AND b.booking_date >= $1
        AND b.booking_date <= $2
      GROUP BY b.booking_date, LOWER(TRIM(s.sport_name))
      ORDER BY b.booking_date ASC
    `;

    const { rows } = await pool.query<DailyBookingRow>(query, [from, to]);
    return rows;
  },

  async getSportsBookings(from: string, to: string): Promise<SportBookingRow[]> {
    const query = `
      SELECT 
        s.sport_id::text,
        INITCAP(TRIM(s.sport_name)) AS sport_name,
        COUNT(b.booking_id)::int AS booking_count
      FROM sports s
      LEFT JOIN turf_courts tc ON tc.sport_id = s.sport_id
      LEFT JOIN bookings b ON b.court_id = tc.court_id 
        AND b.booking_status <> 'Cancelled'
        AND b.booking_date >= $1
        AND b.booking_date <= $2
      GROUP BY s.sport_id, s.sport_name
      ORDER BY booking_count DESC, s.sport_name ASC
    `;

    const { rows } = await pool.query<SportBookingRow>(query, [from, to]);
    return rows;
  },
};

