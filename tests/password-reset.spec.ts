import { test, expect } from "@playwright/test";
import { ZeroDrop } from "zerodrop-client";
import { resend, FROM, NEEDS_RESEND } from "./sender";

const mail = new ZeroDrop();

/**
 * Test: Password reset flow
 *
 * Resend sends the reset email.
 * ZeroDrop catches it and extracts the reset link.
 * No regex. No shared inboxes.
 */
test("password reset flow", async ({ page }) => {
  const inbox = mail.generateInbox();

  await page.goto("/forgot-password");
  await page.fill('[name="email"]', inbox);
  await page.click('[type="submit"]');

  const email = await mail.waitForLatest(inbox, {
    timeout: 15000,
    filter: { from: "noreply@yourdomain.com", hasMagicLink: true },
  });

  expect(email.magicLink).toBeTruthy();
  await page.goto(email.magicLink!);

  await page.fill('[name="password"]', "NewPassword123!");
  await page.fill('[name="confirmPassword"]', "NewPassword123!");
  await page.click('[type="submit"]');

  await expect(page.locator("text=Password updated")).toBeVisible();
});

/**
 * Direct send test — verify Resend reset email → ZeroDrop extraction
 */
test("resend password reset email — link auto-extracted", async () => {
  test.skip(!resend || !FROM, NEEDS_RESEND);
  const inbox = mail.generateInbox();
  const token = crypto.randomUUID();

  const { error } = await resend!.emails.send({
    from: FROM!,
    to: inbox,
    subject: "Reset your password",
    text: `Click to reset: https://yourapp.com/reset-password?token=${token}`,
  });

  expect(error, error?.message).toBeNull();

  const email = await mail.waitForLatest(inbox, { timeout: 15000 });

  expect(email.subject).toBe("Reset your password");
  expect(email.magicLink).toContain(`token=${token}`);
});

/**
 * Test: Reset link is single-use
 */
test("reset link is single-use", async ({ page, context }) => {
  const inbox = mail.generateInbox();

  await page.goto("/forgot-password");
  await page.fill('[name="email"]', inbox);
  await page.click('[type="submit"]');

  const email = await mail.waitForLatest(inbox, { timeout: 15000 });
  const resetLink = email.magicLink!;

  // First use — succeeds
  await page.goto(resetLink);
  await page.fill('[name="password"]', "NewPassword123!");
  await page.click('[type="submit"]');
  await expect(page.locator("text=Password updated")).toBeVisible();

  // Second use — fails
  const page2 = await context.newPage();
  await page2.goto(resetLink);
  await expect(page2.locator(".error-message")).toBeVisible();
});
