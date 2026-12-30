import { Injectable, inject, signal, PLATFORM_ID, isDevMode } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { firstValueFrom, Observable } from 'rxjs';
import {
  SprayJob,
  DriverProfile,
  DriverSprayLog,
  GrowerNotification,
  GrowerFeedback,
  GrowerOrchard,
  RateCard,
  UserAccount,
  AgronomistAdvisorResponse
} from '../models/spray.models';

const STORAGE_KEY_API_URL = 'agrispray_api_base_url_v1';
const STORAGE_KEY_AUTH_TOKEN = 'agrispray_session_token_v1';

export interface ServerListQuery {
  page?: number;
  pageSize?: number;
  search?: string;
  role?: string;
  status?: string;
  paymentStatus?: string;
  village?: string;
  treatment?: string;
  sort?: string;
  driverId?: string;
  read?: boolean;
}

export interface RevenueSummary {
  totalRevenueInr: number;
  totalPaidInr: number;
  totalUnpaidInr: number;
  totalBookings: number;
  paidCount: number;
  unpaidCount: number;
}

export interface ServerPageMeta { page: number; pageSize: number; total: number; totalPages: number; }

function queryParams(query: ServerListQuery): HttpParams {
  let params = new HttpParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== '') params = params.set(key, String(value));
  }
  return params;
}

@Injectable({
  providedIn: 'root'
})
export class ApiService {
  private http = inject(HttpClient);
  private platformId = inject(PLATFORM_ID);

