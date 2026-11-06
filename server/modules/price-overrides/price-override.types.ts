import type { CourtType } from "@/server/modules/courts/court.types";

// Shape of a date-specific price override as returned by our API.
export interface PriceOverride {
  override_id: number;
  court_id: number;
  court_type?: CourtType;
  sport_name?: string;
  slot_date: string; // "YYYY-MM-DD"
  start_time: string; // "HH:MM"
  price: number;
  created_by: number | null;
  updated_at: string;
}

// Pagination info sent with the list API
export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  total_pages: number;
}

// Response data of GET /api/price-overrides
export interface PaginatedPriceOverrides {
  price_overrides: PriceOverride[];
  pagination: PaginationMeta;
}

