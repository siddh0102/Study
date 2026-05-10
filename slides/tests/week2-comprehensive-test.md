# Week 2 Comprehensive Test — Data-Intensive Systems & Resilience

> Cross-cutting synthesis questions spanning all Week 2 topics
> Sources: Designing Data-Intensive Applications (Kleppmann), microservices.io patterns, AWS Builders' Library
> Questions: 15 scenario-based, requiring synthesis across multiple topics

---

## Q1: Your multi-region e-commerce platform uses leader-based replication with a write leader in us-east-1. Users in eu-west-1 report seeing stale product prices for up to 30 seconds after updates. The product team has added a Redis cache (TTL 60s) in each region. Diagnose the full consistency picture and design a layered solution addressing replication lag, cache staleness, and user expectations.

### Key Points (self-grade checklist)
- [ ] Identify two sources of staleness: replication lag (async follower in eu-west is behind leader) + cache TTL (up to 60s of additional staleness)
- [ ] Worst case: 30s replication lag + 60s cache TTL = user could see 90-second-old data
- [ ] Solutions for replication lag: read-your-own-writes guarantee (route writes' owner to leader for subsequent reads), or causal consistency via version vectors
- [ ] Solutions for cache: cache invalidation on write (publish invalidation event when price changes), or reduce TTL for price-critical paths
- [ ] Design: write publishes "price-changed" event → cache invalidation subscriber in each region clears stale entries → next read hits follower (which may still lag) → consider reading from leader for "just changed" data
- [ ] Trade-off: strong consistency (always read from leader) eliminates staleness but adds cross-region latency; eventual consistency with aggressive invalidation is the pragmatic middle ground

### Red Flags
- Only fixing the cache without addressing replication lag (or vice versa)
- Proposing "just use strong consistency everywhere" without acknowledging the latency cost for eu-west users
- Not recognizing that cache invalidation + replication lag can create a race condition (cache cleared but follower still behind)

### Reference Answer
There are two staleness layers compounding: async replication lag (~30s) plus Redis TTL (60s), yielding up to 90s of stale prices. I'd attack both: First, reduce cache staleness via event-driven invalidation — when a price updates, publish a "PriceChanged" event that cache subscribers in each region consume to immediately invalidate the stale entry. Second, for the replication gap, implement "read-your-own-writes" — after an admin updates a price, their subsequent reads route to the leader (or a synchronous replica). For other users, the cache invalidation plus follower reads gives ~30s worst-case staleness (just the replication lag). If 30s is still unacceptable for prices, consider synchronous replication for the pricing table specifically (at the cost of write latency) or a CRDT-based price that converges quickly. Document the trade-off: we accept 30s eventual consistency for read performance, with event-driven cache invalidation preventing the 90s worst case.

---

## Q2: A payment service processes transactions using a local PostgreSQL database with serializable isolation. It needs to notify a shipping service and an analytics service after each successful payment. Design the integration using the transactional outbox pattern, explain why dual-writes would fail, and describe how you'd handle schema evolution of the outbox events over time.

### Key Points (self-grade checklist)
- [ ] Dual-write problem: writing to DB + message broker is not atomic — if either fails after the other succeeds, you get inconsistency (payment recorded but no notification, or notification sent but payment rolled back)
- [ ] Outbox pattern: write the domain event to an "outbox" table in the SAME transaction as the payment — guaranteed atomicity
- [ ] A relay process (polling publisher or CDC-based log tailing) reads the outbox and publishes to the message broker — at-least-once delivery
- [ ] Consumers must be idempotent (handle duplicate events gracefully) because at-least-once means possible redelivery
- [ ] Schema evolution: use a schema registry with backward-compatible changes (Avro/Protobuf); outbox events include a schema version field
- [ ] When evolving: add new optional fields (backward compatible), never remove or rename fields; consumers ignore unknown fields

### Red Flags
- Proposing to write to the database and broker in sequence without acknowledging the atomicity problem
- Not mentioning idempotent consumers (at-least-once delivery means duplicates)
- Ignoring schema evolution — assuming event format never changes

### Reference Answer
Dual-writes fail because there's no atomicity across two systems: if payment commits to PostgreSQL but the broker publish fails (network blip), shipping never gets notified. If we publish first and the DB write fails, we've notified about a non-existent payment. The outbox pattern solves this: within the serializable transaction that records the payment, we also INSERT into a `payment_outbox` table with the event payload. A separate relay process (CDC via Debezium tailing the WAL, or a polling publisher) reads unpublished outbox rows and publishes them to Kafka. This guarantees at-least-once delivery — consumers (shipping, analytics) must be idempotent (use payment_id as deduplication key). For schema evolution: events are serialized with Avro and a schema registry. Evolution rules: only additive changes (new optional fields), consumers use schema resolution to handle old+new formats. The outbox table stores the schema version alongside the payload, so the relay can serialize correctly even during rolling upgrades.

---

## Q3: Your system uses a saga (orchestration) for a 5-step order fulfillment process: Reserve Inventory → Charge Payment → Assign Warehouse → Schedule Shipping → Send Confirmation. Step 3 (Assign Warehouse) fails intermittently due to a flaky third-party WMS API. Design a resilience strategy combining timeouts, retries with backoff, circuit breakers, and fallback — then explain how this interacts with the saga's compensation logic.

### Key Points (self-grade checklist)
- [ ] Layer 1 - Timeout: set a deadline for the WMS call (e.g., 2 seconds) — don't wait indefinitely
- [ ] Layer 2 - Retry with exponential backoff + jitter: retry 3 times with increasing delays to handle transient failures
- [ ] Layer 3 - Circuit breaker: after N consecutive failures, stop calling WMS entirely for a cooldown period (fail fast)
- [ ] Layer 4 - Fallback: when circuit is open, use a fallback strategy (assign to default warehouse, or queue for manual assignment)
- [ ] Saga interaction: if all retries exhaust AND fallback is unacceptable, the saga must trigger compensation — release inventory (step 1 undo), refund payment (step 2 undo)
- [ ] Key insight: the fallback AVOIDS compensation — it's a degraded-but-forward path; only trigger compensation when no forward path exists

### Red Flags
- Retrying indefinitely without a circuit breaker (could overwhelm the flaky WMS)
- Not distinguishing between retriable failures (timeout, 503) and non-retriable failures (400 bad request, 404)
- Forgetting that compensation must undo steps IN REVERSE ORDER (and that each compensating action can itself fail)

### Reference Answer
I'd implement layered resilience for the WMS call: First, a 2-second timeout — if WMS doesn't respond, treat it as a failure. Second, retry with exponential backoff (200ms, 400ms, 800ms) plus jitter — handles transient blips. Third, a circuit breaker (5 failures in 60 seconds trips it open for 30 seconds) — when open, skip WMS entirely and go to fallback. The fallback assigns a default warehouse based on geographic proximity rules (degraded but forward-moving). This is critical for the saga: the fallback keeps the saga progressing forward, avoiding expensive compensation. Only if the fallback itself is unacceptable (e.g., no warehouse can serve the region) does the saga trigger compensation: cancel shipping schedule (step 4 wasn't reached), release warehouse assignment (step 3 was partial — clean up), refund payment (step 2 undo), release inventory (step 1 undo). Each compensating action also needs its own retry logic since compensation failures create "stuck" sagas requiring manual intervention.

---

## Q4: You're building a multi-tenant SaaS platform serving 500 tenants. Five of them generate 80% of traffic. Design the data layer combining shuffle-sharding for isolation, caching for performance, and replication for durability. How do you prevent a noisy neighbor from degrading service for others?

### Key Points (self-grade checklist)
- [ ] Shuffle-sharding: assign each tenant to a random subset of shards (e.g., 2 of 8 shards) — limits blast radius of a noisy tenant to only co-located tenants
- [ ] For the 5 large tenants: consider dedicated shards (1:1 mapping) to completely isolate their load — they can't impact anyone else
- [ ] Caching strategy: per-tenant cache partitions with separate TTLs; large tenants get dedicated cache clusters to prevent eviction of small tenants' data
- [ ] Replication: each shard uses leader-follower replication for durability; read replicas absorb read-heavy large tenants without impacting write performance
- [ ] Rate limiting per tenant: even with shuffle-sharding, add per-tenant rate limits as a defense-in-depth layer
- [ ] Monitoring: per-tenant metrics (latency, error rate, cache hit rate) to detect degradation before it impacts SLOs

### Red Flags
- Using a single shared pool without any tenant isolation (all 500 tenants on same resources)
- Only using rate limiting without architectural isolation (rate limiting alone doesn't prevent resource exhaustion)
- Not differentiating strategy for the 5 large tenants vs. the 495 small ones

### Reference Answer
I'd combine multiple isolation patterns. For the 495 small tenants: shuffle-sharding assigns each to 2 of 8 database shards — if one tenant spikes, only ~62 co-located tenants are affected (not all 495). Each shard has leader-follower replication: reads go to followers, writes to leaders, giving durability without write contention. For the 5 large tenants: dedicated shards (1:1) with their own read replicas — complete isolation. Caching: each shard has a Redis cluster; large tenants get dedicated cache pools (preventing their working set from evicting small tenants' data via LRU). Small tenants share cache pools partitioned by tenant ID with per-tenant memory quotas. Defense-in-depth: per-tenant rate limiting (requests/second and concurrent connections), per-tenant connection pools to the database, and per-tenant circuit breakers. Monitoring: alert when any tenant's p99 latency exceeds SLO — the shard assignment lets us quickly identify which neighbors are impacting whom.

---

## Q5: An API Gateway fronts 30 microservices. The mobile team wants a BFF for their app, the web team wants a different BFF, and the platform team wants a service mesh with sidecars. Design the communication layer architecture, explaining what goes where and why — distinguish between concerns that belong at the gateway, in a BFF, and in a sidecar.

### Key Points (self-grade checklist)
- [ ] API Gateway: cross-cutting concerns that apply to ALL traffic — rate limiting, authentication, TLS termination, request routing, API versioning
- [ ] BFF (Backend-for-Frontend): client-specific aggregation and transformation — mobile BFF returns smaller payloads, handles offline-first patterns; web BFF supports richer data
- [ ] Sidecar: infrastructure concerns per-service — mutual TLS, observability (tracing, metrics), retry/circuit-breaker, service discovery
- [ ] Layering: External traffic → API Gateway → BFF (if client-specific) → Service Mesh (sidecar proxies) → Services
- [ ] Avoid putting business logic in the gateway (becomes a coupling bottleneck and single point of failure)
- [ ] BFFs owned by the frontend teams (not backend teams) — this aligns ownership with who needs changes most frequently

### Red Flags
- Putting business aggregation logic in the API Gateway (creating a "smart pipe" monolith)
- Having one BFF for all clients (defeats the purpose — might as well use the gateway)
- Implementing retry/circuit-breaker in both the BFF AND the sidecar (double retry = retry storm)

### Reference Answer
I'd layer the concerns clearly. API Gateway handles edge concerns: TLS termination, authentication (JWT validation), global rate limiting, request routing, and API key management. It does NOT aggregate or transform data. Each BFF (mobile, web) handles client-specific orchestration: the mobile BFF combines 3 service calls into one response optimized for bandwidth (smaller payloads, pagination), handles push notification registration, and supports offline sync patterns. The web BFF provides richer responses with embedded resources. BFFs are owned by their respective frontend teams. Sidecars (Envoy/Linkerd) handle inter-service infrastructure: mutual TLS (zero-trust networking), distributed tracing injection, retry with circuit-breaking, and service discovery. Critical rule: retry logic lives ONLY in the sidecar — if the BFF also retries, you get multiplicative retry storms (BFF retries 3x, each hits sidecar which retries 3x = 9 calls). BFFs mark calls as "already retried" or delegate retry responsibility entirely to the mesh.

---

## Q6: Your CDC (Change Data Capture) pipeline streams database changes from a PostgreSQL source to downstream consumers via Kafka. A developer needs to add a new column to the source table. Walk through the full impact: encoding format evolution, consumer compatibility, stream processing jobs, and how the outbox pattern interacts with this change.

### Key Points (self-grade checklist)
- [ ] Adding a column is a schema change — impact depends on encoding format (Avro: backward/forward compatible if new field has default; JSON: consumers ignore unknown fields; Protobuf: new field number is compatible)
- [ ] CDC captures the WAL changes: new column appears in change events immediately after ALTER TABLE — old events don't have it
- [ ] Stream processing jobs: must handle both old events (without new field) and new events (with new field) during the transition window
- [ ] If using outbox pattern: the outbox event schema is decoupled from the table schema — you can add the table column without changing the outbox event format, then add it to the event format separately (staged rollout)
- [ ] Schema registry enforces compatibility: register new schema version, verify backward compatibility before allowing producers to publish
- [ ] Consumer deployment: consumers can be deployed before OR after the schema change (depending on compatibility mode) — backward compatible = new consumers can read old events; forward compatible = old consumers can read new events

### Red Flags
- Assuming all consumers will see the new column immediately (CDC propagation has lag)
- Not considering the transition window where both old and new format events coexist in the topic
- Making a breaking schema change (e.g., renaming a column) without versioned migration strategy

### Reference Answer
Adding a column triggers a cascade through the pipeline. At the source: ALTER TABLE adds the column; CDC (Debezium) immediately starts including it in change events. At the encoding layer: if we use Avro with a schema registry, I'd register the new schema version first (with the new field having a default value — ensuring backward compatibility). The registry validates that old consumers can still read new events (they ignore the unknown field) and new consumers can read old events (they get the default value). Stream processing: any Kafka Streams or Flink jobs must be updated to handle the Optional nature of the new field during the coexistence window. If we're using the outbox pattern, we have a choice: the outbox event schema is controlled independently from the table schema. I'd stage the rollout: (1) add table column, (2) update application to populate outbox with new field, (3) register new Avro schema, (4) deploy updated consumers. This staged approach means no consumer ever sees an unexpected schema.

---

## Q7: A financial services company runs a transaction processing system that must guarantee exactly-once semantics for debits and credits. They want to add stream processing for real-time fraud alerts. Explain why "exactly-once" is nuanced, how you'd achieve effective exactly-once using transactions + idempotency + the outbox pattern, and where caching fits in this picture.

### Key Points (self-grade checklist)
- [ ] "Exactly-once" is a spectrum: exactly-once delivery is impossible in distributed systems; effectively-exactly-once processing is achievable via idempotency
- [ ] Pattern: at-least-once delivery + idempotent processing = effectively-exactly-once outcome
- [ ] Implementation: each transaction carries a unique idempotency key; consumers check "have I processed this ID before?" using a deduplication store (could be the DB itself or a cache)
- [ ] Outbox ensures atomicity: debit/credit is recorded in DB + outbox event in one transaction; even if the event is delivered multiple times, consumers deduplicate
- [ ] Stream processing (Kafka Streams): use the transactional producer + consumer offsets in same transaction = exactly-once within Kafka; but for external systems, still need idempotency
- [ ] Caching role: the deduplication check ("have I seen this ID?") can use a cache for fast lookup, with the database as the source of truth for durability

### Red Flags
- Claiming true exactly-once delivery is possible (conflating processing semantics with delivery semantics)
- Not mentioning idempotency as the foundation of effectively-exactly-once
- Using cache for deduplication without a durable backing store (cache eviction = lost deduplication state = duplicate processing)

### Reference Answer
True exactly-once delivery is impossible — a sender can never know if a message was received without acknowledgment, and acknowledgments can be lost. We achieve effectively-exactly-once processing through the triad: at-least-once delivery + idempotent consumers + transactional outbox. The flow: debit/credit writes to the accounts table and simultaneously inserts an event into the outbox table — single ACID transaction guarantees atomicity. The relay publishes outbox events to Kafka with at-least-once semantics (acks=all, retries enabled). Consumers use the transaction_id as an idempotency key: before processing, check a deduplication table (or cache-backed lookup) — if seen, skip. For Kafka Streams fraud detection: use Kafka's exactly-once setting (transactional producer + consumer offset commits in same transaction) for internal processing, but any output to external systems still needs idempotent consumers at the boundary. The cache accelerates deduplication checks (Redis SET with the transaction_id, TTL matching the replay window) with PostgreSQL as the durable fallback for cold deduplication.

---

## Q8: Your team is designing a new service that needs to support both a synchronous query path (user searches for orders) and an asynchronous command path (user places an order that triggers a saga). Design the full architecture using CQRS, explaining how the read model stays consistent, how the saga interacts with the command side, and what happens during a read-model rebuild.

### Key Points (self-grade checklist)
- [ ] CQRS splits: command side handles writes (place order → saga orchestration), query side handles reads (search orders → optimized read model)
- [ ] Read model consistency: command side publishes domain events after successful writes; read model subscribes and updates projections — eventual consistency with a lag
- [ ] Saga interaction: saga orchestrator lives on the command side; each saga step emits events that both advance the saga AND update the read model
- [ ] Read model rebuild: replay all events from the event store/log to reconstruct projections — this is why you must keep a full event log (not just latest state)
- [ ] During rebuild: serve stale data from old projection (acceptable if staleness is communicated) or redirect reads to command side temporarily (slower but consistent)
- [ ] User experience: after placing an order, user expects to immediately see it — implement "read-your-own-writes" by checking both command side (if recent) and read model

### Red Flags
- Not addressing the consistency lag between command and query sides (user places order but can't see it)
- Building CQRS without an event log (can't rebuild projections or add new read models later)
- Coupling the saga to the read model (saga should emit events, not directly update projections)

### Reference Answer
The architecture: Command side receives "PlaceOrder" → validates → persists to event store → saga orchestrator picks up "OrderPlaced" event and coordinates the multi-step fulfillment. Each saga step emits events (InventoryReserved, PaymentCharged, etc.) that flow to both the saga orchestrator (for workflow progression) and the read model updater (for query projections). Query side maintains denormalized, search-optimized projections (orders by customer, orders by status, full-text search index). Consistency: the read model lags behind writes by the event processing delay (typically <1 second). For "read-your-own-writes": after placing an order, the API returns the order ID; subsequent queries from that user check a short-lived cache of "recent writes" before hitting the read model. For rebuilds: we replay the full event log into a NEW projection (blue-green), then swap the read path to the new projection atomically. During rebuild, the old projection continues serving (slightly stale is acceptable for a planned migration). This requires retaining all events — the event log is the source of truth, projections are disposable.

---

## Q9: Your microservices architecture experiences a cascading failure: Service A (API gateway) → Service B (order service) → Service C (inventory service). Service C has a memory leak causing 30-second response times. Without resilience patterns, A and B exhaust their thread pools waiting for C, and the entire platform goes down. Design the full resilience stack: timeouts, circuit breakers, fallbacks, bulkheads, and explain how each layer would have prevented this specific cascade.

### Key Points (self-grade checklist)
- [ ] Timeout at B→C: 2-second timeout means B fails fast instead of waiting 30s — preserves B's thread pool (prevents thread exhaustion)
- [ ] Circuit breaker at B→C: after 5 timeouts in 10 seconds, B stops calling C entirely (circuit opens) — eliminates load on failing C, gives it time to recover
- [ ] Fallback at B: when circuit is open, B returns cached inventory data or a degraded response ("inventory check unavailable, order accepted provisionally")
- [ ] Bulkhead at B: separate thread pool for C-calls vs. other operations — even if C-calls exhaust their pool, B can still serve other requests
- [ ] Timeout at A→B: prevents A from being blocked by B's slow responses (even with B's own timeouts, jitter means some requests are slow)
- [ ] Cascade prevention: each layer is independently protected — no single downstream failure can propagate to exhaust upstream resources

### Red Flags
- Only implementing timeouts without circuit breakers (timeout still means hitting C repeatedly, not reducing load)
- Setting timeout longer than the failure duration (30s timeout for a 30s hang doesn't help)
- No bulkhead — even with timeouts, if ALL threads are waiting for the timeout to expire, the service is effectively down

### Reference Answer
Without protection, the 30s memory-leak hang in C propagates: B's threads block for 30s each, exhausting B's thread pool in seconds under load. A then blocks on B, exhausting its pool — total cascade. Defense in depth: (1) Bulkhead at B: allocate a separate thread pool of 10 threads for C-calls. Even if all 10 block, B's other 90 threads continue serving non-inventory requests. (2) Timeout at B→C: 2-second deadline. At 2s, the call fails fast, freeing the bulkhead thread. (3) Circuit breaker at B→C: after 5 timeouts in 10s, circuit opens. B immediately returns fallback for all inventory calls — zero threads wasted on C. (4) Fallback at B: return last-known inventory from local cache (stale but functional) or accept orders provisionally. (5) Timeout at A→B: 3-second deadline (slightly longer than B's internal timeout, accounting for B's processing time). Result: C can melt down completely and the user sees slightly degraded service (cached inventory) rather than total platform failure. C gets time to recover because the circuit breaker stops all load.

---

## Q10: You're migrating from a monolithic application with a single MySQL database to microservices. The monolith currently uses database transactions spanning 5 tables (orders, inventory, payments, shipments, notifications) in a single ACID commit. Design the replacement using sagas, the outbox pattern, and CQRS. Address: How do you get the same data integrity guarantees? (Spoiler: you don't — explain what you lose and what you do instead.)

### Key Points (self-grade checklist)
- [ ] You LOSE global ACID: no single transaction across 5 services. This is the fundamental trade-off of decomposition.
- [ ] Replace with saga: orchestrator coordinates the 5 steps sequentially, each step is a local ACID transaction within its service
- [ ] Outbox in each service: after local commit, the domain event goes to outbox table (same transaction) → relay publishes to broker
- [ ] Compensating transactions for rollback: if step 4 (shipment) fails, compensate steps 3,2,1 (refund payment, unreserve inventory, cancel order)
- [ ] CQRS for querying: since data is now spread across 5 databases, build a read projection that aggregates the order lifecycle for querying
- [ ] What you lose: atomicity (replaced by eventual consistency), isolation (replaced by saga semantic locks/countermeasures), but you KEEP durability per-service and consistency within each service

### Red Flags
- Claiming sagas give you the same guarantees as ACID transactions (they don't — they give eventual consistency)
- Not mentioning compensating transactions (the "undo" path when a saga step fails)
- Ignoring the query side (after decomposition, how do you get a "full order view" that previously was one SQL join?)

### Reference Answer
The monolith's 5-table ACID transaction cannot be replicated across services — this is the fundamental cost of decomposition. Here's what replaces it: A saga orchestrator coordinates the 5-step workflow. Each service executes a LOCAL transaction (ACID within that service's database) and publishes the outcome via the outbox pattern (event written in the same local transaction, guaranteed delivery via CDC relay). If any step fails, the saga triggers compensating transactions in reverse: cancel shipment, refund payment, unreserve inventory, mark order failed. What we lose: immediate consistency (user might briefly see "order placed" before payment is confirmed), isolation (another process might read intermediate state), and simple rollback (compensation might partially fail — need manual resolution). What we gain: independent scalability, fault isolation, and team autonomy. For the query side: CQRS — a read model subscribes to all 5 services' events and builds a denormalized "order lifecycle" projection that gives the same full-picture view the old SQL JOIN provided, with eventual consistency lag.

---

## Q11: Your team uses Kafka for event streaming between services. A new compliance requirement mandates that personally identifiable information (PII) must be deletable within 30 days of a user request (GDPR right to erasure). But Kafka topics have 90-day retention. Design a solution that satisfies GDPR while maintaining your CDC pipelines, stream processing jobs, and downstream read models.

### Key Points (self-grade checklist)
- [ ] Problem: Kafka's immutable log + 90-day retention conflicts with GDPR's right to erasure — you can't delete individual messages from a Kafka topic
- [ ] Solution 1 - Crypto-shredding: encrypt PII fields with a per-user key stored in a key service; to "delete" a user, delete their encryption key — all their PII becomes unreadable
- [ ] Solution 2 - Indirection: events reference a user_id but PII lives in a mutable "user profile" service; delete from that service, events become de-identified
- [ ] Stream processing: jobs must handle "user deleted" events — tombstone markers that trigger deletion of derived state
- [ ] Read models/projections: must subscribe to deletion events and purge or anonymize user data from their materialized views
- [ ] CDC interaction: if CDC captures PII from the source database, the deletion must also flow through CDC — when source row is deleted/anonymized, the CDC event propagates the deletion downstream

### Red Flags
- Proposing to delete individual Kafka messages (not possible without topic compaction and special tombstone handling)
- Forgetting downstream read models and caches that also contain PII copies
- Not addressing the CDC pipeline — if the source DB anonymizes but CDC already captured the old data

### Reference Answer
Kafka's immutable log makes GDPR erasure non-trivial. My approach: crypto-shredding. All PII fields in events are encrypted with a per-user key (stored in a dedicated key management service). Events flow normally — CDC, stream processing, projections all work with encrypted PII. When a user requests deletion: (1) delete their encryption key, (2) publish a "UserDataDeleted" tombstone event. Immediately, all historical events containing their PII become unreadable (the ciphertext remains but is useless without the key). Stream processing jobs and read models subscribe to the deletion event and purge/anonymize any materialized state. For the CDC pipeline: the source database anonymizes the user record, CDC captures that change and propagates the anonymized version downstream (overwriting any cached PII in derived tables). Key insight: we don't delete from Kafka — we make the data in Kafka meaningless. After the 90-day retention expires, the encrypted events are garbage-collected naturally. Audit trail preserved (we can prove the event happened) without retaining PII.

---

## Q12: You're designing a distributed system where Service A must call Service B, which calls Service C. Service B has a 2-second timeout to C. Service A has a 3-second timeout to B. A user reports that requests sometimes fail at A with "timeout" even though C responded in 1.5 seconds. Diagnose the problem using your knowledge of timeouts, retries, and network behavior, then fix it.

### Key Points (self-grade checklist)
- [ ] Diagnosis: A's 3-second timeout includes B's processing time + B's wait for C. If B takes 1s processing + C takes 1.5s + B takes 0.5s post-processing + network overhead = exceeds A's 3s budget
- [ ] The timeout hierarchy is too tight: A (3s) should be > B's processing time (1s) + B's timeout to C (2s) + buffer — so A needs at least 3.5-4s
- [ ] Also check: if B retries C on timeout, B's actual time is retry_count * timeout + processing — 2 retries = 4s in B, which always exceeds A's 3s
- [ ] Fix: set timeouts with a budget approach — allocate total user-facing budget (e.g., 5s), then cascade: A=5s, B=3s (leaving 2s for A's own work), C must respond within B's budget
- [ ] Add deadline propagation: pass remaining time budget in request headers so each service knows how much time is left
- [ ] Ensure retries respect the remaining budget — don't retry if there's not enough time left for the retry to succeed

### Red Flags
- Setting all services to the same timeout value (ignores additive nature of cascading calls)
- Not considering that retries multiply the effective timeout
- Blaming the network without considering processing time accumulation

### Reference Answer
The bug: A gives B 3 seconds total, but B spends time on processing + waiting for C + post-processing. If B does 0.5s preprocessing, waits up to 2s for C (which takes 1.5s), then does 0.5s post-processing, B's total is 2.5s. Add network latency (200ms each way between A-B and B-C) and you're at 2.9s — leaving almost no margin. Any jitter exceeds A's 3s budget. Worse: if B retries C even once, B's time doubles. Fix: implement a deadline budget. Start with user-facing SLA (e.g., 5s). A sets its timeout to 5s and passes a "deadline" header. B receives the request, notes 4.8s remaining (200ms network), allocates 2s for its own C-call (no retry if less than 2s remaining). C sees 2.5s remaining. Each layer respects the propagated deadline rather than operating with independent timeouts. Retries only fire if remaining_budget > expected_duration. This prevents the cascading timeout trap where independently-reasonable timeouts compose to exceed the caller's budget.

---

## Q13: A team is building a recommendation engine that needs to serve personalized results in <100ms. The underlying ML model queries a feature store with user history (updated via stream processing from click events). Design the full data path: ingestion, stream processing, feature store updates, caching strategy, and consistency model — explaining the trade-offs at each layer.

### Key Points (self-grade checklist)
- [ ] Ingestion: click events → Kafka (partitioned by user_id for ordering guarantees within a user's activity)
- [ ] Stream processing: Kafka Streams/Flink aggregates user features in real-time (click counts, categories viewed, recency scores) → writes to feature store
- [ ] Feature store: low-latency key-value store (Redis/DynamoDB) indexed by user_id — optimized for point lookups at serving time
- [ ] Caching: CDN or local cache for model predictions (not just features) — cache recent predictions with short TTL (30s-60s) to handle burst reads
- [ ] Consistency model: eventual consistency between click event and feature update (stream processing lag, typically seconds); stale features mean slightly less relevant recommendations (acceptable trade-off for latency)
- [ ] <100ms budget: cache hit = <5ms; cache miss = feature store lookup (10ms) + model inference (50-80ms) — no room for synchronous DB queries to a relational store

### Red Flags
- Using a relational database for feature serving (too slow for <100ms with joins)
- Requiring strong consistency between click events and recommendations (would add unacceptable latency)
- Not partitioning click events by user_id (risk of out-of-order processing giving wrong feature values)

### Reference Answer
Data path for <100ms personalized recommendations: (1) Ingestion: user click events publish to Kafka, partitioned by user_id (preserves per-user ordering). (2) Stream processing: Flink job maintains sliding-window aggregates (items viewed last hour, category affinity scores, click-through rates) — writes materialized features to Redis feature store keyed by user_id. (3) Serving: recommendation service receives request → checks local L1 cache (1ms) → on miss, fetches features from Redis (5-10ms) → calls ML model (50-70ms) → caches result (TTL 30s). Total: ~80ms on cache miss, <5ms on hit. Consistency trade-offs: feature freshness lags clicks by 2-5 seconds (stream processing delay) — acceptable because a recommendation being 5 seconds stale is imperceptible to users. Cache introduces additional 30s staleness for repeated requests — acceptable because the user hasn't provided new signals in that window. We explicitly choose eventual consistency over strong because the latency cost of synchronous feature updates would blow our 100ms budget by 10x.

---

## Q14: Your company operates a multi-region active-active system where both us-east-1 and eu-west-1 can accept writes. Two users simultaneously update the same product price: one in the US sets it to $99, one in Europe sets it to $89. Using your knowledge of replication, consistency, consensus, and conflict resolution, design how the system handles this conflict — and explain why you chose that approach over alternatives.

### Key Points (self-grade checklist)
- [ ] Active-active writes to the same entity = write conflict — the system must detect and resolve it
- [ ] Option 1 - Last-write-wins (LWW): use timestamps to pick the "later" write. Simple but can silently lose data (the $99 or $89 disappears without anyone knowing)
- [ ] Option 2 - Application-level resolution: detect conflict, present both values to an admin, let them choose. Safe but adds latency and operational burden
- [ ] Option 3 - CRDTs: use a conflict-free data structure (e.g., multi-value register that keeps both values until resolved). Works for some data types but prices aren't naturally mergeable
- [ ] Option 4 - Single-leader for price writes: route all price updates to one region, replicate to others. Eliminates conflicts but adds write latency for the non-leader region
- [ ] For prices (business-critical, non-mergeable): likely best approach is either single-leader for price mutations OR application-level conflict detection with mandatory resolution queue

### Red Flags
- Using LWW for financial data without acknowledging silent data loss risk
- Claiming multi-leader replication "just works" without a conflict resolution strategy
- Not considering that clocks in different regions may skew (making LWW unreliable)

### Reference Answer
Active-active writes to the same entity create a conflict that must be explicitly handled. For product prices (financial, non-mergeable, single-value), I'd choose: detect-and-resolve with conflict queue. Both writes succeed locally (preserving availability), but when replication delivers the conflicting versions, the system detects the conflict (version vectors show concurrent writes, not sequential) and: (1) temporarily marks the price as "under review," (2) surfaces it in an admin resolution queue, (3) applies whichever value the business chooses. Why not LWW? Silently losing a price change is unacceptable for financial data — someone set $89 intentionally and would never know it was overwritten. Why not CRDTs? Prices aren't mergeable (you can't "merge" $89 and $99 into a meaningful value). Why not single-leader? If 50% of price updates come from EU, routing them to US adds 80-120ms write latency — acceptable, but the business prefers both regions to have autonomous pricing teams. The trade-off: we accept a brief "price in conflict" state (resolved within minutes by humans) rather than risking silent data loss or adding latency.

---

## Q15: You're conducting a post-mortem after a 4-hour outage. The root cause: a service deployed a new version that changed its API response format (renamed a field from "customerId" to "customer_id"). This broke 3 downstream consumers. Using your knowledge of encoding/evolution, contracts, API gateways, and deployment patterns, design the systemic fixes to prevent this class of failure permanently.

### Key Points (self-grade checklist)
- [ ] Root cause: breaking schema change deployed without consumer awareness — violation of backward compatibility
- [ ] Fix 1 - Schema registry + compatibility checks: all API schemas registered; CI pipeline rejects breaking changes (field renames, removals) unless a new version is created
- [ ] Fix 2 - Consumer-driven contract testing: each consumer defines the fields it depends on; producer's CI runs consumer contracts before deploying — would have caught the rename
- [ ] Fix 3 - API versioning at the gateway: breaking changes require a new API version (v1/v2); gateway routes based on version; old version maintained until consumers migrate
- [ ] Fix 4 - Encoding format with evolution support: use Avro/Protobuf (field identified by number, not name — renames don't break wire format) instead of raw JSON
- [ ] Fix 5 - Canary/blue-green deployment: deploy to 5% of traffic first; if error rate spikes (broken consumers failing), auto-rollback before full deployment

### Red Flags
- Only fixing the immediate bug (renaming back) without systemic prevention
- Proposing "just communicate better" without automated enforcement
- Not distinguishing between additive changes (safe) and breaking changes (require versioning)

### Reference Answer
This is a systemic failure requiring multiple preventive layers. Layer 1 (Schema enforcement): adopt a schema registry where API contracts are defined in Avro/Protobuf. CI rejects any schema change that fails backward compatibility check (field renames are breaking — the schema must add the new field and deprecate the old one). Layer 2 (Contract testing): implement consumer-driven contract tests (Pact) — each of the 3 consumers declares its expectations; the producer's pipeline runs these tests before merge. The rename would have failed 3 contract tests immediately. Layer 3 (API versioning): breaking changes require a new version (v2) deployed alongside v1 at the API gateway. Consumers migrate on their schedule; v1 is maintained for an agreed deprecation period. Layer 4 (Safe deployment): canary deployment — new version serves 5% of traffic; automated rollback if error rate exceeds threshold (broken consumers would spike errors immediately). Layer 5 (Encoding): if using JSON, switch to field-number-based encoding (Protobuf) for service-to-service communication — field renames become wire-compatible by default. These layers compound: even if one fails, others catch the issue before production impact.

---
