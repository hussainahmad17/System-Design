# System Design Series

Learning system design by **building it**. This repo has two parts:

1. **Notes** on core system design concepts, in short point form.
2. **Scale Cart**, a real MERN e-commerce app where those concepts are applied and deployed.

**Live demo:** https://scalecart.duckdns.org

![Roadmap](images/Roadmap.png)

---

## Repo map

| Folder | What is inside |
| --- | --- |
| [docs/](docs/) | Concept notes (caching, scaling, CAP, indexing, Nginx, and more) |
| [docs/system_designs/](docs/system_designs/) | Design write-ups for well-known systems (URL shortener, WhatsApp) |
| [projects/imtiaz_mart/backend/](projects/imtiaz_mart/backend/) | Scale Cart API: Node.js, Express 5, MongoDB, Redis, BullMQ |
| [projects/imtiaz_mart/frontend/](projects/imtiaz_mart/frontend/) | Scale Cart web app: React 19, TypeScript, Vite |
| [projects/imtiaz_mart/deploy/](projects/imtiaz_mart/deploy/) | Nginx config, systemd services and deploy script for AWS EC2 |
| [images/](images/) | Diagrams used in the notes |

---

## Concepts applied in Scale Cart

Each row links to the code, so you can see the concept working in a real app.

| Concept | What it does here | Code |
| --- | --- | --- |
| **Reverse proxy** | Nginx is the only public entry point. Node listens on 127.0.0.1, so the app ports are never exposed. | [nginx-scale_cart.conf](projects/imtiaz_mart/deploy/nginx-scale_cart.conf) |
| **Load balancing** | Nginx spreads traffic over 3 Node processes (`least_conn`), with health-based failover. | [nginx-scale_cart.conf](projects/imtiaz_mart/deploy/nginx-scale_cart.conf), [scalecart-api@.service](projects/imtiaz_mart/deploy/scalecart-api@.service) |
| **Horizontal scaling** | The API is stateless (JWT), so any process can serve any request. | [tokens.js](projects/imtiaz_mart/backend/src/lib/tokens.js) |
| **Cache-aside with Redis** | Product lists, counts, search results and profiles are cached with a TTL. If Redis is down, the app still works (fail open). | [cache.js](projects/imtiaz_mart/backend/src/lib/cache.js) |
| **Single-flight (stampede protection)** | When a cache entry expires, only one request queries MongoDB. The others wait for its result. | [cache.js](projects/imtiaz_mart/backend/src/lib/cache.js) |
| **Cache invalidation by version** | A catalog version number in the cache key makes old entries stop being read after data changes. | [catalogVersion.js](projects/imtiaz_mart/backend/src/modules/products/catalogVersion.js) |
| **Bloom filter** | "Is this email or username taken?" is answered from memory, with no database query for most checks. | [bloomFilter.js](projects/imtiaz_mart/backend/src/lib/bloomFilter.js), [identityIndex.js](projects/imtiaz_mart/backend/src/modules/auth/identityIndex.js) |
| **Redis pub/sub** | Keeps the Bloom filter in sync across all API processes. | [identityIndex.js](projects/imtiaz_mart/backend/src/modules/auth/identityIndex.js) |
| **Distributed rate limiting** | Limits are counted in Redis, so they hold across all processes. Falls back to memory if Redis is down. | [rateLimit.js](projects/imtiaz_mart/backend/src/lib/rateLimit.js) |
| **Background jobs (message queue)** | Emails and invoice PDFs run in a separate worker through BullMQ, with retries. | [queues.js](projects/imtiaz_mart/backend/src/queue/queues.js), [worker.js](projects/imtiaz_mart/backend/src/worker.js) |
| **ACID transactions** | Placing an order and taking the stock happen together or not at all. | [order.service.js](projects/imtiaz_mart/backend/src/modules/orders/order.service.js) |
| **Idempotency** | An idempotency key stops a double click from creating two orders. | [order.model.js](projects/imtiaz_mart/backend/src/modules/orders/order.model.js) |
| **Cursor pagination** | Lists page with `after` / `before` cursors instead of slow `skip`. | [product.service.js](projects/imtiaz_mart/backend/src/modules/products/product.service.js) |
| **Compound indexes** | One index per filter and sort pattern, so list queries never scan the whole collection. | [product.model.js](projects/imtiaz_mart/backend/src/modules/products/product.model.js) |
| **Full-text search** | MongoDB Atlas Search with autocomplete, typo tolerance and synonyms. | [search.service.js](projects/imtiaz_mart/backend/src/modules/search/search.service.js) |
| **Secure auth** | Short-lived access token plus a refresh token in an httpOnly cookie, with revocation. | [tokens.js](projects/imtiaz_mart/backend/src/lib/tokens.js) |
| **AI support chat (MCP)** | An LLM answers customer questions by calling tools on an MCP server, with time and round limits. | [chat.service.js](projects/imtiaz_mart/backend/src/modules/chat/chat.service.js), [mcp/](projects/imtiaz_mart/backend/mcp/) |
| **Load testing** | ~700 requests/second, 0 errors in 41,498 requests, load split evenly over 3 processes. | [Load test report](projects/imtiaz_mart/loadtest/REPORT.md) |

