# Test — Space-Based Architecture

> Source: *Fundamentals of Software Architecture*, Ch. 15
> Questions: 10 scenario-based

---

## Q1: Your e-commerce platform handles 5,000 requests/second normally but spikes to 500,000 during flash sales. The database connection pool saturates within seconds of a sale starting, causing cascading failures. How would you redesign this system, and what trade-offs would you accept?

### Key Points (self-grade checklist)
- [ ] Identifies the database as the bottleneck in the traditional request path
- [ ] Proposes removing the DB from the hot path by introducing in-memory data grids in processing units
- [ ] Explains the async write-behind mechanism (data writer batching updates to DB)
- [ ] Acknowledges the trade-off of eventual consistency — data could be briefly stale
- [ ] Mentions that the DB becomes a durable backup, not the primary read/write target

### Red Flags
- Suggesting "just add read replicas" without addressing the fundamental bottleneck pattern
- Not acknowledging the consistency trade-off (pretending you get strong consistency for free)

### Reference Answer
I'd adopt a space-based architecture where processing units hold operational data in replicated in-memory grids, removing the database from the request path entirely. Reads and writes hit RAM (microseconds) instead of the DB (milliseconds). The database is updated asynchronously via a data writer that batches changes. The key trade-off is accepting eventual consistency — during a flash sale, two PUs might briefly disagree about inventory counts, so the domain must tolerate this (e.g., with reservation + confirmation patterns). This gives us linear elasticity: we add PUs to absorb load, and each can serve any request.

---

## Q2: You've implemented a space-based architecture with replicated caching across 20 processing units. Writes are becoming increasingly expensive and latency is climbing. What's happening and how do you address it?

### Key Points (self-grade checklist)
- [ ] Diagnoses that replicated cache broadcasts every write to all 20 PUs
- [ ] Explains the difference between replicated cache (full copy everywhere) and distributed cache (sharded)
- [ ] Proposes switching to distributed cache for write-heavy data while keeping replicated cache for read-heavy, rarely-changing data
- [ ] Discusses the trade-off: distributed cache requires network hops for reads on non-local partitions
- [ ] Considers a hybrid approach — replicate reference/lookup data, distribute transactional data

### Red Flags
- Not understanding why write cost scales with the number of PUs in replicated mode
- Suggesting "just add more PUs" which would actually make the write problem worse

### Reference Answer
With replicated caching, every write must be broadcast to all 20 PUs — write cost grows linearly with PU count. I'd transition the write-heavy datasets (e.g., active orders, session state) to a distributed cache where data is sharded across PUs, so writes only update one partition. Read-heavy, slow-changing data (product catalog, config) stays replicated for zero-latency reads. The trade-off is that distributed-cache reads for non-local data now require a network hop to the owning PU, but for write-heavy workloads this is a net win.

---

## Q3: Your team wants to adopt space-based architecture for a financial trading platform that requires strong consistency for account balances. How do you advise them?

### Key Points (self-grade checklist)
- [ ] Clearly states that space-based architecture is fundamentally eventually consistent
- [ ] Explains why: async replication between PUs means brief disagreements are possible
- [ ] Recommends against full space-based for the account balance use case
- [ ] Proposes alternatives: space-based for the read/display path with a strongly-consistent write path, or a different architecture entirely for balance-critical operations
- [ ] Mentions the partial adoption pattern: in-memory cache with write-behind for non-critical data, direct DB writes for balance-critical operations

### Red Flags
- Saying "just use space-based, it'll be fine" without addressing the consistency requirement
- Not knowing that space-based is eventually consistent by design
- Conflating performance with correctness

### Reference Answer
Space-based architecture fundamentally trades strong consistency for extreme throughput — data replicates asynchronously between PUs, so two nodes can briefly disagree. For a financial platform where account balances must never be incorrect, I'd advise against full space-based for the balance ledger. Instead, consider a hybrid: use space-based for market data display and order book views (read-heavy, stale-tolerant), but keep balance mutations on a strongly-consistent path with direct database writes. This gives you the performance benefits where consistency can be relaxed while protecting financial integrity where it cannot.

---

## Q4: Your space-based system has been running for a year. One day, all processing units crash simultaneously due to an infrastructure failure. When they restart, users see stale data from hours ago. What went wrong and how do you prevent this?