  // Configurable API base URL (defaults to '/api' for proxy/SSR or custom backend like 'http://localhost:5000/api')
  apiBaseUrl = signal<string>(this.loadStoredBaseUrl());
  connectionStatus = signal<'checking' | 'connected' | 'error' | 'idle'>('idle');
  lastResponseTimeMs = signal<number | null>(null);
  private authToken: string | null = this.loadStoredAuthToken();

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      this.testConnection();
    }
  }

  setAuthToken(token: string | null): void {
    this.authToken = token;
    if (isPlatformBrowser(this.platformId)) {
      try {
        if (token) localStorage.setItem(STORAGE_KEY_AUTH_TOKEN, token);
        else localStorage.removeItem(STORAGE_KEY_AUTH_TOKEN);
      } catch (e) {
        console.warn('Could not persist authentication token', e);
      }
    }
  }

  hasAuthToken(): boolean {
    return this.authToken !== null;
  }

  private loadStoredAuthToken(): string | null {
    if (!isPlatformBrowser(this.platformId)) return null;
    try {
      return localStorage.getItem(STORAGE_KEY_AUTH_TOKEN);
    } catch {
      return null;
    }
  }

  setBaseUrl(url: string): void {
    let clean = url.trim();
    if (clean.endsWith('/')) {
      clean = clean.slice(0, -1);
    }
    // If user entered e.g. http://localhost:5000 without /api, ensure /api is attached
    if (!clean.endsWith('/api') && clean !== '') {
      clean = `${clean}/api`;
    }
    this.apiBaseUrl.set(clean || '/api');
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        localStorage.setItem(STORAGE_KEY_API_URL, this.apiBaseUrl());
      } catch (e) {
        console.warn('Could not persist API Base URL', e);
      }
    }
    this.testConnection();
  }

  resetToDefaultUrl(): void {
    this.setBaseUrl(this.defaultBaseUrl());
  }

  private defaultBaseUrl(): string {
    return isDevMode() ? '/api' : 'https://g-m-agrotech-1.onrender.com/api';
  }

  private loadStoredBaseUrl(): string {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const stored = localStorage.getItem(STORAGE_KEY_API_URL);
        if (stored) return stored;
      } catch (e) {
        console.warn('Could not read stored API URL', e);
      }
    }
    return this.defaultBaseUrl();
  }

  private getHeaders(role?: string, driverId?: string, growerId?: string): HttpHeaders {
    let headers = new HttpHeaders({
      'Content-Type': 'application/json'
    });
    if (this.authToken) headers = headers.set('Authorization', `Bearer ${this.authToken}`);
    if (role) headers = headers.set('x-user-role', role);
    if (driverId) headers = headers.set('x-driver-id', driverId);
    if (growerId) headers = headers.set('x-grower-identifier', growerId);
    return headers;
  }

  // Health check
  async testConnection(): Promise<boolean> {
    this.connectionStatus.set('checking');
    const start = Date.now();
    try {
      const res = await firstValueFrom(
        this.http.get<{ status: string; service: string }>(`${this.apiBaseUrl()}/health`)
      );
      this.lastResponseTimeMs.set(Date.now() - start);
      if (res && res.status === 'online') {
        this.connectionStatus.set('connected');
        return true;
      }
      this.connectionStatus.set('connected');
      return true;
    } catch {
      this.lastResponseTimeMs.set(null);
      this.connectionStatus.set('error');
      return false;
    }
  }

  // Auth APIs
  login(credentials: { email?: string; password?: string; role?: string }): Observable<{ success: boolean; user?: UserAccount; token?: string; error?: string }> {
    return this.http.post<{ success: boolean; user?: UserAccount; token?: string; error?: string }>(
      `${this.apiBaseUrl()}/auth/login`,
      credentials
    );
  }

  register(userData: Partial<UserAccount>): Observable<{ success: boolean; user?: UserAccount; token?: string; error?: string }> {
    return this.http.post<{ success: boolean; user?: UserAccount; token?: string; error?: string }>(
      `${this.apiBaseUrl()}/auth/register`,
      userData
    );
  }

  getCurrentUser(): Observable<{ success: boolean; user: UserAccount }> {
    return this.http.get<{ success: boolean; user: UserAccount }>(`${this.apiBaseUrl()}/auth/me`, {
      headers: this.getHeaders()
    });
  }

  getRoles(query: ServerListQuery = {}): Observable<{ success: boolean; roles: string[]; pagination?: ServerPageMeta; roleCounts?: Record<string, number> }> {
    return this.http.get<{ success: boolean; roles: string[]; pagination?: ServerPageMeta; roleCounts?: Record<string, number> }>(`${this.apiBaseUrl()}/auth/roles`, { params: queryParams(query) });
  }

  createRole(role: string): Observable<{ success: boolean; roles: string[] }> {
    return this.http.post<{ success: boolean; roles: string[] }>(
      `${this.apiBaseUrl()}/auth/roles`,
      { role },
      { headers: this.getHeaders('ADMIN') }
    );
  }

  getUsers(query: ServerListQuery = {}): Observable<{ success: boolean; users: UserAccount[]; pagination?: ServerPageMeta; roleCounts?: Record<string, number> }> {
    return this.http.get<{ success: boolean; users: UserAccount[] }>(
      `${this.apiBaseUrl()}/auth/users`,
      { headers: this.getHeaders('ADMIN'), params: queryParams(query) }
    );
  }

  getOrchards(query: ServerListQuery = {}): Observable<{ success: boolean; orchards: GrowerOrchard[]; pagination?: ServerPageMeta }> {
    return this.http.get<{ success: boolean; orchards: GrowerOrchard[] }>(
      `${this.apiBaseUrl()}/orchards`,
      { headers: this.getHeaders('GROWER'), params: queryParams(query) }
    );
  }

  createOrchard(payload: Omit<GrowerOrchard, 'id' | 'createdAt'>): Observable<{ success: boolean; orchard: GrowerOrchard }> {
    return this.http.post<{ success: boolean; orchard: GrowerOrchard }>(
      `${this.apiBaseUrl()}/orchards`,
      payload,
      { headers: this.getHeaders('GROWER') }
    );
  }

  deleteOrchard(id: string): Observable<{ success: boolean; deletedId: string }> {
    return this.http.delete<{ success: boolean; deletedId: string }>(
      `${this.apiBaseUrl()}/orchards/${id}`,
      { headers: this.getHeaders('GROWER') }
    );
  }

  createUser(payload: unknown): Observable<{ success: boolean; user: UserAccount }> {
    return this.http.post<{ success: boolean; user: UserAccount }>(
      `${this.apiBaseUrl()}/auth/admin-create-user`,
      payload,
      { headers: this.getHeaders('ADMIN') }
    );
  }

  deleteUser(userId: string): Observable<{ success: boolean; deletedId: string }> {
    return this.http.delete<{ success: boolean; deletedId: string }>(
      `${this.apiBaseUrl()}/auth/users/${userId}`,
      { headers: this.getHeaders('ADMIN') }
    );
  }

  // Bookings APIs
  getBookings(role?: string, driverId?: string, growerId?: string, query: ServerListQuery = {}): Observable<{ success: boolean; bookings: SprayJob[]; role: string; pagination?: ServerPageMeta; statusCounts?: Record<string, number>; revenueSummary?: RevenueSummary; filters?: { villages: string[]; treatments: string[] } }> {
    return this.http.get<{ success: boolean; bookings: SprayJob[]; role: string; pagination?: ServerPageMeta; statusCounts?: Record<string, number>; revenueSummary?: RevenueSummary; filters?: { villages: string[]; treatments: string[] } }>(
      `${this.apiBaseUrl()}/bookings`,
      { headers: this.getHeaders(role, driverId, growerId), params: queryParams(query) }
    );
  }

  getGrowerTreatmentSummary(query: ServerListQuery = {}): Observable<{ success: boolean; rows: Array<{ type: string; count: number; completed: number; upcoming: number; litres: number; chemicals: string }>; pagination?: ServerPageMeta }> {
    return this.http.get<{ success: boolean; rows: Array<{ type: string; count: number; completed: number; upcoming: number; litres: number; chemicals: string }>; pagination?: ServerPageMeta }>(
      `${this.apiBaseUrl()}/bookings/treatment-summary`, { headers: this.getHeaders('GROWER'), params: queryParams(query) }
    );
  }

  checkAvailability(date: string): Observable<{ success: boolean; availability: unknown }> {
    return this.http.get<{ success: boolean; availability: unknown }>(
      `${this.apiBaseUrl()}/bookings/availability?date=${encodeURIComponent(date)}`
    );
  }

  createBooking(payload: unknown): Observable<{ success: boolean; booking: SprayJob; notification: GrowerNotification; isAvailable: boolean }> {
    return this.http.post<{ success: boolean; booking: SprayJob; notification: GrowerNotification; isAvailable: boolean }>(
      `${this.apiBaseUrl()}/bookings`,
      payload,
      { headers: this.getHeaders() }
    );
  }

  assignDriver(bookingId: string, driverId: string, role = 'ADMIN'): Observable<{ success: boolean; booking: SprayJob; notification: GrowerNotification }> {
    return this.http.patch<{ success: boolean; booking: SprayJob; notification: GrowerNotification }>(
      `${this.apiBaseUrl()}/bookings/${bookingId}/assign-driver`,
      { driverId },
      { headers: this.getHeaders(role) }
    );
  }

  updateBookingReview(bookingId: string, update: { isVerified?: boolean; isApproved?: boolean }): Observable<{ success: boolean; booking: SprayJob; notification: GrowerNotification | null }> {
    return this.http.patch<{ success: boolean; booking: SprayJob; notification: GrowerNotification | null }>(
      `${this.apiBaseUrl()}/bookings/${bookingId}/review`, update, { headers: this.getHeaders('ADMIN') }
    );
  }

  updateBookingPayment(bookingId: string, update: { paid: boolean; amountPaid?: number; paymentMethod?: string; receiptNumber?: string }): Observable<{ success: boolean; booking: SprayJob; notification: GrowerNotification | null }> {
    return this.http.patch<{ success: boolean; booking: SprayJob; notification: GrowerNotification | null }>(
      `${this.apiBaseUrl()}/bookings/${bookingId}/payment`, update, { headers: this.getHeaders('ADMIN') }
    );
  }

  submitGrowerUpiPayment(bookingId: string, payload: { utrNumber: string; amountPaid?: number }): Observable<{ success: boolean; booking: SprayJob; notification: GrowerNotification | null }> {
    return this.http.patch<{ success: boolean; booking: SprayJob; notification: GrowerNotification | null }>(
      `${this.apiBaseUrl()}/bookings/${bookingId}/pay-upi`, payload, { headers: this.getHeaders('GROWER') }
    );
  }

  initiatePayuPayment(bookingId: string): Observable<{ success: boolean; actionUrl: string; params: Record<string, string> }> {
    return this.http.post<{ success: boolean; actionUrl: string; params: Record<string, string> }>(
      `${this.apiBaseUrl()}/bookings/${bookingId}/payu/initiate`, {}, { headers: this.getHeaders('GROWER') }
    );
  }

  deleteBooking(bookingId: string): Observable<{ success: boolean; deletedId: string }> {
    return this.http.delete<{ success: boolean; deletedId: string }>(
      `${this.apiBaseUrl()}/bookings/${bookingId}`,
      { headers: this.getHeaders('ADMIN') }
    );
  }

  cancelGrowerBooking(bookingId: string): Observable<{ success: boolean; booking: unknown }> {
    return this.http.patch<{ success: boolean; booking: unknown }>(
      `${this.apiBaseUrl()}/bookings/${bookingId}/cancel`,
      {},
      { headers: this.getHeaders('GROWER') }
    );
  }

  updateBookingStatus(bookingId: string, status: string, driverNotes?: string, role = 'DRIVER'): Observable<{ success: boolean; booking: SprayJob; notification: GrowerNotification }> {
    return this.http.patch<{ success: boolean; booking: SprayJob; notification: GrowerNotification }>(
      `${this.apiBaseUrl()}/bookings/${bookingId}/status`,
      { status, driverNotes },
      { headers: this.getHeaders(role) }
    );
  }

  // Rate Card (INR ₹)
  getRateCard(): Observable<{ success: boolean; rateCard: RateCard }> {
    return this.http.get<{ success: boolean; rateCard: RateCard }>(`${this.apiBaseUrl()}/rates`);
  }

  updateRateCard(rateCard: Partial<RateCard>, role = 'ADMIN', userName = 'Admin'): Observable<{ success: boolean; rateCard: RateCard }> {
    const headers = this.getHeaders(role).set('x-user-name', userName);
    return this.http.put<{ success: boolean; rateCard: RateCard }>(
      `${this.apiBaseUrl()}/rates`,
      rateCard,
      { headers }
    );
  }

  // Drivers & Logs
  getDrivers(): Observable<{ success: boolean; drivers: DriverProfile[] }> {
    return this.http.get<{ success: boolean; drivers: DriverProfile[] }>(`${this.apiBaseUrl()}/drivers`);
  }

  getDriverLogs(driverId?: string, query: ServerListQuery = {}): Observable<{ success: boolean; logs: DriverSprayLog[]; pagination?: ServerPageMeta }> {
    return this.http.get<{ success: boolean; logs: DriverSprayLog[] }>(
      `${this.apiBaseUrl()}/drivers/logs`,
      { headers: this.getHeaders('DRIVER', driverId), params: queryParams({ ...query, driverId: query.driverId || driverId }) }
    );
  }

  createDriverLog(log: unknown, role = 'DRIVER'): Observable<{ success: boolean; log: DriverSprayLog }> {
    return this.http.post<{ success: boolean; log: DriverSprayLog }>(
      `${this.apiBaseUrl()}/drivers/logs`,
      log,
      { headers: this.getHeaders(role) }
    );
  }

  // Inquiries
  submitInquiry(payload: {
    name: string;
    phone: string;
    village: string;
    kanals?: number | null;
    subject: string;
    message?: string | null;
  }): Observable<{ success: boolean; inquiry?: unknown }> {
    return this.http.post<{ success: boolean; inquiry?: unknown }>(
      `${this.apiBaseUrl()}/inquiries`,
      payload,
      { headers: this.getHeaders() }
    );
  }

  getFeedbacks(query: ServerListQuery = {}): Observable<{ success: boolean; feedbacks: GrowerFeedback[]; pagination?: ServerPageMeta }> {
    return this.http.get<{ success: boolean; feedbacks: GrowerFeedback[] }>(
      `${this.apiBaseUrl()}/inquiries/feedbacks`, { params: queryParams(query) }
    );
  }

  getWeather(location: { village?: string; lat?: number; lon?: number }): Observable<{ success: boolean; weather: import('../models/spray.models').WeatherCondition }> {
    let params = new HttpParams();
    if (location.village) params = params.set('village', location.village);
    if (location.lat !== undefined) params = params.set('lat', location.lat.toString());
    if (location.lon !== undefined) params = params.set('lon', location.lon.toString());
    return this.http.get<{ success: boolean; weather: import('../models/spray.models').WeatherCondition }>(
      `${this.apiBaseUrl()}/weather`,
      { params }
    );
  }

  createFeedback(payload: Pick<GrowerFeedback, 'growerName' | 'villageName' | 'rating' | 'reviewText' | 'treatmentDone' | 'tankeyCount'>): Observable<{ success: boolean; feedback: GrowerFeedback }> {
    return this.http.post<{ success: boolean; feedback: GrowerFeedback }>(
      `${this.apiBaseUrl()}/inquiries/feedbacks`,
      payload,
      { headers: this.getHeaders() }
    );
  }

  // Notifications
  getNotifications(phone?: string, query: ServerListQuery = {}): Observable<{ success: boolean; notifications: GrowerNotification[]; pagination?: ServerPageMeta; unreadCount?: number }> {
    let params = queryParams(query);
    if (phone) params = params.set('phone', phone);
    return this.http.get<{ success: boolean; notifications: GrowerNotification[]; pagination?: ServerPageMeta; unreadCount?: number }>(`${this.apiBaseUrl()}/notifications`, {
      headers: this.getHeaders(), params
    });
  }

  streamNotifications(): Observable<unknown> {
    return new Observable<unknown>((subscriber) => {
      if (!isPlatformBrowser(this.platformId)) {
        subscriber.complete();
        return;
      }
      let stopped = false;
      let controller: AbortController | undefined;
      const connect = async () => {
        while (!stopped) {
          controller = new AbortController();
          try {
            const response = await fetch(`${this.apiBaseUrl()}/notifications/stream`, {
              headers: { Authorization: this.getHeaders().get('Authorization') || '' },
              signal: controller.signal,
            });
            if (!response.ok || !response.body) throw new Error(`Notification stream returned ${response.status}`);
            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let buffer = '';
            while (!stopped) {
              const { done, value } = await reader.read();
              if (done) break;
              buffer += decoder.decode(value, { stream: true });
              const events = buffer.split(/\r?\n\r?\n/);
              buffer = events.pop() || '';
              for (const event of events) {
                const data = event.split(/\r?\n/).find((line) => line.startsWith('data:'))?.slice(5).trim();
                if (!data || data === '{}') continue;
                try { subscriber.next(JSON.parse(data) as unknown); } catch { /* Ignore malformed stream frames. */ }
              }
            }
          } catch (error) {
            if (stopped || (error instanceof DOMException && error.name === 'AbortError')) break;
          }
          if (!stopped) await new Promise((resolve) => setTimeout(resolve, 1500));
        }
      };
      void connect();
      return () => {
        stopped = true;
        controller?.abort();
      };
    });
  }

  markNotificationRead(id: string): Observable<{ success: boolean; id: string }> {
    return this.http.patch<{ success: boolean; id: string }>(
      `${this.apiBaseUrl()}/notifications/${id}/read`,
      {},
      { headers: this.getHeaders() }
    );
  }

  markAllNotificationsRead(): Observable<{ success: boolean }> {
    return this.http.patch<{ success: boolean }>(
      `${this.apiBaseUrl()}/notifications/read-all`,
      {},
      { headers: this.getHeaders() }
    );
  }

  // AI Agronomist
  queryAgronomist(params: unknown): Observable<{ success: boolean; data: AgronomistAdvisorResponse }> {
    return this.http.post<{ success: boolean; data: AgronomistAdvisorResponse }>(
      `${this.apiBaseUrl()}/agronomist-advisor`,
      params
    );
  }
}