---

## Architecture

```
            Browser
               |
        HTTPS (443) only
               |
   Nginx  (TLS, static files, load balancer)
        /       |       \
  Node :4001  :4002  :4003      <- listen on 127.0.0.1 only
        \       |       /
     Redis (cache, rate limits, pub/sub)
     MongoDB Atlas (data, search)
               |
     BullMQ worker (emails, invoice PDFs)
```

All of it runs on one AWS EC2 instance. The AWS security group allows only ports 22, 80 and 443.

---

## Concept notes

**Basics**
- [Planning before build](docs/hld/planning_before_build.md)
- [HLD (high-level design)](docs/hld/hld.md) and [LLD (low-level design)](docs/hld/lld.md)
- [Monolithic architecture](docs/hld/monolithic_arch.md)
- [REST API](docs/hld/REST%20API.md)
- [Latency and throughput](docs/hld/latency_&_throughput.md)

**Scaling and availability**
- [Horizontal and vertical scaling](docs/hld/Horizontal%20and%20vertical%20scaling.md)
- [Availability and consistency](docs/hld/availability&consistency.md)
- [CAP theorem](docs/hld/CAP%20Theorem.md)
- [Redundancy and replication](docs/hld/Redundancy%20and%20Replication.md)
- [Nginx as a reverse proxy](docs/hld/nginx_as_reverse_proxy.md)
- [Nginx as a load balancer](docs/hld/nginx_as_load_balancer.md)
- [VM vs Docker container](docs/hld/VM-vs-Docker_container.md)

**Databases and caching**
- [ACID properties](docs/hld/ACID%20Properties.md)
- [Normalization](docs/hld/Normalization.md)
- [Indexing](docs/hld/indexing.md)
- [Database optimization techniques](docs/hld/db_optimization_techniques.md)
- [Redis cache](docs/hld/Redis_Cache.md)
- [Bloom filter](docs/hld/bloom_filter.md)

**System design case studies**
- [URL shortener](docs/system_designs/url_shortner.md)
- [WhatsApp](docs/system_designs/whatsapp.md)

---

## Run Scale Cart locally

You need Node.js 22+, a MongoDB connection string and (optionally) Redis.

```bash
# Backend
cd projects/imtiaz_mart/backend
npm install
# create a .env file with your own values (MongoDB URI, JWT secrets, Redis URL, ...)
npm run dev          # API
npm run worker:dev   # background jobs (separate terminal)
npm test             # unit tests

# Frontend
cd projects/imtiaz_mart/frontend
npm install
npm run dev
```

Redis is optional. Without it, caching and shared rate limits switch off, but the app keeps working.

---

## Tech stack

**Backend:** Node.js, Express 5, MongoDB (Mongoose), Redis, BullMQ, Zod, JWT
**Frontend:** React 19, TypeScript, Vite
**Infrastructure:** AWS EC2, Nginx, systemd, Let's Encrypt (TLS)
