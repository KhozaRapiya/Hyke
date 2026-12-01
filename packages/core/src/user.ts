export type UserRole = 'rider' | 'driver';

/**
 * A Hyke user (rider or driver).
 *
 * Phone number is the primary identity — no email, no password.
 * Name is collected after first OTP verification.
 */
export interface User {
  readonly id: string;
  /** E.164 format, e.g. "+27821234567" */
  readonly phone: string;
  name: string | null;
  role: UserRole;
  /** Expo push token for push notifications — null if not yet registered. */
  pushToken: string | null;
  readonly createdAt: Date;
}

export function createUser(input: {
  id: string;
  phone: string;
  role?: UserRole;
  name?: string;
  pushToken?: string | null;
  now?: Date;
}): User {
  return {
    id:        input.id,
    phone:     input.phone,
    name:      input.name ?? null,
    role:      input.role ?? 'rider',
    pushToken: input.pushToken ?? null,
    createdAt: input.now ?? new Date(),
  };
}
