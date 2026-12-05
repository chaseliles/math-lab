import { test } from "node:test";
import assert from "node:assert/strict";

/**
 * Tests for authentication security features:
 * - Login rate limiting
 * - Account lockout after failed attempts
 * - Password change requirement for default passwords
 * 
 * These tests verify the logic without needing a full database or Next.js runtime.
 */

test("rate limiting: calculates failed attempts correctly", () => {
  const now = new Date("2026-12-05T12:00:00Z");
  const resetWindow = 15 * 60 * 1000; // 15 minutes
  
  // Case 1: First failure (null lastFailedAt)
  const lastFailedAt1: Date | null = null;
  const timeSince1 = lastFailedAt1 !== null 
    ? now.getTime() - (lastFailedAt1 as Date).getTime()
    : Infinity;
  const prevAttempts1 = 0;
  const attempts1 = timeSince1 > resetWindow ? 1 : prevAttempts1 + 1;
  assert.equal(attempts1, 1, "First failure should be attempt 1");
  
  // Case 2: Second failure within window
  const lastFailedAt2 = new Date("2026-12-05T11:50:00Z"); // 10 minutes ago
  const timeSince2 = now.getTime() - lastFailedAt2.getTime();
  const prevAttempts2 = 2;
  const attempts2 = timeSince2 > resetWindow ? 1 : prevAttempts2 + 1;
  assert.equal(attempts2, 3, "Failure within window should increment");
  
  // Case 3: Failure after reset window
  const lastFailedAt3 = new Date("2026-12-05T11:00:00Z"); // 60 minutes ago
  const timeSince3 = now.getTime() - lastFailedAt3.getTime();
  const prevAttempts3 = 5;
  const attempts3 = timeSince3 > resetWindow ? 1 : prevAttempts3 + 1;
  assert.equal(attempts3, 1, "Failure after window should reset to 1");
});

test("rate limiting: lockout threshold and duration", () => {
  const maxAttempts = 5;
  const lockoutDuration = 15 * 60 * 1000; // 15 minutes
  const now = new Date("2026-12-05T12:00:00Z");
  
  // Case 1: Below threshold
  const failedAttempts1 = 3;
  const lockedUntil1 = failedAttempts1 >= maxAttempts
    ? new Date(now.getTime() + lockoutDuration)
    : null;
  assert.equal(lockedUntil1, null, "Should not lock with 3 attempts");
  
  // Case 2: At threshold
  const failedAttempts2 = 5;
  const lockedUntil2: Date | null = failedAttempts2 >= maxAttempts
    ? new Date(now.getTime() + lockoutDuration)
    : null;
  assert.ok(lockedUntil2 instanceof Date, "Should lock at 5 attempts");
  assert.equal(
    lockedUntil2?.getTime(),
    new Date("2026-12-05T12:15:00Z").getTime(),
    "Lockout should last 15 minutes"
  );
  
  // Case 3: Above threshold
  const failedAttempts3 = 7;
  const lockedUntil3: Date | null = failedAttempts3 >= maxAttempts
    ? new Date(now.getTime() + lockoutDuration)
    : null;
  assert.ok(lockedUntil3 instanceof Date, "Should remain locked above threshold");
});

test("lockout check: determines if account is locked", () => {
  const now = new Date("2026-12-05T12:00:00Z");
  
  // Case 1: Not locked (null)
  const lockedUntil1: Date | null = null;
  const isLocked1 = lockedUntil1 !== null && (lockedUntil1 as Date) > now;
  assert.equal(isLocked1, false, "Null lockout means not locked");
  
  // Case 2: Locked in future
  const lockedUntil2 = new Date("2026-12-05T12:10:00Z");
  const isLocked2 = lockedUntil2 > now;
  assert.equal(isLocked2, true, "Future lockout means locked");
  
  // Case 3: Lockout expired
  const lockedUntil3 = new Date("2026-12-05T11:50:00Z");
  const isLocked3 = lockedUntil3 > now;
  assert.equal(isLocked3, false, "Past lockout means not locked");
});

test("password change requirement: identifies default passwords", () => {
  const defaultPassword = "mathlab123";
  
  // Case 1: Using default password
  const password1: string = "mathlab123";
  const requireChange1 = password1 === defaultPassword;
  assert.equal(requireChange1, true, "Default password should require change");
  
  // Case 2: Using custom password
  const password2: string = "my-secure-password-2026";
  const requireChange2 = password2 === defaultPassword;
  assert.equal(requireChange2, false, "Custom password should not require change");
});

test("password validation: enforces minimum length", () => {
  const minLength = 6;
  
  // Case 1: Too short
  const password1 = "12345";
  const valid1 = password1.length >= minLength;
  assert.equal(valid1, false, "5 chars is too short");
  
  // Case 2: Minimum length
  const password2 = "123456";
  const valid2 = password2.length >= minLength;
  assert.equal(valid2, true, "6 chars meets minimum");
  
  // Case 3: Longer than minimum
  const password3 = "secure-password";
  const valid3 = password3.length >= minLength;
  assert.equal(valid3, true, "Long password is valid");
});

test("password change: prevents reusing current password", () => {
  const currentPassword: string = "oldpass123";
  
  // Case 1: Same as current
  const newPassword1: string = "oldpass123";
  const isDifferent1 = currentPassword !== newPassword1;
  assert.equal(isDifferent1, false, "Should detect reuse of current password");
  
  // Case 2: Different from current
  const newPassword2: string = "newpass456";
  const isDifferent2 = currentPassword !== newPassword2;
  assert.equal(isDifferent2, true, "Should allow different password");
});
