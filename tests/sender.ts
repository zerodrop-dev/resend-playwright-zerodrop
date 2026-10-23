import { Resend } from "resend";

// The direct Resend → ZeroDrop tests need a Resend API key and a sender.
// Resend sends from its shared test address (onboarding@resend.dev) only to
// the email address of your own Resend account, so it can't reach a ZeroDrop
// inbox: send from an address on a domain you've verified at
// https://resend.com/domains instead. The full E2E tests need neither, since
// your app does the sending.
export const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;
export const FROM = process.env.RESEND_FROM;

export const NEEDS_RESEND =
  'Set RESEND_API_KEY, and RESEND_FROM to an address on a domain you verified in Resend, e.g. "Auth <auth@yourdomain.com>"';
