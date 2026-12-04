# Scale Cart: Load Test Report

**Date:** 4 December 2026
**Target:** https://scalecart.duckdns.org (live production server)
**Result:** about **700 requests per second**, **0 errors in 41,498 requests**, with traffic spread evenly over 3 Node.js processes.

![Load test results](load-test-proof.png)

Also available as an interactive page: [REPORT.html](REPORT.html) (download and open in a browser).

---

## 1. Summary

| Metric | Value |
| --- | --- |
| Total requests sent | **41,498** |
| Failed requests (5xx, 429, timeouts) | **0 (0.00%)** |
| Peak throughput | **698 requests/second** |
| Throughput with stable latency | **657 requests/second** at 400 concurrent connections |
| Cache hit rate (Redis) | **98.8%** (41,009 hits, 489 misses) |
| Load spread across 3 processes | **33.6% / 33.2% / 33.1%** |
| Estimated people browsing at once | **about 3,500 to 7,000** (see section 5) |

---

## 2. System under test

```
 Client ──HTTPS──> Nginx (TLS, load balancer, least_conn)
                     ├─> Node.js :4001 ─┐
                     ├─> Node.js :4002 ─┼─> Redis (cache)  ─> MongoDB Atlas
                     └─> Node.js :4003 ─┘
```

- **Server:** one AWS EC2 instance, 2 vCPU, region ap-southeast-2 (Sydney).
- **App:** 3 Node.js processes (Express 5) behind Nginx, managed by systemd.
- **Cache:** Redis cache-aside with a TTL, plus single-flight to stop cache stampedes.
- **Database:** MongoDB Atlas, with compound indexes for every filter and sort.

---

## 3. Method

- **Script:** [load.mjs](load.mjs). It is read-only and sends only GET requests.
- **Traffic:** realistic browsing. Each request picks a random category (5) and sort order (4), so it covers 20 different product-list pages.
  Example: `GET /api/v1/products?limit=12&category=watches&sort=best-selling`
- **Stages:** 25, 50, 100, 200, 400 and 800 concurrent connections, 20 seconds each, with a 3-second pause between stages.
- **Each connection** sends its next request as soon as the previous one finishes, so there is no idle time.
- **Raw output:** [results-2026-12-04.jsonl](results-2026-12-04.jsonl) has one JSON line per stage.

Run it yourself:
```bash
node load.mjs browse 25,50,100,200,400,800 20
```

---

## 4. Results

| Concurrent connections | Requests/sec | p50 | p95 | p99 | Max | Errors |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 25 | 42.4 | 520 ms | 677 ms | 2,197 ms | 2,928 ms | 0% |
| 50 | 89.9 | 520 ms | 711 ms | 1,353 ms | 1,434 ms | 0% |
| 100 | 176.6 | 526 ms | 705 ms | 1,437 ms | 1,768 ms | 0% |
| 200 | 322.4 | 539 ms | 1,065 ms | 2,426 ms | 2,693 ms | 0% |
| **400** | **656.6** | **540 ms** | **726 ms** | 2,273 ms | 2,501 ms | **0%** |
| 800 | 698.4 | 782 ms | 3,235 ms | 4,263 ms | 4,394 ms | 0% |

*p50 / p95 / p99: 50%, 95% and 99% of requests were faster than this.*

```mermaid
xychart-beta
    title "Throughput vs concurrent connections"
    x-axis "Concurrent connections" [25, 50, 100, 200, 400, 800]
    y-axis "Requests per second" 0 --> 800
    line [42, 90, 177, 322, 657, 698]
```

```mermaid
xychart-beta
    title "p95 latency vs concurrent connections"
    x-axis "Concurrent connections" [25, 50, 100, 200, 400, 800]
    y-axis "p95 latency (ms)" 0 --> 3500
    line [677, 711, 705, 1065, 726, 3235]
```

### Load balancing: requests served by each process

| Stage | :4001 | :4002 | :4003 |
| --- | ---: | ---: | ---: |
| 400 connections | 4,506 (33.4%) | 4,472 (33.2%) | 4,497 (33.4%) |
| 800 connections | 5,066 (33.6%) | 5,005 (33.2%) | 4,991 (33.1%) |

### Cache

| Stage | Hits | Misses |
| --- | ---: | ---: |
| 25 (cold start) | 823 | 47 |
| 50 to 200 | 12,091 | 0 |
| 400 | 13,380 | 95 |
| 800 | 14,715 | 347 |

---

## 5. What the results show

1. **Linear scaling up to 400 connections.** Each time the connections double, the throughput doubles and the p50 latency stays at about 520–540 ms.
2. **The knee is between 400 and 800.** Throughput only grows from 657 to 698 requests per second, and p95 latency jumps from 0.7 s to 3.2 s. Requests start waiting in a queue.
3. **No failures under overload.** Even past the knee, every request succeeded. The system slows down, but it doesn't break.
4. **Even load balancing.** Nginx `least_conn` kept each process within 0.5% of one third of the traffic.
5. **The cache absorbs the reads.** 98.8% of requests never reached MongoDB.
6. **The numbers agree with Little's law** (connections = throughput × response time): 400 ÷ 657 req/s ≈ 0.61 s, which matches the measured latency.

**Concurrent users estimate.** A test connection never pauses. A real person sends about 1 API request every 5 to 10 seconds while browsing.
- 700 req/s × 5 s ≈ **3,500 people at once**
- 700 req/s × 10 s ≈ **7,000 people at once**

---

## 6. Limits of this test

- **The client may be the bottleneck.** The test ran from a single laptop far from the server (about 370 ms round trip). Most of the 520 ms p50 is network distance, not server time. An earlier run hit the same ceiling (640–690 req/s), which suggests a client or network limit. The server's true limit may be higher.
- **Only cached browsing traffic was tested.** Login, uncached search, checkout and orders use MongoDB and transactions, and they cost more per request. They weren't load-tested, because that would write test data into the production database.
- **One server.** All 3 processes share 2 vCPUs. If the EC2 instance goes down, the whole site goes down.

## 7. Next steps

- Run the same script from an EC2 instance in the same region, and record server CPU with `htop`, to find the server's real ceiling.
- Load-test write paths (sign-up, checkout) against a separate test database.
- Scale horizontally: add a second EC2 server behind a load balancer to remove the single point of failure.
