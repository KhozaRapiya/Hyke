/**
 * Identity check service abstraction.
 *
 * IdentityCheckService is a simple interface so we can swap implementations:
 *   - MieIdentityCheck     — real check via MIE (production)
 *   - ConsoleIdentityCheck — logs to console and auto-approves (dev / local)
 *
 * Tests should stub this inline or use createConsoleIdentityCheck().
 *
 * MIE credentials required (when real integration is wired up):
 *   MIE_API_KEY — your MIE API key
 *   MIE_API_URL — MIE endpoint (defaults to their production URL)
 */

// ── Interface ──────────────────────────────────────────────────────────────

export interface IdentityCheckResult {
  /** True if MIE could match the ID number to a live identity record. */
  verified: boolean;
  /** Human-readable reason — populated on failure for admin review notes. */
  reason?: string;
}

export interface IdentityCheckService {
  /**
   * Run an identity check against the given SA ID number.
   * Implementations must not throw — catch errors, log them, and return
   * { verified: false, reason: 'Service unavailable' } instead.
   */
  check(idNumber: string): Promise<IdentityCheckResult>;
}

// ── MIE stub ───────────────────────────────────────────────────────────────

/**
 * Production identity check via MIE.
 *
 * This is a stub — the real MIE integration is wired here once credentials
 * and an API contract are confirmed.  For now it logs the call and returns
 * verified: true so the happy path works end-to-end.
 */
export function createMieIdentityCheck(): IdentityCheckService {
  return {
    async check(idNumber) {
      // TODO: replace with real MIE API call once contract is finalised
      // e.g. POST ${MIE_API_URL}/verify  { idNumber }  → { status: 'found'|'not_found' }
      console.log(`[IdentityCheck/MIE] Checking ID number: ${idNumber.slice(0, 4)}****`);
      return { verified: true };
    },
  };
}

// ── Console / dev stub ─────────────────────────────────────────────────────

/**
 * Development identity-check stub — prints the ID number and auto-approves.
 * Never use this in production.
 */
export function createConsoleIdentityCheck(): IdentityCheckService {
  return {
    async check(idNumber) {
      console.log(`\n[IdentityCheck DEV] ───────────────────`);
      console.log(`  ID number: ${idNumber.slice(0, 4)}****`);
      console.log(`  Result:    verified = true (stub)`);
      console.log(`───────────────────────────────────────\n`);
      return { verified: true };
    },
  };
}
