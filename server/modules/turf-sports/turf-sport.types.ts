// Shape of a turf-sport link as returned by our API.
// turf_sport_id and sport_id are BIGINT -> number.
// sport_name comes from a JOIN with the sports table (handy for the UI).
export interface TurfSport {
  turf_sport_id: number;
  turf_id: string;
  sport_id: number;
  sport_name: string;
  is_available: boolean;
  created_at: string;
}

// Pagination info sent with the list API
export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  total_pages: number;
}

// Response data of GET /api/turf-sports
export interface PaginatedTurfSports {
  turf_sports: TurfSport[];
  pagination: PaginationMeta;
}

