// Allowed values of the closure_type column (same as the DB CHECK constraint)
export type ClosureType = "Maintenance" | "Holiday";

// Shape of a closure as returned by our API.
// closure_id is BIGINT -> number. closure_date is a plain "YYYY-MM-DD" string.
// created_by is the user_id of the admin who created it (null if that user was removed).
export interface Closure {
  closure_id: number;
  turf_id: string;
  closure_date: string;
  closure_type: ClosureType;
  title: string;
  description: string | null;
  created_by: number | null;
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

// Response data of GET /api/closures
export interface PaginatedClosures {
  closures: Closure[];
  pagination: PaginationMeta;
}

