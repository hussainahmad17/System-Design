import { Queue } from "bullmq";
import { env } from "../config/env.js";
import { withTimeout } from "../lib/cache.js";
import { queueRedis, whenReady } from "./connection.js";

// Three queues, so each kind of work gets its own speed limits in the worker:
//   email:       network-bound, many at once, but capped at Resend's rate limit
//   invoice:     CPU-bound (PDF rendering), only a couple at once
//   maintenance: the periodic sweep that re-adds jobs that never made it into the queue
export const QUEUE = { email: "email", invoice: "invoice", maintenance: "maintenance" };
export const JOB = {
  orderEmail: "order-confirmation",
  welcomeEmail: "welcome",
  invoice: "invoice-pdf",
  sweep: "sweep-orders",
};

const DAY_S = 24 * 60 * 60;
// Retries with exponential backoff: wait 30 s, 1 m, 2 m, 4 m, 8 m between tries (~15 min in all).
// That rides out a short Resend outage without hammering it.
// Finished jobs are kept for a while: the job id stays "taken", so the same job can't be
// added twice, and failed jobs stay visible for 30 days to inspect and retry by hand.
const JOB_OPTIONS = {
  [QUEUE.email]: {
    attempts: 6,
    backoff: { type: "exponential", delay: 30_000 },
    removeOnComplete: { age: 7 * DAY_S, count: 10_000 },
    removeOnFail: { age: 30 * DAY_S },
  },
  [QUEUE.invoice]: {
    attempts: 4,
    backoff: { type: "exponential", delay: 10_000 },
    removeOnComplete: { age: 7 * DAY_S, count: 10_000 },
    removeOnFail: { age: 30 * DAY_S },
  },
  [QUEUE.maintenance]: {
    attempts: 1, // the next scheduled sweep is the retry
    removeOnComplete: { count: 50 },
    removeOnFail: { count: 50 },
  },
};

// Job ids are built from the order/user id. BullMQ refuses a second job with an id it already
// holds, so adding the same job twice (a retried request, the sweep) is a no-op: idempotent.
// (BullMQ ids can't contain ":", hence "-".)
export const jobId = {
  orderEmail: (orderId) => `order-email-${orderId}`,
  invoice: (orderId) => `invoice-${orderId}`,
  welcomeEmail: (userId) => `welcome-${userId}`,
};

// Adding a job is one Redis round trip (~1 ms). If the queue Redis is slow or down, give up
// after 1 s: the order is already saved, and the sweep will add the job later.
const ADD_TIMEOUT_MS = 1000;

let conn = null;
const queues = new Map();

/** Connect the producer side. Never throws: the API runs without background jobs if this fails. */
export async function connectQueues() {
  if (!env.QUEUE_REDIS_URL) {
    console.log("Queue: QUEUE_REDIS_URL not set, background jobs (emails, invoices) disabled");
    return;
  }
  conn = queueRedis("producer");
  try {
    await whenReady(conn);
    console.log("Queue Redis connected");
  } catch (err) {
    // Not fatal. ioredis keeps reconnecting in the background; adds fail fast until then.
    console.warn("Queue: could not connect yet, jobs will be skipped until it does:", err.message);
  }
}

export function getQueue(name) {
  if (!conn) throw new Error("Queue not connected");
  let q = queues.get(name);
  if (!q) {
    q = new Queue(name, { connection: conn, defaultJobOptions: JOB_OPTIONS[name] });
    q.on("error", () => {}); // the connection already logs Redis errors
    queues.set(name, q);
  }
  return q;
}

/**
 * Add one job. Returns true if it is in the queue (or already was), false if it could not be
 * added. Never throws: callers run it AFTER their real work is saved, and a queue problem must
 * not turn a successful order into an error.
 */
export async function enqueue(queueName, jobName, data, id) {
  if (!conn) return false;
  // Known to be down: skip at once. Otherwise BullMQ waits for the connection, and during an
  // outage every order would leave a pending add behind for the full timeout.
  if (conn.status !== "ready") {
    console.warn(`Queue: Redis ${conn.status}, skipped ${id} (the sweep will add it later)`);
    return false;
  }
  try {
    await withTimeout(getQueue(queueName).add(jobName, data, { jobId: id }), ADD_TIMEOUT_MS, "queue add");
    return true;
  } catch (err) {
    console.warn(`Queue: could not add ${id}:`, err.message);
    return false;
  }
}

/** After an order is COMMITTED: confirmation email + invoice PDF, both in the background. */
export function enqueueOrderFollowUps(orderId) {
  const id = String(orderId);
  return Promise.all([
    enqueue(QUEUE.email, JOB.orderEmail, { orderId: id }, jobId.orderEmail(id)),
    enqueue(QUEUE.invoice, JOB.invoice, { orderId: id }, jobId.invoice(id)),
  ]);
}

/** After a sign-up is saved. */
export function enqueueWelcomeEmail(userId) {
  const id = String(userId);
  return enqueue(QUEUE.email, JOB.welcomeEmail, { userId: id }, jobId.welcomeEmail(id));
}

export const queueState = () => (conn ? conn.status : "disabled");

export async function closeQueues() {
  await Promise.all([...queues.values()].map((q) => q.close().catch(() => {})));
  queues.clear();
  if (conn) await conn.quit().catch(() => {});
  conn = null;
}
