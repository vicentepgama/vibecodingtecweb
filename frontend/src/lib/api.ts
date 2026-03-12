import axios from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

export const api = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' },
});

// Attach JWT token to all requests
api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('poker_token');
    if (token) config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Global 401 handler — clear session and redirect to login
api.interceptors.response.use(
  (res) => res,
  (error) => {
    if (error?.response?.status === 401 && typeof window !== 'undefined') {
      localStorage.removeItem('poker_token');
      localStorage.removeItem('poker_organizer');
      // Only redirect if not already on login/register page
      if (!window.location.pathname.startsWith('/login') && !window.location.pathname.startsWith('/register')) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

// Auth
export const authAPI = {
  register: (data: { email: string; name: string; password: string }) =>
    api.post('/api/auth/register', data),
  login: (data: { email: string; password: string }) =>
    api.post('/api/auth/login', data),
};

// Tournaments
export const tournamentsAPI = {
  list: () => api.get<any[]>('/api/tournaments'),
  create: (data: any) => api.post('/api/tournaments', data),
  get: (id: number) => api.get(`/api/tournaments/${id}`),
  getByCode: (code: string) => api.get(`/api/tournaments/by-code/${code}`),
  qr: (id: number) => api.get(`/api/tournaments/${id}/qr`),
  start: (id: number) => api.post(`/api/tournaments/${id}/start`),
  delete: (id: number) => api.delete(`/api/tournaments/${id}`),
};

// Players
export const playersAPI = {
  list: (tournamentId: number) => api.get(`/api/players/${tournamentId}`),
  add: (tournamentId: number, name: string) =>
    api.post(`/api/players/${tournamentId}`, { name }),
  eliminate: (tournamentId: number, playerId: number) =>
    api.post(`/api/players/${tournamentId}/${playerId}/eliminate`),
  rebuy: (tournamentId: number, playerId: number) =>
    api.post(`/api/players/${tournamentId}/${playerId}/rebuy`),
  remove: (tournamentId: number, playerId: number) =>
    api.delete(`/api/players/${tournamentId}/${playerId}`),
  joinByCode: (tournamentId: number, name: string) =>
    api.post(`/api/players/${tournamentId}/join`, { name }),
};

// Tables
export const tablesAPI = {
  list: (tournamentId: number) => api.get(`/api/tables/${tournamentId}`),
  listPublic: (code: string) => api.get(`/api/tables/public/${code}`),
  generate: (tournamentId: number) => api.post(`/api/tables/${tournamentId}/generate`),
};

// Timer
export const timerAPI = {
  control: (tournamentId: number, action: string, level?: number) =>
    api.post(`/api/timer/${tournamentId}/control`, { action, level }),
};

// WebSocket
export const WS_URL = (process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:8000');

export function createWebSocket(code: string): WebSocket {
  return new WebSocket(`${WS_URL}/ws/${code}`);
}
