import { test, expect } from "@playwright/test";
import { Resend } from "resend";
import { ZeroDrop } from "zerodrop-client";

const resend = new Resend(process.env.RESEND_API_KEY);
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
  const inbox = mail.generateInbox();
  const token = crypto.randomUUID();

  await resend.emails.send({
    from: "Auth <onboarding@resend.dev>",
    to: inbox,
    subject: "Sign in to your account",
    text: `Click to sign in: https://yourapp.com/auth/verify?token=${token}`,
  });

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
