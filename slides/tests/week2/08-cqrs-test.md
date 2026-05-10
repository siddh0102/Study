# Test — CQRS (Command Query Responsibility Segregation)

> Source: microservices.io/patterns/data/cqrs.html
> Questions: 9 scenario-based

---

## Q1: Your customer dashboard needs to display data from four different microservices (Customer, Orders, Shipping, Support). Currently, the frontend makes four API calls, each taking 50-100ms, resulting in a 200-400ms page load. A colleague suggests CQRS with a dedicated read model. Walk through the design and trade-offs.

### Key Points (self-grade checklist)
- [ ] Build a denormalized read model that pre-joins data from all four services into the exact shape the dashboard needs
- [ ] Projectors consume events from each service and maintain the materialized view — one query serves the full dashboard
- [ ] Trade-off: you gain fast reads (single query) but lose strong consistency (read model lags behind writes)
- [ ] Alternative to evaluate first: API composition at the gateway (simpler but slower at runtime)
- [ ] The read store can be optimized for the access pattern: DynamoDB for key-value, Elasticsearch for search, Redis for hot data

### Red Flags
- Building CQRS without first evaluating if API composition at the gateway would suffice
- Not acknowledging the eventual consistency trade-off for the dashboard

### Reference Answer
I'd build a dedicated dashboard read model: a denormalized view that pre-joins customer details, recent orders, shipping status, and support tickets into a single document per customer. Projectors consume domain events from each service (CustomerUpdated, OrderPlaced, ShipmentTracked, TicketOpened) and maintain this view in a store optimized for the dashboard query (DynamoDB or Redis for sub-5ms reads). The dashboard now makes one call instead of four, with sub-10ms latency. Trade-offs: (1) eventual consistency — the read model lags writes by milliseconds to seconds; the UI must handle this (optimistic updates, "refreshing..." indicators); (2) operational complexity — four projectors to maintain, monitor, and recover from failures; (3) rebuild capability needed if the read model schema changes. Before committing to this, I'd evaluate if API composition at the gateway (parallel fan-out, ~100ms total) meets the requirement — simpler architecture if 100ms is acceptable.

---

## Q2: After implementing CQRS, users complain that they update their profile and don't see the change for 2-3 seconds. The product team demands instant feedback. How do you solve this without abandoning CQRS?

### Key Points (self-grade checklist)
- [ ] This is the classic CQRS eventual consistency UX problem — the read model lags the write
- [ ] Solution 1: Optimistic UI — immediately show the change client-side without waiting for the read model to catch up
- [ ] Solution 2: "Read your own writes" routing — for a short window after a write, read from the command side directly
- [ ] Solution 3: Push the updated state to the client via WebSocket/SSE once the projector processes the event
- [ ] Solution 4: Return the updated state in the write response itself (the command returns what was written)

### Red Flags
- Suggesting to remove eventual consistency (defeats the purpose of CQRS)
- Not offering concrete UX patterns to mask the lag

### Reference Answer
This is solvable without abandoning CQRS — it's a UX engineering problem, not an architecture problem. My preferred approach combines two techniques: (1) Optimistic UI: the client immediately displays the updated profile locally after the write succeeds (200 OK from command side). The user sees instant feedback. (2) Background reconciliation: the client subscribes via WebSocket for the "ProfileUpdated" event confirmation from the read model. When it arrives (1-3 seconds later), the client silently reconciles — usually the optimistic state matches the confirmed state. If they differ (rare edge case), update the display. Additionally, I'd return the updated entity in the command response itself (`POST /profile` returns the new profile state), so the client has authoritative data immediately without waiting for the read model. The read model remains eventually consistent for OTHER users viewing this profile — which is perfectly acceptable.

---

## Q3: Your event-sourced system has accumulated 3 years of events. A new business requirement demands a completely different read model (a new dashboard with novel aggregations). How do you build it without modifying the write side?

### Key Points (self-grade checklist)
- [ ] Write a new projector that reads from the event log (system of record) and builds the new read model
- [ ] Replay all 3 years of historical events through the new projector to bootstrap the complete view
- [ ] The write side is completely unaware of and unaffected by this new read model
- [ ] Once caught up with historical replay, the projector switches to processing new events in real-time
- [ ] This is the key benefit of event sourcing + CQRS: new views are "just a new projector + replay"

### Red Flags
- Suggesting modifications to the write side or event schema to support the new read model
- Not mentioning historical replay as the mechanism for bootstrapping

### Reference Answer
This is where CQRS + event sourcing truly shines. I'd build a new projector — a consumer that reads events from the event log and materializes the new dashboard's data model. To bootstrap: replay all 3 years of historical events through this new projector. Since events are immutable and the log is the system of record, this replay produces a complete, accurate view as if the projector had been running from day one. Once the replay completes (hours for billions of events), the projector switches to real-time mode, processing new events as they arrive. The write side is completely untouched — it doesn't know this read model exists. The new dashboard points at the new read store and is immediately useful. This is the architectural payoff of event sourcing: new reporting requirements never require write-side changes or historical data migrations — just a new projector and a replay.

