import { test, expect } from "@playwright/test";
import { ZeroDrop } from "zerodrop-client";
import { resend, FROM, NEEDS_RESEND } from "./sender";

const mail = new ZeroDrop();

/**
 * Test: OTP verification flow
 *
 * Resend sends the OTP email.
 * ZeroDrop extracts the code automatically at the edge.
 * email.otp is ready — no regex needed.
 */
test("OTP verification flow", async ({ page }) => {
  const inbox = mail.generateInbox();

  // Your app sends an OTP via Resend
  await page.goto("/login");
  await page.fill('[name="email"]', inbox);
  await page.click('button:has-text("Send code")');

  // ZeroDrop catches the email and extracts the OTP
  const email = await mail.waitForLatest(inbox, {
    timeout: 15000,
    filter: { hasOtp: true },
  });

  // email.otp is ready — no regex, no body parsing
  expect(email.otp).toBeTruthy();
  expect(email.otp).toMatch(/^\d{4,8}$/);

  await page.fill('[name="otp"]', email.otp!);
  await page.click('[type="submit"]');

  await expect(page).toHaveURL("/dashboard");
});

/**
 * Direct send test — verify Resend OTP → ZeroDrop extraction
 */
test("resend OTP email — otp auto-extracted", async () => {
  test.skip(!resend || !FROM, NEEDS_RESEND);
  const inbox = mail.generateInbox();
  const otp = Math.floor(100000 + Math.random() * 900000).toString();

  const { error } = await resend!.emails.send({
    from: FROM!,
    to: inbox,
    subject: "Your verification code",
    text: `Your code is: ${otp}. It expires in 10 minutes.`,
  });

  expect(error, error?.message).toBeNull();

  const email = await mail.waitForLatest(inbox, { timeout: 15000 });

  // ZeroDrop extracts the OTP automatically
  expect(email.otp).toBe(otp);
});

/**
 * Test: OTP is single-use
 */
test("OTP is single-use", async ({ page }) => {
  const inbox = mail.generateInbox();

  await page.goto("/login");
  await page.fill('[name="email"]', inbox);
  await page.click('button:has-text("Send code")');

  const email = await mail.waitForLatest(inbox, { timeout: 15000 });
  const otp = email.otp!;

  // First use — succeeds
  await page.fill('[name="otp"]', otp);
  await page.click('[type="submit"]');
  await expect(page).toHaveURL("/dashboard");

  // Second use — fails
  await page.goto("/login");
  await page.fill('[name="email"]', inbox);
  await page.fill('[name="otp"]', otp);
  await page.click('[type="submit"]');
  await expect(page.locator(".error-message")).toBeVisible();
});
