// Shape of a sport as returned by our API.
// sport_id is BIGINT in DB, converted to number. created_at is an ISO string.
export interface Sport {
  sport_id: number;
  sport_name: string;
  created_at: string;
}

// Pagination info sent with the list API
export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  total_pages: number;
}

// Response data of GET /api/sports
export interface PaginatedSports {
  sports: Sport[];
  pagination: PaginationMeta;
}

