import { Injectable, inject, signal, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { firstValueFrom, Observable } from 'rxjs';
import {
  SprayJob,
  DriverProfile,
  DriverSprayLog,
  GrowerNotification,
  RateCard,
  UserAccount,
  AgronomistAdvisorResponse
} from '../models/spray.models';

const STORAGE_KEY_API_URL = 'agrispray_api_base_url_v1';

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
  private authToken: string | null = null;

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      this.testConnection();
    }
  }

  setAuthToken(token: string | null): void {
    this.authToken = token;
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
    this.setBaseUrl('/api');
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
    return '/api';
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

  getRoles(): Observable<{ success: boolean; roles: string[] }> {
    return this.http.get<{ success: boolean; roles: string[] }>(`${this.apiBaseUrl()}/auth/roles`);
  }

  createRole(role: string): Observable<{ success: boolean; roles: string[] }> {
    return this.http.post<{ success: boolean; roles: string[] }>(
      `${this.apiBaseUrl()}/auth/roles`,
      { role },
      { headers: this.getHeaders('ADMIN') }
    );
  }

  getUsers(): Observable<{ success: boolean; users: UserAccount[] }> {
    return this.http.get<{ success: boolean; users: UserAccount[] }>(
      `${this.apiBaseUrl()}/auth/users`,
      { headers: this.getHeaders('ADMIN') }
    );
  }

  // Bookings APIs
  getBookings(role?: string, driverId?: string, growerId?: string): Observable<{ success: boolean; bookings: SprayJob[]; role: string }> {
    return this.http.get<{ success: boolean; bookings: SprayJob[]; role: string }>(
      `${this.apiBaseUrl()}/bookings`,
      { headers: this.getHeaders(role, driverId, growerId) }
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

  assignDriver(bookingId: string, driverId: string, role = 'ADMIN'): Observable<{ success: boolean; booking: SprayJob }> {
    return this.http.patch<{ success: boolean; booking: SprayJob }>(
      `${this.apiBaseUrl()}/bookings/${bookingId}/assign-driver`,
      { driverId },
      { headers: this.getHeaders(role) }
    );
  }

  updateBookingStatus(bookingId: string, status: string, driverNotes?: string, role = 'DRIVER'): Observable<{ success: boolean; booking: SprayJob }> {
    return this.http.patch<{ success: boolean; booking: SprayJob }>(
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

  getDriverLogs(driverId?: string): Observable<{ success: boolean; logs: DriverSprayLog[] }> {
    return this.http.get<{ success: boolean; logs: DriverSprayLog[] }>(
      `${this.apiBaseUrl()}/drivers/logs`,
      { headers: this.getHeaders('DRIVER', driverId) }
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

  // Notifications
  getNotifications(phone?: string): Observable<{ success: boolean; notifications: GrowerNotification[] }> {
    const url = phone ? `${this.apiBaseUrl()}/notifications?phone=${encodeURIComponent(phone)}` : `${this.apiBaseUrl()}/notifications`;
    return this.http.get<{ success: boolean; notifications: GrowerNotification[] }>(url, {
      headers: this.getHeaders()
    });
  }

  // AI Agronomist
  queryAgronomist(params: unknown): Observable<{ success: boolean; data: AgronomistAdvisorResponse }> {
    return this.http.post<{ success: boolean; data: AgronomistAdvisorResponse }>(
      `${this.apiBaseUrl()}/agronomist-advisor`,
      params
    );
  }
}