### Key Points (self-grade checklist)
- [ ] Identifies that the data writer's async batching created a gap between in-memory state and persisted state
- [ ] Explains the data writer flush interval and how large intervals mean more potential data loss
- [ ] Proposes reducing the write-behind interval (trading throughput for durability)
- [ ] Mentions the data reader's role in repopulating PUs from the DB on cold start
- [ ] Discusses operational safeguards: monitoring replication lag, alerting on write-behind queue depth

### Red Flags
- Not understanding that the DB is the recovery mechanism in space-based architecture
- Suggesting synchronous DB writes (which defeats the purpose of space-based)

### Reference Answer
The data writer batches changes asynchronously, so there's always a window between the in-memory state and what's persisted. If all PUs crash simultaneously, the data reader repopulates from the DB — but if the last batch hadn't flushed, that data is lost. To mitigate: reduce the write-behind interval (e.g., from 30 seconds to 5 seconds), monitor write-behind queue depth as a key SLI, and implement a write-ahead log that persists to durable storage faster than the full DB write. The trade-off is slightly reduced throughput for significantly better durability guarantees.

---

## Q5: You're explaining to a skeptical CTO why the space-based architecture you're proposing will cost significantly more than the current traditional three-tier system. How do you justify the expense?

### Key Points (self-grade checklist)
- [ ] Acknowledges that space-based scores 1-star on cost (expensive middleware, more RAM, licensing)
- [ ] Frames the cost against the business cost of downtime during traffic spikes
- [ ] Quantifies the trade-off: cost of the platform vs. revenue lost during failed flash sales
- [ ] Mentions that a partial space-based approach (cache tier in front of existing DB) can capture 80% of the benefit at lower cost
- [ ] Discusses operational cost: team needs in-memory grid expertise, which is specialized and expensive

### Red Flags
- Not acknowledging the cost is genuinely high
- Failing to connect architecture cost to business value
- Not mentioning the partial/incremental adoption option

### Reference Answer
Space-based is genuinely expensive — in-memory grids require significant RAM, middleware licensing is substantial, and you need specialized engineers who understand replication semantics and eviction policies. I justify it by quantifying the alternative cost: if each flash sale failure costs us $2M in lost revenue and brand damage, and we have 12 per year, that's $24M at risk. The platform costs $3M/year. I'd also propose starting with a partial approach — adding a Redis cache layer with write-behind in front of our existing Postgres — which gives us most of the spike-absorption benefits at a fraction of the full space-based cost.

---

## Q6: You're debugging a production issue where some users see item X as "in stock" while others see it as "sold out." Both are using the system at the same time. How do you explain this to the product team and what's your remediation strategy?

### Key Points (self-grade checklist)
- [ ] Explains that this is expected behavior in a replicated-cache space-based system due to replication lag
- [ ] Describes how the write (stock decrement) propagated to some PUs but not all yet
- [ ] Discusses whether this is acceptable given the domain (concert tickets vs. general retail)
- [ ] Proposes solutions: shorter replication windows, reservation patterns, optimistic locking at the application level
- [ ] Frames this as a UI/UX problem too — showing "in stock" should mean "likely available" not "guaranteed"

### Red Flags
- Treating this as a bug rather than an inherent characteristic of the architecture
- Not having a strategy for when consistency windows matter (e.g., last few items)

### Reference Answer
This is replication lag, not a bug — it's inherent to space-based architecture. When inventory decrements, the change propagates to all PUs but not instantaneously. I'd explain to the product team that "in stock" means "available as of the last replication cycle" (typically sub-second). For remediation: implement a reservation pattern where clicking "buy" places a soft hold via a distributed lock, and the UI shows "checking availability" rather than guaranteeing stock. For the last N items, we can route through a single authoritative PU to ensure accuracy at the cost of some latency.

---

## Q7: Your team is considering space-based architecture for a new order management system that processes complex multi-step workflows (order validation, fraud check, payment, fulfillment). Is this the right fit?

### Key Points (self-grade checklist)
- [ ] Identifies that complex multi-step transactions are a known weakness of space-based
- [ ] Explains why: sagas and compensating transactions are difficult in an eventually-consistent in-memory grid
- [ ] Suggests the system's primary need (workflow orchestration) maps better to event-driven or service-based
- [ ] Notes that space-based could still serve a role for specific hot-path reads (e.g., order status lookups under load)
- [ ] Recommends matching architecture to the dominant characteristic (workflow complexity vs. extreme load)

### Red Flags
- Recommending space-based purely because "it scales" without considering the workflow complexity anti-pattern
- Not distinguishing between the read path (potentially space-based) and the write/workflow path (needs orchestration)

