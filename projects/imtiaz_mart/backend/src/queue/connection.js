import { Redis } from "ioredis";
import { env } from "../config/env.js";

// Connections to the QUEUE Redis (QUEUE_REDIS_URL), never the cache Redis (REDIS_URL).
//
// Two kinds, because the API and the worker want opposite things when Redis is down:
//   producer (API):  fail FAST. A customer is waiting for the order response; adding a job
//                    must never hang it. Commands fail at once instead of waiting offline.
//   worker:          WAIT and retry forever. Nobody is waiting on the worker; BullMQ needs
//                    maxRetriesPerRequest: null for its blocking "wait for the next job" call.

const retryStrategy = (times) => Math.min(times * 500, 10_000); // 0.5 s, 1 s ... capped at 10 s

export function queueRedis(role) {
  const producer = role === "producer";
  const conn = new Redis(env.QUEUE_REDIS_URL, {
    connectTimeout: 5000,
    retryStrategy,
    maxRetriesPerRequest: producer ? 1 : null,
    enableOfflineQueue: !producer,
  });
  // Without an error listener, a network blip would crash the process. Log at most every 30 s.
  let lastLog = 0;
  conn.on("error", (err) => {
    if (Date.now() - lastLog > 30_000) {
      console.warn(`Queue Redis (${role}) error:`, err.message);
      lastLog = Date.now();
    }
  });
  return conn;
}

/** Resolves when the connection can take commands, rejects after `ms`. */
export function whenReady(conn, ms = 5000) {
  if (conn.status === "ready") return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      conn.off("ready", onReady);
      reject(new Error(`queue Redis not ready after ${ms} ms`));
    }, ms);
    const onReady = () => {
      clearTimeout(timer);
      resolve();
    };
    conn.once("ready", onReady);
  });
}

/**
 * The queue Redis must never delete keys to free memory: with any other policy, a full Redis
 * silently drops waiting jobs (= emails that are never sent). Reads INFO, which works even on
 * managed Redis where the CONFIG command is disabled.
 * @returns {Promise<string>} the current maxmemory-policy
 */
export async function evictionPolicy(conn) {
  const info = await conn.info("memory");
  return info.match(/^maxmemory_policy:(\S+)/m)?.[1] ?? "unknown";
}
