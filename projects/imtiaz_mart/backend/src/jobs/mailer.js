import { UnrecoverableError } from "bullmq";
import { Resend } from "resend";
import { env } from "../config/env.js";
import { withTimeout } from "../lib/cache.js";

// A send slower than this is treated as failed and retried. The idempotency key makes that
// retry safe: if the slow send did go through, Resend returns the same email instead of a second one.
const SEND_TIMEOUT_MS = 15_000;

// Worth trying again later: rate limits, quotas that reset daily, Resend's own outages.
// Everything else (bad address, bad API key, unverified sender) fails the same way every
// time, so retrying only wastes attempts: those become UnrecoverableError (no more retries).
const RETRYABLE = new Set([
  "rate_limit_exceeded",
  "daily_quota_exceeded",
  "concurrent_idempotent_requests",
  "application_error",
  "internal_server_error",
]);

/** @param {{name: string, statusCode: number|null}} error a Resend error response */
export function isRetryable(error) {
  return RETRYABLE.has(error.name) || error.statusCode == null || error.statusCode === 429 || error.statusCode >= 500;
}

let client = null;
const resend = () => (client ??= new Resend(env.RESEND_API_KEY));

/**
 * @param {{to: string, subject: string, html: string, text: string, idempotencyKey: string}} msg
 * @returns {Promise<string>} Resend's email id
 */
export async function sendEmail({ to, subject, html, text, idempotencyKey }) {
  const { data, error } = await withTimeout(
    resend().emails.send({ from: env.MAIL_FROM, to, subject, html, text }, { idempotencyKey }),
    SEND_TIMEOUT_MS,
    "Resend send",
  );
  if (error) {
    const message = `Resend ${error.name} (${error.statusCode ?? "no status"}): ${error.message}`;
    throw isRetryable(error) ? new Error(message) : new UnrecoverableError(message);
  }
  return data.id;
}