### Reference Answer
Space-based architecture is optimized for extreme load with simple read/write operations — not complex multi-step workflows. Order management with validation, fraud, payment, and fulfillment is inherently sequential and transactional, which maps poorly to an eventually-consistent in-memory grid. I'd recommend event-driven or service-based architecture for the workflow, potentially with a space-based tier just for the high-traffic read path (order status queries during peak). The dominant characteristic here is workflow reliability, not raw throughput — so the architecture should optimize for that.

---

## Q8: You're modernizing a legacy system and want to incrementally adopt space-based patterns without a full rearchitecture. What's your approach?

### Key Points (self-grade checklist)
- [ ] Proposes adding a cache tier (e.g., Redis with write-behind) in front of the existing database
- [ ] Explains this gives most performance benefits without committing to full space-based topology
- [ ] Describes the write-behind pattern: writes go to cache, async flush to DB
- [ ] Identifies which data to cache (hot read paths, session data) vs. what stays direct-to-DB (transactional writes)
- [ ] Positions this as an intermediate state during migration, not a permanent architecture

### Red Flags
- Proposing a big-bang rewrite to full space-based
- Not having a strategy for which data to cache vs. which to leave on the direct path
- Ignoring the operational learning curve (cache invalidation, eviction policies)

### Reference Answer
I'd start by adding a Redis cluster with write-behind in front of the existing PostgreSQL database, targeting the hottest read paths first — product catalog lookups, session data, and frequently-accessed reference data. Writes continue to hit the DB directly for transactional integrity, but reads are served from cache with sub-millisecond latency. Over time, we can move selected write paths to write-behind as the team builds operational confidence with cache coherence, eviction policies, and monitoring. This gives us 80% of the spike-absorption benefit while the team develops in-memory grid expertise incrementally.

---

## Q9: A processing unit in your space-based system is experiencing a network partition — it can serve requests but can't replicate to other PUs. What happens to the system and how should it behave?

### Key Points (self-grade checklist)
- [ ] Identifies this as a split-brain scenario
- [ ] Explains that the partitioned PU continues serving requests with its local data (availability preserved)
- [ ] Notes that writes on the partitioned PU won't propagate, creating divergent state
- [ ] Discusses resolution strategies: quorum-based writes, fencing tokens, conflict resolution on rejoin
- [ ] Connects to the CAP theorem: space-based typically chooses AP (availability + partition tolerance)

### Red Flags
- Not recognizing the split-brain risk
- Assuming the system just "works fine" without acknowledging divergent state
- Not having a conflict resolution strategy for when the partition heals

### Reference Answer
A network-partitioned PU creates a split-brain scenario. Since space-based architecture typically favors availability (AP in CAP terms), the partitioned PU keeps serving requests with its local data — users stay happy in the short term. However, writes on that PU diverge from the rest of the cluster. When the partition heals, we need conflict resolution: last-writer-wins for simple data, application-level merge logic for business-critical data, or rejection of the partitioned PU's writes if a quorum already processed conflicting updates. The system should monitor replication lag and potentially mark the partitioned PU as degraded to alert operators before divergence becomes significant.

---

## Q10: Your space-based system needs to be tested before a major release. The production environment has 15 processing units with replicated data grids. How do you approach testing?

### Key Points (self-grade checklist)
- [ ] Acknowledges that testability is a known weakness (2-star rating) of space-based architecture
- [ ] Explains the difficulty: simulating multi-node replication semantics in a test environment is hard
- [ ] Proposes a multi-layer strategy: unit tests for business logic (no grid), integration tests with a small cluster (2-3 PUs), load tests with production-like topology
- [ ] Mentions testing replication lag behavior, split-brain recovery, and data writer flush under load
- [ ] Discusses the role of chaos engineering (kill PUs, partition networks) in validating resilience

### Red Flags
- Saying "just test in production" without a pre-production strategy
- Testing only single-PU behavior and missing replication edge cases
- Ignoring the need to test failure modes (PU crash, replication lag, data writer backup)

### Reference Answer
Space-based architecture is notoriously hard to test because multi-node replication behavior doesn't reproduce in a single-instance test environment. I'd use a layered strategy: unit tests for pure business logic extracted from the PU (no grid dependency), integration tests with a minimal 2-3 node cluster to verify replication semantics, and load tests with a production-mirror topology to validate behavior under realistic concurrency. Critically, I'd add chaos engineering: kill PUs mid-operation, inject network partitions, and back-pressure the data writer to verify the system degrades gracefully. We also need to test cold-start scenarios — verifying the data reader correctly populates a new PU from the database.

---
