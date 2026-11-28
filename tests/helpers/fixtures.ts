// Shared test data used across service and route tests.

export const ADMIN_CLERK_ID = "user_admin_1";
export const CUSTOMER_CLERK_ID = "user_customer_1";
export const TURF_ID = "6f1c2a8e-3b7d-4c11-9a2e-5d4f6b8c9e01";
export const OTHER_TURF_ID = "0a9b8c7d-6e5f-4a3b-8c1d-2e3f4a5b6c7d";

export const adminAuth = {
  userId: ADMIN_CLERK_ID,
  clerkId: ADMIN_CLERK_ID,
  role: "admin" as const,
  isAdmin: true,
};

export const customerAuth = {
  userId: CUSTOMER_CLERK_ID,
  clerkId: CUSTOMER_CLERK_ID,
  role: "customer" as const,
  isAdmin: false,
};

export const adminUser = {
  user_id: 1,
  clerk_id: ADMIN_CLERK_ID,
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
};

export const customerUser = {
  user_id: 2,
  clerk_id: CUSTOMER_CLERK_ID,
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
};

export const turf = {
  turf_id: TURF_ID,
  user_id: adminUser.user_id,
  email: "owner@turf.in",
  contact_number: "9876543210",
  location: "Bengaluru",
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
};

export const court = {
  court_id: 10,
  sport_id: 1,
  sport_name: "Cricket",
  court_type: "court1" as const,
  amount: 1200,
  is_available: true,
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
};

export function makeBooking(overrides: Record<string, unknown> = {}) {
  return {
    booking_id: 100,
    slot_id: 500,
    court_id: 10,
    user_id: customerUser.user_id,
    user_name: "Ravi Kumar",
    phone_number: "9876543210",
    booking_date: "2026-12-01",
    start_time: "18:00",
    end_time: "19:00",
    total_amount: 1200,
    amount_paid: 0,
    balance_amount: 1200,
    payment_type: "full" as const,
    payment_status: "Pending" as const,
    booking_status: "Pending" as const,
    utr_number: "123456789012",
    created_at: "2026-11-28T10:00:00.000Z",
    updated_at: "2026-11-28T10:00:00.000Z",
    ...overrides,
  };
}
