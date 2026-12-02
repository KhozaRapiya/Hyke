/**
 * Hyke API client — typed fetch wrappers for every backend endpoint.
 *
 * Base URL is read from EXPO_PUBLIC_API_URL env var, or falls back to
 * the Android emulator loopback (10.0.2.2) so it works out of the box.
 */

const BASE_URL =
  process.env['EXPO_PUBLIC_API_URL'] ?? 'http://10.0.2.2:3000';

// ── Shared response types (mirror packages/api/src/serialise.ts) ───────────

export type DriverVerificationStatus =
  | 'unverified'
  | 'pending'
  | 'under_review'
  | 'approved'
  | 'rejected';

export interface ApiUser {
  id:           string;
  phone:        string;
  name:         string | null;
  role:         'rider' | 'driver';
  driverStatus: DriverVerificationStatus;
  createdAt:    string;
}

export interface ApiDriverVerification {
  id:              string;
  driverId:        string;
  idDocumentUrl:   string;
  licenceUrl:      string;
  vehiclePhotoUrl: string;
  selfieUrl:       string;
  idNumber:        string;
  status:          Exclude<DriverVerificationStatus, 'unverified'>;
  notes:           string | null;
  submittedAt:     string;
  reviewedAt:      string | null;
}

export interface ApiMoney {
  cents:    number;
  currency: string;
}

export interface ApiRoute {
  originCity:      string;
  destinationCity: string;
  departureAt:     string;
}

export interface ApiTrip {
  id:           string;
  riderId:      string;
  route:        ApiRoute;
  seatsWanted:  number;
  offerPerSeat: ApiMoney;
  totalOffer:   ApiMoney;
  status:       string;
  expiresAt:    string;
  createdAt:    string;
}

export interface ApiOffer {
  id:            string;
  tripRequestId: string;
  driverId:      string;
  pricePerSeat:  ApiMoney;
  seatsOffered:  number;
  isCounter:     boolean;
  status:        string;
  expiresAt:     string;
  createdAt:     string;
}

export interface ApiBooking {
  id:                 string;
  tripRequestId:      string;
  driverOfferId:      string;
  riderId:            string;
  driverId:           string;
  route:              ApiRoute;
  seatsBooked:        number;
  agreedPricePerSeat: ApiMoney;
  totalFare:          ApiMoney;
  paymentMethod:      string;
  status:             string;
  createdAt:          string;
}

// ── HTTP helper ────────────────────────────────────────────────────────────

class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(
  path: string,
  options: RequestInit & { token?: string } = {},
): Promise<T> {
  const { token, ...init } = options;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init.headers as Record<string, string>),
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`${BASE_URL}${path}`, { ...init, headers });

  if (!res.ok) {
    const body = await res.json().catch(() => ({})) as { error?: string };
    throw new ApiError(res.status, body.error ?? `HTTP ${res.status}`);
  }

  return res.json() as Promise<T>;
}

// ── Auth ───────────────────────────────────────────────────────────────────

export function requestOtp(phone: string, role?: 'rider' | 'driver') {
  return request<{ userId: string; otp: string }>('/auth/request-otp', {
    method: 'POST',
    body: JSON.stringify({ phone, role }),
  });
}

export function verifyOtp(phone: string, code: string) {
  return request<{ token: string; user: ApiUser }>('/auth/verify-otp', {
    method: 'POST',
    body: JSON.stringify({ phone, code }),
  });
}

export function getMe(token: string) {
  return request<ApiUser>('/me', { token });
}

export function updateMe(token: string, fields: { name?: string; role?: 'rider' | 'driver' }) {
  return request<ApiUser>('/me', {
    method: 'PATCH',
    token,
    body: JSON.stringify(fields),
  });
}

export function savePushToken(token: string, pushToken: string) {
  return request<void>('/me/push-token', {
    method: 'POST',
    token,
    body: JSON.stringify({ token: pushToken }),
  });
}

// ── Driver verification ────────────────────────────────────────────────────

export interface DriverStatusResponse {
  driverStatus: DriverVerificationStatus;
  verification: ApiDriverVerification | null;
}

export function getDriverStatus(token: string) {
  return request<DriverStatusResponse>('/me/driver/status', { token });
}

export function submitDriverDocuments(
  token: string,
  body: {
    idDocumentUrl:   string;
    licenceUrl:      string;
    vehiclePhotoUrl: string;
    selfieUrl:       string;
    idNumber:        string;
  },
) {
  return request<ApiDriverVerification>('/me/driver/documents', {
    method: 'POST',
    token,
    body: JSON.stringify(body),
  });
}

// ── Trips ──────────────────────────────────────────────────────────────────

export function getOpenTrips(token: string) {
  return request<ApiTrip[]>('/trips', { token });
}

export function postTrip(
  token: string,
  body: {
    riderId: string;
    originCity: string;
    destinationCity: string;
    departureAt: string;
    seatsWanted: number;
    offerPerSeatCents: number;
  },
) {
  return request<ApiTrip>('/trips', {
    method: 'POST',
    token,
    body: JSON.stringify(body),
  });
}

// ── Offers ─────────────────────────────────────────────────────────────────

export function getOffersForTrip(token: string, tripId: string) {
  return request<ApiOffer[]>(`/trips/${tripId}/offers`, { token });
}

export function makeOffer(
  token: string,
  tripId: string,
  body: {
    driverId: string;
    pricePerSeatCents: number;
    seatsOffered: number;
    isCounter?: boolean;
  },
) {
  return request<ApiOffer>(`/trips/${tripId}/offers`, {
    method: 'POST',
    token,
    body: JSON.stringify(body),
  });
}

export function respondToOffer(
  token: string,
  offerId: string,
  decision: 'accept' | 'decline',
) {
  return request<ApiBooking>(`/offers/${offerId}/respond`, {
    method: 'POST',
    token,
    body: JSON.stringify({ decision, paymentMethod: 'cash' }),
  });
}

export { ApiError };
