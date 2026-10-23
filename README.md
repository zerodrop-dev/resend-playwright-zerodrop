# resend-playwright-zerodrop

[![CI](https://github.com/zerodrop-dev/resend-playwright-zerodrop/actions/workflows/ci.yml/badge.svg)](https://github.com/zerodrop-dev/resend-playwright-zerodrop/actions/workflows/ci.yml)
[![zerodrop-client](https://img.shields.io/npm/v/zerodrop-client.svg?label=zerodrop-client)](https://www.npmjs.com/package/zerodrop-client)
[![resend](https://img.shields.io/npm/v/resend.svg?label=resend)](https://www.npmjs.com/package/resend)

> Send with Resend. Catch with ZeroDrop.

Testing Resend email flows with Playwright — email verification, magic links, OTP, password reset. No regex, no shared inboxes, no Docker.

```bash
git clone https://github.com/zerodrop-dev/resend-playwright-zerodrop
cd resend-playwright-zerodrop
npm install
cp .env.example .env   # add RESEND_API_KEY, RESEND_FROM and ZERODROP_API_KEY
npx playwright install chromium
npm test
```

## What this tests

| Test file | Email flow | ZeroDrop field |
|---|---|---|
| `email-verification.spec.ts` | Signup verification | `email.magicLink` |
| `magic-link.spec.ts` | Passwordless login | `email.magicLink` |
| `otp.spec.ts` | OTP sign-in | `email.otp` |
| `password-reset.spec.ts` | Password reset | `email.magicLink` |

Each test file includes:
- A full E2E test against your app
- A direct Resend → ZeroDrop test (no app needed)

## How it works

```typescript
import { Resend } from "resend";
import { ZeroDrop } from "zerodrop-client";

const resend = new Resend(process.env.RESEND_API_KEY);
const mail = new ZeroDrop(); // reads ZERODROP_API_KEY

test("email verification", async ({ page }) => {
  const inbox = mail.generateInbox(); // instant, no network request

  // Resend sends the email
  await resend.emails.send({
    from: process.env.RESEND_FROM!, // an address on a domain you've verified in Resend
    to: inbox,
    subject: "Verify your email",
    text: "Click to verify: https://yourapp.com/verify?token=abc123",
  });

  // ZeroDrop catches it at Cloudflare's edge
  const email = await mail.waitForLatest(inbox, { timeout: 15000 });

  email.otp        // "847291" — auto-extracted, no regex
  email.magicLink  // "https://yourapp.com/verify?token=abc123" — auto-extracted
});
```

## Stack

| Tool | Purpose |
|---|---|
| [Resend](https://resend.com) | Email sending |
| [ZeroDrop](https://zerodrop.dev) | Email catching + OTP/magic link extraction |
| [Playwright](https://playwright.dev) | E2E testing |

## Setup

**1. Clone and install**

```bash
git clone https://github.com/zerodrop-dev/resend-playwright-zerodrop
cd resend-playwright-zerodrop
npm install
npx playwright install chromium
```

**2. Configure environment**

```bash
cp .env.example .env
```

Fill in:

- `RESEND_API_KEY` from [resend.com/api-keys](https://resend.com/api-keys).
- `RESEND_FROM`, an address on a domain you've verified at [resend.com/domains](https://resend.com/domains), such as `Auth <auth@yourdomain.com>`. Resend's shared `onboarding@resend.dev` only sends to your own Resend account's address, so it can't reach a ZeroDrop inbox. Without `RESEND_FROM`, the direct Resend → ZeroDrop tests are skipped.
- `ZERODROP_API_KEY`, a free key from [zerodrop.dev/keys](https://zerodrop.dev/keys) (sign in with GitHub). Without a key, one sender can reach only 5 different inboxes a day, and a full run of this suite uses more. With a key, inbox names start with your key's prefix, only your key can read them, and they aren't limited.

**3. Run tests**

```bash
npm test
```

## GitHub Actions CI

```yaml
- uses: actions/checkout@v4
- uses: actions/setup-node@v4
  with:
    node-version: 20
- run: npm install
- run: npx playwright install --with-deps chromium
- run: npm test
env:
  RESEND_API_KEY: ${{ secrets.RESEND_API_KEY }}
  RESEND_FROM: Auth <auth@yourdomain.com>
  ZERODROP_API_KEY: ${{ secrets.ZERODROP_API_KEY }}
  APP_URL: https://your-staging-url.com
```

No Docker. No SMTP. ZeroDrop works out of the box in CI.

## Why ZeroDrop

Resend handles the sending side perfectly. The catching side — reading verification emails in tests — is the unsolved gap.

| Approach | Problem |
|---|---|
| Mock the email | Tests pass while broken emails ship |
| Shared Gmail inbox | Race conditions in parallel test runs |
| MailHog | Requires Docker, doesn't test real Resend delivery |

ZeroDrop gives each test a real isolated inbox, and emails sent via Resend arrive there for real. OTPs and magic links are extracted at Cloudflare's edge — your test just reads `email.otp` or `email.magicLink`.

Free to try at [zerodrop.dev](https://zerodrop.dev); a free API key for CI at [zerodrop.dev/keys](https://zerodrop.dev/keys).

## Related

- [ZeroDrop docs](https://docs.zerodrop.dev)
- [Resend docs](https://resend.com/docs)
- [Better Auth + Playwright + ZeroDrop](https://github.com/zerodrop-dev/better-auth-playwright-zerodrop)
