import { test, expect } from "@playwright/test";
import { ZeroDrop } from "zerodrop-client";
import { resend, FROM, NEEDS_RESEND } from "./sender";

const mail = new ZeroDrop();

/**
 * Test: Magic link login
 *
 * Resend sends the magic link email.
 * ZeroDrop extracts the URL automatically.
 * No HTML parsing. No regex.
 */
test("magic link login", async ({ page }) => {
  const inbox = mail.generateInbox();

  await page.goto("/login");
  await page.fill('[name="email"]', inbox);
  await page.click('button:has-text("Send magic link")');

  const email = await mail.waitForLatest(inbox, {
    timeout: 15000,
    filter: { hasMagicLink: true },
  });

  expect(email.magicLink).toBeTruthy();
  await page.goto(email.magicLink!);

  await expect(page).toHaveURL("/dashboard");
});

/**
 * Direct send test — verify Resend magic link → ZeroDrop extraction
 */
test("resend magic link email — link auto-extracted", async () => {
  test.skip(!resend || !FROM, NEEDS_RESEND);
  const inbox = mail.generateInbox();
  const token = crypto.randomUUID();

  const { error } = await resend!.emails.send({
    from: FROM!,
    to: inbox,
    subject: "Sign in to your account",
    text: `Click to sign in: https://yourapp.com/auth/verify?token=${token}`,
  });

  expect(error, error?.message).toBeNull();

  const email = await mail.waitForLatest(inbox, { timeout: 15000 });

  // ZeroDrop extracts the magic link automatically
  expect(email.magicLink).toContain(`token=${token}`);
});

/**
 * Test: Magic link is single-use
 */
test("magic link is single-use", async ({ page, context }) => {
  const inbox = mail.generateInbox();

  await page.goto("/login");
  await page.fill('[name="email"]', inbox);
  await page.click('button:has-text("Send magic link")');

  const email = await mail.waitForLatest(inbox, { timeout: 15000 });
  const magicLink = email.magicLink!;

  // First use — succeeds
  await page.goto(magicLink);
  await expect(page).toHaveURL("/dashboard");

  // Second use — fails
  const page2 = await context.newPage();
  await page2.goto(magicLink);
  await expect(page2.locator(".error-message")).toBeVisible();
});
