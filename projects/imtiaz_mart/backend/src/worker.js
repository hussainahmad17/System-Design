import { UnrecoverableError, Worker } from "bullmq";
import { env } from "./config/env.js";
import { connectMongo, disconnectMongo } from "./db/mongo.js";
import { withTimeout } from "./lib/cache.js";
import { processInvoice, processOrderEmail, processSweep, processWelcomeEmail } from "./jobs/processors.js";
import { Order } from "./modules/orders/order.model.js";
import { closeQueues, connectQueues, getQueue, JOB, QUEUE } from "./queue/queues.js";
import { evictionPolicy, queueRedis } from "./queue/connection.js";

// The background worker: a SEPARATE process from the API (npm run worker).
// It takes jobs from the queue Redis and runs them. Slow or CPU-heavy work (sending email,
// rendering PDFs) happens here, so it can never slow down a customer's request.

const SWEEP_EVERY_MS = 10 * 60 * 1000;

async function start() {
  if (!env.QUEUE_REDIS_URL) {
    console.error("Worker: QUEUE_REDIS_URL is not set. Nothing to do.");
    process.exit(1);
  }

  // Check the eviction policy before taking any job. With any policy other than noeviction,
  // a full Redis deletes keys to make room, and those keys can be waiting jobs.
  const check = queueRedis("worker");
  let policy;
  try {
    policy = await withTimeout(evictionPolicy(check), 10_000, "queue Redis");
  } finally {
    check.disconnect();
  }
  if (policy !== "noeviction") {
    const msg = `Queue Redis maxmemory-policy is "${policy}", it must be "noeviction" (jobs could be deleted).`;
    if (env.isProd) {
      console.error(`Worker: refusing to start. ${msg}`);
      process.exit(1);
    }
    console.warn(`Worker WARNING: ${msg}`);
  }

  await connectMongo();
  await Order.createIndexes(); // the sweep needs the "created" index (a no-op if it exists)
  await connectQueues(); // producer side: the sweep adds jobs

  // One handler per job name. A job name with no handler is a bug: fail it for good.
  const route = (handlers) => (job) => {
    const handler = handlers[job.name];
    if (!handler) throw new UnrecoverableError(`No handler for job "${job.name}"`);
    return handler(job);
  };

  const workers = [];
  const add = (queueName, processor, opts) => {
    const w = new Worker(queueName, processor, { connection: queueRedis("worker"), ...opts });
    w.on("failed", (job, err) => {
      if (!job) return;
      const final = err instanceof UnrecoverableError || job.attemptsMade >= (job.opts.attempts ?? 1);
      // final = it will not run again. It stays in the "failed" list for 30 days to inspect or retry.
      console[final ? "error" : "warn"](
        `Job ${job.id} ${final ? "FAILED for good" : "failed, will retry"} (attempt ${job.attemptsMade}/${job.opts.attempts ?? 1}): ${err.message}`,
      );
    });
    w.on("completed", (job, result) => console.log(`Job ${job.id} done`, result ? JSON.stringify(result) : ""));
    w.on("error", (err) => console.warn(`Worker ${queueName} error:`, err.message)); // without it, an error would crash the process
    workers.push(w);
  };

  if (env.RESEND_API_KEY) {
    // Sending email waits on the network, so several at once is fine, but never faster than
    // Resend allows (the limiter is shared by every worker process on this queue).
    add(QUEUE.email, route({ [JOB.orderEmail]: processOrderEmail, [JOB.welcomeEmail]: processWelcomeEmail }), {
      concurrency: 5,
      limiter: { max: env.MAIL_RATE_PER_SECOND, duration: 1000 },
    });
  } else {
    console.warn("Worker: RESEND_API_KEY not set. Email jobs will WAIT in the queue (not lost) until it is set.");
  }
  // PDF rendering uses the CPU, and Node runs JS on one thread: 2 at once is plenty
  add(QUEUE.invoice, route({ [JOB.invoice]: processInvoice }), { concurrency: 2 });
  add(QUEUE.maintenance, route({ [JOB.sweep]: processSweep }), { concurrency: 1 });

  // Stored in Redis, so with several worker processes the sweep still runs once per interval
  await getQueue(QUEUE.maintenance).upsertJobScheduler("sweep-orders", { every: SWEEP_EVERY_MS }, { name: JOB.sweep });

  console.log(`Worker running (pid ${process.pid}). Queues: ${workers.map((w) => w.name).join(", ")}`);

  // Graceful shutdown: stop taking new jobs, let running ones finish, then close connections.
  // A job cut off by a hard kill isn't lost: BullMQ sees it "stalled" and runs it again.
  let stopping = false;
  const shutdown = async (signal) => {
    if (stopping) return;
    stopping = true;
    console.log(`${signal} received, finishing running jobs`);
    setTimeout(() => process.exit(1), 30_000).unref(); // give up after 30 s
    await Promise.all(workers.map((w) => w.close()));
    await Promise.all([closeQueues(), disconnectMongo()]);
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

start().catch((err) => {
  console.error("Worker failed to start:", err.message);
  process.exit(1);
});
