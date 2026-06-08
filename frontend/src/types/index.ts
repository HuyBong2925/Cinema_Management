export interface Movie {
  name: string;
  title: string;
  poster_url: string;
  trailer_url: string;
  age_restriction: string;
  duration: number;
  release_date: string;
  status: string;
  description?: string;
  language?: string;
}

export interface Showtime {
  name: string;
  room: string;
  start_time: string;
  end_time: string;
  base_price: number;
}

export interface Seat {
  name: string;
  seat: string; // Tên ghế gốc (VD: A1)
  status: string;
  row_char?: string;
  seat_number?: number;
  seat_type?: string;
  locked_until?: string | null;
  locked_by_user?: string | null;
}
