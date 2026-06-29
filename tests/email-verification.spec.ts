import { test, expect } from "@playwright/test";
import { Resend } from "resend";
import { ZeroDrop } from "zerodrop-client";

const resend = new Resend(process.env.RESEND_API_KEY);
const mail = new ZeroDrop();

/**
 * Test: Email verification flow
 *
 * Resend sends the verification email.
 * ZeroDrop catches it at Cloudflare's edge.
 * email.magicLink is auto-extracted — no regex needed.
 */
test("email verification via magic link", async ({ page }) => {
  const inbox = mail.generateInbox();

  // Your app triggers a verification email via Resend
  await page.goto("/signup");
  await page.fill('[name="email"]', inbox);
  await page.click('[type="submit"]');

  // ZeroDrop catches the Resend email in <1s
  const email = await mail.waitForLatest(inbox, {
    timeout: 15000,
    filter: { from: "noreply@yourdomain.com", hasMagicLink: true },
  });

  // magicLink auto-extracted — no HTML parsing, no regex
  expect(email.magicLink).toBeTruthy();
  await page.goto(email.magicLink!);

  await expect(page).toHaveURL("/dashboard");
});

/**
 * Direct send test — use this to verify Resend → ZeroDrop works
 * without needing a full app running.
 */
test("resend delivers to zerodrop inbox", async () => {
  const inbox = mail.generateInbox();

  // Send directly via Resend SDK
  const { error } = await resend.emails.send({
    from: "Test <onboarding@resend.dev>",
    to: inbox,
    subject: "Verify your email",
    text: `Click to verify: https://yourapp.com/verify?token=abc123`,
  });

  expect(error).toBeNull();

  // ZeroDrop catches it
  const email = await mail.waitForLatest(inbox, { timeout: 15000 });

  expect(email.subject).toBe("Verify your email");
  expect(email.magicLink).toContain("verify?token=");
});