---

## Q4: A team member suggests implementing CQRS for a simple CRUD microservice that has a few hundred users and straightforward read/write patterns (no complex queries, no cross-service data needs). How do you evaluate whether this is warranted?

### Key Points (self-grade checklist)
- [ ] CQRS adds complexity: separate read store, projectors, event bus, eventual consistency handling
- [ ] For simple CRUD with no divergent read/write patterns, CQRS adds overhead without proportional benefit
- [ ] Criteria for CQRS: different perf needs for reads vs writes, complex cross-service queries, >100:1 read/write ratio, or event-sourced domain
- [ ] Lighter alternatives: read replicas, materialized views in the same DB, or API composition
- [ ] Small team + simple service = operational cost of CQRS outweighs benefits

### Red Flags
- Applying CQRS as a default pattern regardless of complexity
- Not having a clear decision framework for when CQRS is justified

### Reference Answer
I'd advise against CQRS here. The pattern is warranted when reads and writes have fundamentally different requirements — different data shapes, different performance characteristics, different scaling needs, or when cross-service data aggregation is needed. A simple CRUD service with a few hundred users has none of these: reads return what was written, load is trivial, and there's no cross-service query problem. Adding CQRS would mean maintaining two data stores, a projector, an event bus, and handling eventual consistency — all for a service that could be a straightforward REST API with PostgreSQL. The operational cost (more infrastructure, more monitoring, more failure modes) far exceeds any benefit. Start with the simplest thing that works; add CQRS if and when read patterns diverge from write patterns or cross-service queries become painful.

---

## Q5: Your CQRS projector crashes and falls 2 hours behind the event stream. Users are seeing stale data. How do you recover, and how do you prevent this from being catastrophic?

### Key Points (self-grade checklist)
- [ ] The projector needs to catch up by processing the 2-hour backlog of events as fast as possible
- [ ] The read model serves stale data during catch-up — communicate this to users if possible (degradation notice)
- [ ] Prevention: run multiple projector instances for HA, with leader election or partition assignment
- [ ] If the read store itself is corrupted (not just behind): rebuild from scratch by replaying the event log from the beginning
- [ ] Monitor projector lag as a key SLI with alerting — catch lag before it becomes user-visible

### Red Flags
- Not having a recovery strategy for projector failures
- Not distinguishing between "projector behind" (catch up) and "read model corrupted" (rebuild)

### Reference Answer
Immediate recovery: restart the projector. Since Kafka maintains the consumer offset, it resumes from where it crashed and processes the 2-hour backlog. For a well-designed projector processing 10K events/sec, a 2-hour backlog (say 1M events) catches up in under 2 minutes. During catch-up, the read model serves increasingly stale data — if possible, surface a "data may be delayed" indicator in the UI. Prevention strategy: (1) Run the projector with multiple instances using consumer group rebalancing — if one crashes, another takes over its partitions immediately. (2) Monitor projector lag (difference between latest event timestamp and last-processed timestamp) with alerts at 30 seconds. (3) If the read model is corrupted (not just behind), drop it entirely and rebuild by replaying the complete event log from offset 0 — this is the nuclear option but guarantees correctness since events are the source of truth.

---

## Q6: You're modernizing a mainframe application. The plan is to keep writes going to the mainframe (system of record) but serve reads from a modern cloud-hosted read model. Design this transitional architecture and identify the risks.

### Key Points (self-grade checklist)
- [ ] CDC from mainframe DB → Kafka → projector → modern read store (DynamoDB/Elasticsearch)
- [ ] New UI reads from the cloud store (fast, denormalized); writes still route to the mainframe
- [ ] Risk 1: mainframe batch jobs modify data without going through the CDC pipeline (if CDC only captures online transactions)
- [ ] Risk 2: read model staleness during high-volume mainframe batch windows
- [ ] Risk 3: schema drift — mainframe schema changes propagate through CDC and may break the projector

### Red Flags
- Not identifying CDC as the bridge between mainframe writes and cloud reads
- Not considering batch jobs as a source of data changes that must be captured

### Reference Answer
The architecture: mainframe DB → CDC (reading the DB2 journal or VSAM change log) → Kafka topic → projector → modern read store (e.g., DynamoDB for key-value, Elasticsearch for search). The new web/mobile UI reads from the cloud store with sub-10ms latency while writes continue flowing to the mainframe via existing channels. This gives immediate value (fast modern reads) without the risk of rewriting the write path. Risks: (1) Batch jobs — mainframe nightly batches may update millions of records; if the CDC pipeline or projector can't keep up, the read model falls hours behind during batch windows. Size for peak, not steady-state. (2) Schema drift — a mainframe developer adds a column to a DB2 table; the CDC schema changes, breaking the projector. Implement schema registry with compatibility checks. (3) Staleness in regulated contexts — if the read model serves financial data, ensure staleness is within regulatory tolerance (real-time account balance may have legal requirements).

---

