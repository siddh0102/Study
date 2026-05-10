# Test — Stream Processing

> Source: *Designing Data-Intensive Applications* (Kleppmann), Ch. 11
> Questions: 10 scenario-based

---

## Q1: Your team currently runs nightly batch jobs to update a fraud detection model and flag suspicious transactions from the previous day. The business wants to detect fraud in real-time. How would you redesign the architecture, and what are the key differences in your approach?

### Key Points (self-grade checklist)
- [ ] Shift from batch (bounded, run-once) to stream processing (unbounded, continuous)
- [ ] Ingest transactions onto a Kafka topic in real-time; stream processor evaluates each transaction as it arrives
- [ ] Must handle event time vs processing time — transactions may arrive out of order or with delay
- [ ] Windowing (tumbling or sliding) replaces the "yesterday's data" batch approach for aggregate features
- [ ] Exactly-once processing semantics are critical — cannot flag the same transaction twice or miss one

### Red Flags
- Simply running the batch job more frequently (e.g., every minute) without redesigning for continuous processing
- Not addressing late-arriving events and out-of-order processing

### Reference Answer
I'd redesign from batch to continuous stream processing. Transactions flow to a Kafka topic in real-time; a stream processor (Flink or Kafka Streams) evaluates each transaction against the fraud model as it arrives — providing sub-second detection instead of next-day. Key design changes: (1) replace "yesterday's batch" with sliding time windows for aggregate features (e.g., "transactions in last 1 hour" instead of "yesterday's transactions"); (2) handle event time carefully — a transaction might be timestamped 3:00 PM but arrive at the processor at 3:05 PM due to network delays; use watermarks to determine when a window is complete; (3) ensure exactly-once processing via transactional offset commits + idempotent model updates, so we never double-flag or miss a transaction; (4) the model itself can be updated via a stream-table join — model parameters as a compacted topic that the processor enriches against.

---

## Q2: You're using Kafka for event streaming between microservices. A consumer team reports they're seeing events out of order — specifically, an "OrderShipped" event arrives before the corresponding "OrderPlaced" event. How is this possible and how do you fix it?

### Key Points (self-grade checklist)
- [ ] Kafka guarantees ordering WITHIN a partition, not across partitions
- [ ] If OrderPlaced and OrderShipped are published to different partitions (e.g., different partition keys), their order is not guaranteed
- [ ] Fix: use the same partition key (e.g., order_id) for all events related to the same order
- [ ] If they come from different services/topics, the consumer must handle out-of-order arrival with buffering or reordering logic
- [ ] Alternative: if events are on different topics, the consumer needs a stream-stream join with a window to correlate them

