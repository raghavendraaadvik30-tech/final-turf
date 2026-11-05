// Shape of a turf as returned by our API.
// turf_id is UUID (string). user_id is the owner (nullable in the table).
// Dates are ISO strings.
export interface Turf {
  turf_id: string;
  user_id: number | null;
  email: string;
  contact_number: string;
  location: string;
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

// Response data of GET /api/turfs
export interface PaginatedTurfs {
  turfs: Turf[];
  pagination: PaginationMeta;
}
