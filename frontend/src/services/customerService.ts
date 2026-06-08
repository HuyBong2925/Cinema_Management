import api from './api';
import type { Movie, Showtime, Seat } from '../types';

export const fetchMovies = async (): Promise<Movie[]> => {
  return await api.get('/api/method/cinema_management.api.customer_api.get_movies');
};

export const fetchMovieDetails = async (movieName: string): Promise<Movie> => {
  return await api.get('/api/method/cinema_management.api.customer_api.get_movie_details', {
    params: { movie_name: movieName }
  });
};

export const fetchShowtimes = async (movieName: string): Promise<Showtime[]> => {
  return await api.get('/api/method/cinema_management.api.customer_api.get_showtimes', {
    params: { movie_name: movieName }
  });
};

export const fetchSeatMap = async (showtimeName: string): Promise<Seat[]> => {
  return await api.get('/api/method/cinema_management.api.customer_api.get_seat_map', {
    params: { showtime_name: showtimeName }
  });
};

export const fetchProducts = async (): Promise<any[]> => {
  return await api.get('/api/method/cinema_management.api.customer_api.get_products');
};

export const createOrder = async (showtimeName: string, seats: string[], products: any[], appliedVoucher?: string, pointsUsed?: number): Promise<any> => {
  return await api.post('/api/method/cinema_management.api.customer_api.create_order', {
    showtime_name: showtimeName,
    seats,
    products,
    applied_voucher: appliedVoucher,
    points_used: pointsUsed
  });
};

export const fetchMyTickets = async (): Promise<any[]> => {
  return await api.get('/api/method/cinema_management.api.customer_api.get_my_tickets');
};

export const fetchMovieReviews = async (movieId: string): Promise<any[]> => {
  return await api.get('/api/method/cinema_management.api.customer_api.get_movie_reviews', {
    params: { movie_id: movieId }
  });
};

export const submitMovieReview = async (movieId: string, rating: number, comment: string): Promise<any> => {
  return await api.post('/api/method/cinema_management.api.customer_api.submit_movie_review', {
    movie_id: movieId,
    rating,
    comment
  });
};