### Red Flags
- Claiming Kafka guarantees global ordering (it doesn't — only per-partition)
- Not identifying the partition key as the root cause of the ordering issue

### Reference Answer
Kafka guarantees strict ordering within a single partition, not across partitions. If OrderPlaced and OrderShipped use different partition keys — or worse, are on different topics — their delivery order is undefined. The fix depends on the architecture: (1) If both events are on the same topic, ensure they use the same partition key (order_id). This guarantees they land on the same partition and are consumed in production order. (2) If they come from different services/topics (Order Service publishes OrderPlaced, Shipping Service publishes OrderShipped), the consumer must perform a stream-stream join — buffer OrderShipped events until their corresponding OrderPlaced arrives (with a time window). (3) If the consumer can't handle out-of-order, design the upstream to emit a composite event or use an orchestrator that guarantees causal sequencing before publishing downstream events.

---

## Q3: Your CDC pipeline (Debezium) is streaming changes from a legacy PostgreSQL database to Kafka. A developer wants to add a new microservice that needs the full current state of the customers table — not just future changes. How do you bootstrap this new consumer?

### Key Points (self-grade checklist)
- [ ] Kafka log compaction retains the latest value per key — the consumer can read from offset 0 to get full current state
- [ ] Alternative: perform an initial snapshot of the table, load it into the new service, then switch to consuming the CDC stream from a known offset
- [ ] Debezium supports "snapshot mode" — it reads the full table state first, then switches to streaming changes
- [ ] The consumer reads the compacted topic from the beginning to rebuild state, then continues processing new events
- [ ] This is the "stream as a table" concept — the log IS the table if you replay it from the start

### Red Flags
- Suggesting the new service must query the source database directly (defeats the purpose of CDC decoupling)
- Not knowing about log compaction or snapshot capabilities

### Reference Answer
This is exactly what log compaction was designed for. With Kafka's log compaction enabled on the CDC topic, the topic retains the latest value for every key (customer_id). The new consumer simply reads from offset 0 — it replays the compacted log and rebuilds the full current state of the customers table locally. Once it reaches the end of the log, it's caught up and continues processing new changes in real-time. Alternatively, Debezium's "snapshot mode" handles this explicitly: when a new connector starts, it reads the full table state as an initial batch of events, publishes them to the topic, then switches to streaming incremental changes. Either way, the new service bootstraps entirely from Kafka — it never needs to query the source PostgreSQL database directly, maintaining the decoupling that CDC provides.

---

## Q4: Your stream processing application calculates hourly revenue totals. You discover that events from mobile clients frequently arrive 5-15 minutes late (out of their actual event-time window). How do you handle this without losing data or producing incorrect aggregations?

### Key Points (self-grade checklist)
- [ ] Use event time (not processing time) for windowing — aggregate by when the event HAPPENED, not when it arrived
- [ ] Implement watermarks: a declaration that "we believe all events with timestamp <= W have arrived"
- [ ] Allow late events up to a tolerance window (e.g., 20 minutes) — reopen and update closed windows when late events arrive
- [ ] After the tolerance window, emit late events to a dead-letter/side-output for manual reconciliation
- [ ] Trade-off: longer tolerance = more accurate aggregations but higher latency before results are "final"

### Red Flags
- Using processing time for windowing (which places late events in the wrong hour)
- Dropping late events without any mechanism to account for them

### Reference Answer
The key is using event time (the timestamp when the transaction occurred on the mobile device) rather than processing time for windowing. I'd configure: (1) Watermarks — the processor tracks the expected maximum lateness and declares "all events older than T-15min have likely arrived." This triggers window computation while still accepting late arrivals. (2) Allowed lateness of 20 minutes — when a late event arrives for an already-computed window, the system reopens that window and emits an updated result. (3) Beyond 20 minutes, late events go to a side output for manual reconciliation or next-batch correction. (4) Downstream consumers (dashboards, reports) must handle amended results — display "preliminary" vs "final" revenue totals. The trade-off: tolerating more lateness means more accurate totals but longer time before results are considered final.

---

## Q5: Your team is debating between Kafka (log-based) and RabbitMQ (traditional messaging) for a new order processing pipeline. The pipeline has multiple consumers that each need to process every order event independently. What would you recommend and why?

### Key Points (self-grade checklist)
- [ ] Kafka: each consumer group independently tracks its offset — multiple consumers can process the full event stream independently
- [ ] RabbitMQ fanout: can deliver to multiple queues, but consumed messages are deleted — no replay capability
- [ ] Kafka: events persist (7 days default, configurable) — new consumers can replay history; RabbitMQ: once consumed, gone
- [ ] Kafka: ordering preserved per partition; RabbitMQ: ordering not guaranteed under fanout with competing consumers
- [ ] For multiple independent consumers needing full event stream + replay: Kafka is the clear choice

### Red Flags
- Choosing RabbitMQ without addressing the replay/history requirement
- Not understanding that Kafka's consumer group model provides independent consumer offsets by design

### Reference Answer
For multiple consumers independently processing every order event, Kafka is the clear choice. Its log-based model provides: (1) independent consumer offsets — each consumer group tracks its own position, so the analytics consumer, the fulfillment consumer, and the notification consumer each process every event at their own pace; (2) replay capability — if the fulfillment team deploys a buggy consumer, they reset their offset and reprocess; a new team joining 6 months later reads from the beginning; (3) durable persistence — events aren't deleted after consumption. RabbitMQ can do fanout (exchange → multiple queues), but once a message is consumed from a queue, it's gone — no replay. If a consumer crashes mid-processing, the message is potentially lost or requires complex acknowledgment patterns. For a "multiple independent consumers, each seeing full history" use case, the log-based model is architecturally superior.

---

## Q6: You notice your Kafka consumer's lag is growing steadily — it was at 1,000 messages behind yesterday, and today it's at 50,000. The producer rate hasn't changed significantly. What's happening and how do you address it?

### Key Points (self-grade checklist)
- [ ] Consumer is processing slower than the production rate — throughput mismatch
- [ ] Common causes: slow downstream call per message, increased message complexity, resource constraint (CPU/memory), or consumer-side bug
- [ ] Short-term: add more consumer instances (scale out within the consumer group) if partitions allow
- [ ] Long-term: profile the consumer to find the bottleneck; optimize or batch downstream calls
- [ ] If unbounded, the consumer will eventually fall behind retention and lose messages — this is urgent

### Red Flags
- Ignoring growing lag as a monitoring concern
- Not understanding that consumer lag is measured in messages (or time) behind the latest offset

### Reference Answer
Growing lag means the consumer is processing messages slower than they arrive — it's falling further behind every hour. I'd investigate in this order: (1) Check consumer processing time per message — has it degraded? (slow database call, new business logic, resource contention). (2) Check if partitions are imbalanced — one partition with 10x more traffic causes one consumer instance to bottleneck the group. (3) Scale out: add consumer instances (up to the number of partitions — Kafka's limit for parallelism within a consumer group). (4) If already at max instances per partition, increase partitions (requires coordination). (5) Profile and optimize: batch downstream writes, reduce per-message I/O, use async processing. This is urgent because if lag exceeds Kafka's retention period (default 7 days), messages are permanently lost. Set an alert on lag in both messages and time-behind-latest.

---

## Q7: An architect proposes using event sourcing for your new insurance claims processing system. The product team loves the idea of "time travel" and full audit trails. What concerns would you raise about operational complexity, and under what conditions would you endorse the approach?

### Key Points (self-grade checklist)
- [ ] Pro: complete audit trail (regulatory requirement in insurance), ability to reconstruct state at any point
- [ ] Con: querying current state requires replay or maintaining materialized views (projectors)
- [ ] Con: schema evolution of events is hard — old events are immutable, format changes require upcasting
- [ ] Con: operational complexity — event stores need compaction/snapshotting, projectors need monitoring
- [ ] Endorse if: audit is a first-class requirement, the team has operational maturity for event-store infrastructure, and CQRS is acceptable for read patterns

### Red Flags
- Endorsing event sourcing without acknowledging the operational overhead
- Dismissing event sourcing for insurance without recognizing that audit/compliance is a natural fit

### Reference Answer
Insurance claims processing is one of the strongest use cases for event sourcing — regulatory audit is a first-class requirement, not a nice-to-have. I'd endorse it with explicit acknowledgment of the costs: (1) You need CQRS — current state queries require materialized views maintained by projectors. Each new query pattern means a new projector. (2) Schema evolution is the hardest operational challenge — events are immutable, so if ClaimSubmitted v1 lacks a field you later need, you must write upcasters that transform old events on replay. (3) Snapshots are required for performance — replaying 10 years of claim events on every read is impractical; periodic state snapshots provide restart points. (4) Projector monitoring is critical — if a projector falls behind, your read model goes stale. I'd endorse if the team accepts CQRS patterns, has event-store operational experience, and the regulatory value (complete audit trail, point-in-time reconstruction for compliance audits) justifies the infrastructure investment.

---

## Q8: Your system uses a stream-table join to enrich order events with customer data. Occasionally, an order event arrives for a customer who was just created — but the customer creation event hasn't been processed yet by the stream processor's local table. How do you handle this race condition?

### Key Points (self-grade checklist)
- [ ] This is an ordering problem: the customer creation event and the order event arrive on different topics/partitions with no guaranteed relative ordering
- [ ] Option 1: Buffer the order event and retry the join after a delay (waiting for the customer event to arrive)
- [ ] Option 2: Use the same partition key (customer_id) across both topics so related events maintain relative order
- [ ] Option 3: Accept incomplete enrichment and update later when the customer data arrives (eventual consistency)
- [ ] Option 4: Use a lookup to an external store (DB query) as fallback when the local table doesn't have the customer yet

### Red Flags
- Dropping the order event because the customer doesn't exist in the local table
- Not recognizing this as a fundamental ordering/timing issue in stream processing

### Reference Answer
This is a classic race condition in stream-table joins: the order event and customer creation event flow through different topics with no ordering guarantee between them. I'd handle it with a combination: (1) Primary strategy: buffer unmatched order events with a short grace period (e.g., 30 seconds). Most customer events arrive within this window and the join resolves naturally. (2) If the grace period expires: either emit a partial result and update later when the customer data arrives (if downstream supports updates), or fall back to a synchronous lookup against the customer database. (3) Long-term architectural fix: ensure customer creation is committed and visible before the system allows order placement — at the application layer, not the stream layer. (4) Monitor unmatched event rates — a rising count indicates growing latency between the two event streams.

---

## Q9: During a datacenter migration, you need to replicate your entire PostgreSQL database to a new cloud-hosted instance with minimal downtime. The database is 2TB and receives continuous writes. How would you use CDC/streaming to achieve this?

### Key Points (self-grade checklist)
- [ ] Phase 1: Take a consistent snapshot of the 2TB database and load it into the new instance (initial bulk load)
- [ ] Phase 2: Set up CDC (Debezium/DMS) to stream all changes that occurred AFTER the snapshot point to the new instance
- [ ] Phase 3: The new instance catches up with the CDC stream until lag is near zero
- [ ] Phase 4: Brief cutover — stop writes to old instance, drain remaining CDC events, switch traffic to new instance
- [ ] The total downtime is only the cutover window (seconds to minutes), not the hours needed for full replication

### Red Flags
- Proposing to stop the database for hours during the full copy
- Not understanding that CDC provides the "incremental catch-up" after the initial snapshot

### Reference Answer
I'd use a snapshot + CDC streaming approach for minimal downtime: (1) Take a consistent snapshot of the 2TB database at timestamp T (using pg_basebackup or logical replication slots to mark the position). Load this into the new cloud instance — this takes hours but happens while the old system continues serving traffic normally. (2) Set up CDC (Debezium or AWS DMS) reading from the PostgreSQL WAL starting at position T. Stream all changes since the snapshot to the new instance via Kafka or direct replication. (3) Monitor CDC lag — the new instance progressively catches up as it applies changes faster than they're produced. (4) When lag drops below a few seconds: stop application writes to the old instance, wait for the final CDC events to drain (seconds), validate data consistency, then cut traffic to the new instance. Total downtime: the cutover drain window only — typically seconds to low minutes for a well-orchestrated migration.

---

## Q10: Your team wants "exactly-once" processing semantics for a financial transaction stream. A vendor claims their message broker provides "exactly-once delivery." Explain why this claim is insufficient and what you actually need to build.

### Key Points (self-grade checklist)
- [ ] "Exactly-once delivery" is technically impossible in the face of network partitions — the best any broker provides is at-least-once
- [ ] What people actually want is "effectively once" — each event's EFFECT is applied exactly once, even if delivered multiple times
- [ ] This requires: at-least-once delivery + idempotent processing at the consumer
- [ ] The consumer must atomically update state AND advance its offset in the same transaction (transactional offset commits)
- [ ] End-to-end exactly-once is a system property: idempotent producer + transactional processing + idempotent sink — not just a broker setting

### Red Flags
- Accepting "exactly-once delivery" at face value without understanding it means "effectively once via deduplication"
- Thinking exactly-once is a broker feature rather than an end-to-end system property

### Reference Answer
The vendor's claim is misleading. "Exactly-once delivery" is impossible — after sending a message, if the broker doesn't receive an acknowledgment (network drop), it must redeliver (at-least-once) or give up (at-most-once). There is no third option. What we actually need is "effectively-once processing" — an end-to-end guarantee that each transaction's effect is applied exactly once, even if the message is delivered multiple times. Building this requires: (1) Idempotent producer (Kafka provides this via sequence numbers — duplicates at the producer are detected). (2) Transactional processing — the consumer atomically commits its state change AND advances its offset in one transaction; if it crashes mid-processing and restarts, it re-reads from the last committed offset without double-applying. (3) Idempotent sink — the final output (database, ledger) uses deduplication keys to reject duplicate writes. This is a system property involving all three components — turning on a broker setting alone gives you nothing.

---
