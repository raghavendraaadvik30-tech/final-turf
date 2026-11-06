import type { CourtType } from "@/server/modules/courts/court.types";

// Shape of a weekly price rule as returned by our API.
// day_of_week: 0 = Sunday ... 6 = Saturday, or null = the rule applies to every day.
// court_type and sport_name come from JOINs (handy for the UI).
export interface PriceRule {
  rule_id: number;
  court_id: number;
  court_type: CourtType;
  sport_name: string;
  day_of_week: number | null;
  day_name: string; // "Every day" when day_of_week is null
  start_time: string; // "HH:MM"
  price: number;
  created_at: string;
  updated_at: string;
}

// Pagination info sent with the list API
export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  total_pages: number;
}

// Response data of GET /api/price-rules
export interface PaginatedPriceRules {
  price_rules: PriceRule[];
  pagination: PaginationMeta;
}