## Q7: Your CQRS system uses Elasticsearch for the read model (full-text search over products). During a product import of 100,000 items, the projector takes 20 minutes to process all events. During that window, search returns incomplete results. How do you handle this?

### Key Points (self-grade checklist)
- [ ] This is a bulk-import lag problem — the event stream floods the projector, causing temporary staleness
- [ ] Option 1: Batch-optimize the projector (bulk Elasticsearch API calls instead of per-event inserts)
- [ ] Option 2: Load the data directly into a new Elasticsearch index, then atomically swap the index alias once complete
- [ ] Option 3: Process the import as a separate "bulk replay" path with optimized throughput (bypass normal event-by-event processing)
- [ ] UI consideration: show "catalog update in progress" during bulk imports

### Red Flags
- Accepting 20 minutes of incomplete search results without attempting to optimize
- Not knowing about Elasticsearch index aliasing for atomic cutover

### Reference Answer
20 minutes of incomplete search results is unacceptable for a production e-commerce system. I'd address this with index aliasing: (1) Create a new Elasticsearch index (products_v2) alongside the live one (products_v1). (2) Load all 100,000 products into products_v2 using Elasticsearch's bulk API (much faster than individual inserts through the projector). (3) Once the new index is complete, atomically swap the search alias from v1 to v2 — zero-downtime cutover, no incomplete results period. (4) The normal projector then catches up on any events that occurred during the import window, applying them to the new index. For ongoing operations, optimize the projector to use Elasticsearch bulk API (batch events into groups of 500-1000) rather than individual document inserts — this alone could reduce the 20 minutes to under 1 minute.

---

## Q8: A developer says "CQRS means we need to use a different database for reads." Correct their understanding and explain the spectrum of CQRS implementations from simple to complex.

### Key Points (self-grade checklist)
- [ ] CQRS is about separating read and write MODELS (code paths), not necessarily separate databases
- [ ] Simplest: same database, different query methods (write model uses ORM, read model uses optimized SQL views)
- [ ] Middle: same database, materialized views for reads (MATERIALIZED VIEW in PostgreSQL)
- [ ] Full: separate databases — write DB optimized for transactions, read DB optimized for queries
- [ ] The level of separation should match the actual problem — don't jump to full CQRS when a materialized view suffices

### Red Flags
- Equating CQRS with "two databases" as the only valid implementation
- Not recognizing the spectrum from code-level separation to full infrastructure separation

### Reference Answer
CQRS is about separating the read MODEL from the write MODEL — it's a code-level concept first, not an infrastructure mandate. The spectrum: (1) Lightest: same database, same table, but different code paths — writes go through a domain model with validation; reads use optimized SQL queries or views that bypass the domain model. (2) Medium: same database but with PostgreSQL MATERIALIZED VIEWs that denormalize data for read-heavy queries — updated periodically or on demand. (3) Full: separate read database (Elasticsearch, Redis, DynamoDB) maintained by projectors consuming domain events — different technology optimized for the read pattern. Start at the lightest level that solves your problem. If your read queries are just slightly different from your write model, a SQL view is CQRS. If you need full-text search across millions of documents with sub-10ms latency, then yes, you need a separate read store. The pattern is about the principle, not the infrastructure.

---

## Q9: Your team has implemented CQRS with event sourcing. After 18 months, the team realizes that 60% of operational incidents are related to projector failures, event schema mismatches, and stale read models. Should you simplify away from CQRS?

### Key Points (self-grade checklist)
- [ ] High operational incident rate suggests the team may lack the maturity/tooling for full CQRS + event sourcing
- [ ] Evaluate whether the original drivers for CQRS still exist (cross-service queries, divergent read/write patterns, audit requirements)
- [ ] If the drivers still exist: invest in operational tooling (projector monitoring, automated replay, schema registry) rather than abandoning the pattern
- [ ] If the drivers weakened: simplify — collapse back to a simpler architecture where justified
- [ ] 60% of incidents from CQRS infrastructure means the architecture is too complex for the team's operational capability

### Red Flags
- Stubbornly defending CQRS when the operational evidence shows it's causing more problems than it solves
- Abandoning CQRS entirely without evaluating if targeted improvements (better tooling, simpler projectors) would suffice

### Reference Answer
60% of incidents from CQRS infrastructure is a serious signal — the architecture is more complex than the team can operate reliably. I'd evaluate in two steps: (1) Are the original drivers still valid? If cross-service queries, divergent read/write patterns, or regulatory audit trails still demand CQRS, invest in operational maturity: automated projector health checks, schema registry with compatibility enforcement, automated rebuild-from-events tooling, and integration testing for projectors. (2) If the drivers have weakened (the system has simplified, cross-service queries are rare, a simpler architecture could work): simplify selectively. Perhaps keep CQRS for the one view that genuinely needs it and collapse the others back to direct DB queries. The honest answer: CQRS + event sourcing requires operational maturity that takes years to build. If the incidents are causing real business impact and the team can't invest in the tooling, simplification is the pragmatic choice — better a simpler system that's reliable than a sophisticated one that's constantly broken.

---
