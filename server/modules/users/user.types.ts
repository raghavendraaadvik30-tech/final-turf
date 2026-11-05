// Shape of a user as returned by our API.
// Matches the `users` table, but BIGINT and TIMESTAMPTZ are converted:
// user_id -> number, dates -> ISO strings (e.g. "2026-11-01T10:30:00.000Z")
export interface User {
  user_id: number;
  clerk_id: string;
  created_at: string;
  updated_at: string;
}

// Pagination info sent with the list API.
// Frontend uses this to show page buttons and total count.
export interface PaginationMeta {
  page: number; // current page
  limit: number; // items per page
  total: number; // total matching users in DB
  total_pages: number; // Math.ceil(total / limit)
}

// Response data of GET /api/users
export interface PaginatedUsers {
  users: User[];
  pagination: PaginationMeta;
}