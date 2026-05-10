# Test — Transactional Outbox Pattern

> Source: microservices.io/patterns/data/transactional-outbox.html
> Questions: 9 scenario-based

---

## Q1: A developer on your team writes code that updates the orders table and then publishes an event to Kafka in two separate steps. They say "it works fine in testing." Explain what will go wrong in production and how the outbox pattern solves it.

### Key Points (self-grade checklist)
- [ ] This is the dual-write problem: DB commit and Kafka publish are two independent operations that can't be atomic
- [ ] Failure mode 1: DB commits, app crashes before Kafka publish → event lost, downstream never notified
- [ ] Failure mode 2: Kafka publish succeeds, DB commit fails → phantom event (downstream reacts to something that didn't happen)
- [ ] Outbox solution: write the event to an outbox table in the SAME DB transaction as the business data
- [ ] A separate relay process reads the outbox and publishes to Kafka — the "intent to publish" is atomic with the business write

### Red Flags
- Not identifying that two independent systems (DB + broker) can't be made atomic without a pattern
- Thinking "just retry" is sufficient without addressing phantom events or idempotency

### Reference Answer
In production, this will fail under load. The DB commit and Kafka publish are two independent operations: if the app crashes after committing to the DB but before publishing to Kafka, the event is lost — downstream services never learn about the order. Conversely, if Kafka accepts the message but the DB transaction rolls back, downstream services react to an order that doesn't exist. The outbox pattern fixes this: within the same DB transaction that inserts the order, also insert a row into an outbox table containing the event payload. A separate message relay reads unpublished outbox rows and publishes them to Kafka. Now atomicity is guaranteed by the database — if the business write commits, the outbox row commits. If it rolls back, the outbox row disappears. The relay handles the actual publication asynchronously but reliably.

---

## Q2: Your outbox relay process crashed overnight. When it restarted, it re-published 500 messages that were already delivered to consumers yesterday. How do consumers protect themselves, and how would you prevent this in the relay?

### Key Points (self-grade checklist)
- [ ] Consumers MUST be idempotent — this scenario (duplicate delivery after relay restart) is expected, not exceptional
- [ ] Consumer protection: deduplication table keyed on message ID, checked in the same transaction as business processing
- [ ] Relay prevention: mark messages as published (set published_at) in the same operation as publishing, or use exactly-once Kafka producer semantics
- [ ] The relay likely crashed between publishing and marking — on restart it re-reads "unpublished" rows that were actually published
- [ ] The Inbox pattern (consumer-side deduplication table) is the mirror defense

### Red Flags
- Assuming message delivery is exactly-once and not designing for duplicates
- Not understanding why the relay re-published (crash between publish and mark)

### Reference Answer
This is expected behavior — the relay crashed after publishing to Kafka but before marking those 500 rows as published. On restart, it sees them as "unpublished" and re-sends. This is why idempotent consumers are mandatory, not optional. Consumer defense: use an inbox table — before processing each message, check if its ID exists in the `processed_messages` table. If yes, skip. If no, process the message AND insert the ID into the inbox table within the same local transaction. This gives effectively-once processing semantics. On the relay side: use `SELECT ... FOR UPDATE SKIP LOCKED` so multiple relay instances don't grab the same rows, and consider Kafka's transactional producer (which atomically writes messages and commits offsets) to reduce the window for duplicates. But never rely solely on the relay — always design consumers for at-least-once delivery.

---

## Q3: Your team is choosing between polling the outbox table and using CDC (Debezium) to tail the transaction log. Your service processes 10,000 events per second. What are the trade-offs and which would you recommend?

### Key Points (self-grade checklist)
- [ ] Polling: simple to implement, works on any DB, but adds query load and has latency bounded by poll interval
- [ ] At 10K events/sec, frequent polling adds significant DB load (multiple queries per second scanning for new rows)
- [ ] CDC/Debezium: near-real-time (reads WAL directly), no additional query load on the DB, but operationally complex
- [ ] CDC requires Kafka Connect infrastructure, schema management, and DB-specific log format knowledge
- [ ] At 10K/sec, recommend CDC — the polling load would be substantial and latency requirements likely demand sub-second delivery

### Red Flags
- Recommending polling at 10K events/sec without acknowledging the database load impact
- Dismissing CDC's operational complexity as negligible

### Reference Answer
At 10,000 events/sec, I'd recommend CDC via Debezium. Polling at that volume means running aggressive queries (every 50-100ms) against the outbox table, each scanning for new rows — this adds non-trivial I/O load to a database already handling 10K writes/sec of business data. CDC reads the PostgreSQL WAL directly: zero additional query load, sub-second latency (events appear on Kafka within milliseconds of commit), and natural ordering preservation. The trade-off is operational complexity: Debezium requires Kafka Connect, connector monitoring, schema registry integration, and understanding of PostgreSQL WAL format. But at this volume, the operational cost of CDC is justified — polling would either add unacceptable DB load or introduce unacceptable latency. For lower volumes (100 events/sec), polling is fine and simpler.

---

## Q4: A new developer asks why you can't just use a distributed transaction (XA) between your PostgreSQL database and Kafka, instead of the "extra complexity" of an outbox table and relay. How do you explain the practical limitations of XA?

### Key Points (self-grade checklist)
- [ ] XA/2PC exists theoretically but most cloud-managed databases (RDS, Aurora, DynamoDB) don't support it with message brokers
- [ ] Even where supported, XA adds significant latency (prepare phase holds locks across both systems)
- [ ] XA coordinator is a single point of failure — if it crashes between prepare and commit, both systems are blocked
- [ ] Kafka itself doesn't participate in XA transactions (it has its own transactional model)
- [ ] The outbox is simpler, more reliable, and works with any database — it's the industry standard for good reason

### Red Flags
- Not knowing that XA between a database and Kafka is practically impossible
- Presenting XA as a viable alternative without discussing its real-world limitations

### Reference Answer
XA distributed transactions between PostgreSQL and Kafka are practically impossible for several reasons: (1) Kafka doesn't support XA/2PC — it has its own transactional model that's incompatible with database-side XA coordinators. (2) Most cloud-managed databases (RDS, Aurora) don't expose XA interfaces to external systems like message brokers. (3) Even where XA works (two databases), the coordinator is a single point of failure — if it crashes between prepare and commit, both participants sit blocked holding locks until manual intervention. (4) XA adds substantial latency — each write must wait for both participants to prepare. The outbox pattern achieves the same goal (atomic DB write + guaranteed event publish) with simpler, battle-tested mechanics: the database provides the atomicity guarantee, and a relay handles the publication asynchronously. It's the industry standard because it works reliably with any database and any broker.

---

## Q5: Your outbox table has grown to 50 million rows and queries against it are getting slow. The relay is having trouble keeping up. How do you manage the outbox table lifecycle?

### Key Points (self-grade checklist)
- [ ] Published rows (published_at IS NOT NULL) are no longer needed by the relay — archive or delete them
- [ ] Implement a TTL/retention policy: delete rows older than X hours/days after successful publication
- [ ] Partition the outbox table by time (daily partitions) for efficient bulk deletion (DROP PARTITION is instant vs DELETE millions of rows)
- [ ] Monitor outbox depth (unpublished count) as a key operational metric — growth means the relay is falling behind
- [ ] Consider a separate archival table for audit compliance if events must be retained long-term

### Red Flags
- Letting the outbox table grow unboundedly without a cleanup strategy
- Deleting rows with `DELETE FROM outbox WHERE published_at < X` on 50M rows (causes table bloat and lock contention)

### Reference Answer
An unbounded outbox table is a common operational failure. My approach: (1) Partition the table by created_at (daily or hourly partitions). This makes cleanup a DROP PARTITION operation (instant, no row-level locks) instead of DELETE millions of rows (slow, generates dead tuples requiring vacuum). (2) Implement a retention job: drop partitions older than 48 hours (assuming relay latency never exceeds this). (3) If audit compliance requires event retention, copy to a separate archive table or S3 before dropping. (4) Monitor two metrics: unpublished count (relay health) and total table size (cleanup health). An alert when unpublished count grows means the relay is falling behind — scaling it is urgent. (5) For the immediate 50M row problem: add an index on `(published_at IS NULL)` partial index to speed up the relay's query, then implement partitioning and backfill to the new structure.

---

## Q6: Your outbox relay successfully publishes a message to Kafka, but the consumer processes it and writes a result to its own database. The consumer then crashes before acknowledging the Kafka offset. What happens, and how does the system recover correctly?

### Key Points (self-grade checklist)
- [ ] The consumer restarts and re-reads the message from the last committed offset — it will reprocess the message
- [ ] If the consumer's business write was already committed (before the crash), reprocessing creates a duplicate
- [ ] The consumer must be idempotent: use a deduplication/inbox table checked in the same transaction as business processing
- [ ] Alternatively: commit the business write AND the offset advance atomically (Kafka's consumer-side transactions)
- [ ] This is why "exactly-once" is end-to-end: producer (outbox) + broker (Kafka) + consumer (inbox) must all participate

### Red Flags
- Assuming Kafka's offset management alone prevents duplicates
- Not identifying that the consumer wrote to its DB but didn't commit the offset — a split-brain between consumer state and offset

### Reference Answer
The consumer will reprocess the message because Kafka delivers from the last committed offset. Since the consumer wrote to its DB (committed) but crashed before committing the Kafka offset, the system is now in a split state: the business effect has been applied, but Kafka thinks the message is unprocessed. On restart, the consumer reads the same message again. Without idempotency protection, this creates a duplicate business action. The fix: the consumer uses an inbox pattern — in the same local transaction that performs the business write, it also records the message ID in a processed_messages table. On reprocessing, it checks this table first and skips the already-processed message. This gives effectively-once semantics. Alternatively, if the consumer's database supports it, atomically commit the business write and the Kafka offset in one transaction (Kafka Streams does this with its state stores).

---

## Q7: You have multiple instances of the outbox relay running for high availability. Without coordination, they might publish the same outbox row multiple times. How do you prevent or handle this?

### Key Points (self-grade checklist)
- [ ] Use `SELECT ... FOR UPDATE SKIP LOCKED` — each relay instance grabs different rows, avoiding contention
- [ ] SKIP LOCKED means if a row is locked by another instance, it's simply skipped (not blocked on)
- [ ] Even with SKIP LOCKED, there's still a window for duplicates (relay publishes then crashes before marking)
- [ ] Therefore: consumers must still be idempotent regardless of relay coordination
- [ ] Alternative: partition outbox rows by aggregate_id and assign partition ranges to relay instances

### Red Flags
- Running multiple relays without any coordination mechanism (guaranteed duplicate publishes)
- Believing relay-side coordination eliminates the need for consumer idempotency

### Reference Answer
Multiple relay instances need coordination to avoid processing the same rows. The standard approach: `SELECT ... FOR UPDATE SKIP LOCKED`. Each relay instance runs this query to claim a batch of unpublished rows — the lock prevents other instances from grabbing the same rows, and SKIP LOCKED ensures they don't block on each other (they simply grab different batches). After publishing and marking as published, the lock releases. However, this doesn't eliminate all duplicates: if an instance crashes between publishing to Kafka and marking the row as published, another instance will eventually pick up that row and re-publish. This is why consumer idempotency is non-negotiable — it's the ultimate safety net regardless of how well the relay is coordinated. For very high throughput, consider partitioning outbox rows by aggregate_id hash and assigning partition ranges to specific relay instances (similar to Kafka consumer group assignment).

---

## Q8: Your team is implementing the outbox pattern for a legacy mainframe migration. The mainframe has a DB2 database with transaction journals. Someone suggests "the mainframe's transaction journal IS the outbox." Evaluate this claim.

### Key Points (self-grade checklist)
- [ ] The claim is architecturally correct: the DB2 transaction journal records every committed change — same concept as an outbox
- [ ] CDC tools (Debezium, AWS DMS) can read the journal and publish events to Kafka — acting as the relay
- [ ] Advantage: no code changes needed on the mainframe — the journal already exists and captures all writes
- [ ] The mainframe didn't design the journal as a public API — schema changes, log format, and retention are not under your control
- [ ] This is exactly how most mainframe-to-cloud replication works: journal → CDC → Kafka → cloud consumers

### Red Flags
- Dismissing the journal-as-outbox analogy (it's correct and is the industry-standard migration approach)
- Not acknowledging the operational risks (journal format is internal, schema changes break CDC without notice)

### Reference Answer
The claim is architecturally sound and is actually the industry-standard approach for mainframe CDC. The DB2 transaction journal records every committed change (inserts, updates, deletes) in commit order — functionally identical to an outbox table. CDC tools (IBM InfoSphere CDC, AWS DMS, Debezium with a DB2 connector) act as the relay, reading the journal and publishing events to Kafka. The advantage is profound: zero mainframe code changes. The journal already exists, is guaranteed to capture every committed transaction, and maintains causal ordering. The risks: (1) the journal was designed for internal recovery, not as a public API — format changes during DB2 upgrades may break your CDC pipeline; (2) schema evolution in the mainframe application (new columns, changed types) propagates automatically through the journal and can break downstream consumers; (3) journal retention may be short — if the CDC pipeline falls behind, older entries may be overwritten. Monitor CDC lag urgently.

---

## Q9: A service in your architecture needs to atomically update its database AND send events to two different topics (one for analytics, one for the saga orchestrator). How do you extend the outbox pattern for multiple destinations?

### Key Points (self-grade checklist)
- [ ] Write multiple outbox rows (one per destination) in the same transaction — each row specifies its target topic
- [ ] The relay reads all unpublished rows and routes each to its appropriate topic based on a destination column
- [ ] Alternatively: publish to a single topic and have a downstream router/splitter that forwards to multiple destinations
- [ ] Both outbox rows are atomic with the business write — if the transaction commits, both events will eventually be published
- [ ] Consider whether the two events have different schemas or different ordering requirements (affects relay design)

### Red Flags
- Writing to the DB and then publishing to two topics in separate calls (amplifies the dual-write problem)
- Not recognizing this is still solved by the same outbox pattern, just with multiple rows per transaction

### Reference Answer
The outbox pattern scales naturally to multiple destinations. In the same database transaction as the business write, insert multiple outbox rows — one per destination. Each row includes a `destination_topic` column along with its payload and metadata. The relay reads unpublished rows and routes each to the appropriate Kafka topic based on this column. Both events are atomic with the business write: if the transaction commits, both rows are guaranteed to be in the outbox and will be eventually published. If it rolls back, neither exists. An alternative is publishing to a single intermediate topic and using a Kafka Streams/consumer to split and forward to the appropriate downstream topics — this is simpler for the relay but adds a processing step. For ordering: if the two events have a causal dependency (saga event must be processed before analytics event), ensure the relay publishes them in the correct sequence (ordered by outbox row ID).

---
