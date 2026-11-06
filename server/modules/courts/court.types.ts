// Allowed values of the court_type column (court1, court2, combined)
export type CourtType = "court1" | "court2" | "combined";

// Shape of a court as returned by our API.
// court_id is BIGINT -> number, amount is NUMERIC -> number,
// sport_name comes from a JOIN with the sports table (handy for the UI).
export interface Court {
  court_id: number;
  sport_id: number;
  sport_name: string;
  court_type: CourtType;
  amount: number;
  is_available: boolean;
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

// Response data of GET /api/courts
export interface PaginatedCourts {
  courts: Court[];
  pagination: PaginationMeta;
}
