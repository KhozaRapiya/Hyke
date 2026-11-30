import { describe, it, expect } from 'vitest';
import { standing, walletBalanceFromRaw, activateWallet, topUp, penalise } from '../wallet.js';
import { money } from '../money.js';
import { ZA } from '../config.js';
import { assertBalanced } from '../ledger.js';

describe('walletBalanceFromRaw', () => {
  it('flips sign for display', () => {
    // Raw −50_00 means driver has R50 to their credit
    expect(walletBalanceFromRaw(money(-5_000n, 'ZAR')).cents).toBe(5_000n);
  });
});

describe('standing', () => {
  it('ok when balance is above floor', () => {
    const state = { driverId: 'd1', rawBalance: money(-5_000n, 'ZAR') };
    expect(standing(state, ZA)).toBe('ok');
  });
  it('ok exactly at floor', () => {
    const state = { driverId: 'd1', rawBalance: money(-15_000n, 'ZAR') };
    expect(standing(state, ZA)).toBe('ok');
  });
  it('blocked below floor', () => {
    const state = { driverId: 'd1', rawBalance: money(-15_001n, 'ZAR') };
    expect(standing(state, ZA)).toBe('blocked');
  });
  it('blocked when deeply negative', () => {
    const state = { driverId: 'd1', rawBalance: money(-50_000n, 'ZAR') };
    expect(standing(state, ZA)).toBe('blocked');
  });
});

describe('activateWallet', () => {
  it('produces a balanced posting for R100', () => {
    const p = activateWallet('act1', new Date(), 'd1', ZA);
    assertBalanced(p);
    expect(p.legs.some(l => l.account.id === 'platform_bank')).toBe(true);
    expect(p.legs.some(l => l.account.id === 'driver_wallet:d1')).toBe(true);
  });
});

describe('topUp', () => {
  it('balanced posting for any amount', () => {
    const p = topUp('tu1', new Date(), 'd1', money(5_000n, 'ZAR'));
    assertBalanced(p);
  });
});

describe('penalise', () => {
  it('balanced posting', () => {
    const p = penalise('pen1', new Date(), 'd1', money(1_500n, 'ZAR'), 'late cancel');
    assertBalanced(p);
  });
});
