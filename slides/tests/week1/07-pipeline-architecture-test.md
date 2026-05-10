# Test — Pipeline (Pipes & Filters) Architecture

> Source: *Fundamentals of Software Architecture*, Ch. 11
> Questions: 9 scenario-based

---

## Q1: You're modernizing a mainframe batch job that has 8 JCL steps: extract from VSAM, sort, validate, enrich with reference data, apply business rules, format output, write to target DB, and generate a report. How do you approach re-architecting this using the pipeline pattern?

### Key Points (self-grade checklist)
- [ ] Recognize the JCL steps as an implicit pipeline — each step is already a filter
- [ ] Map each step to a filter type: extract=Producer, sort/validate/enrich/rules=Transformer/Tester, write=Consumer, report=Consumer
- [ ] Propose incremental migration: replace one filter at a time rather than big-bang rewrite
- [ ] Choose appropriate pipe technology: Kafka topics, AWS Step Functions, or Airflow based on latency/scale needs
- [ ] Highlight that backpressure (via queues between filters) prevents cascade failures during migration

### Red Flags
- Proposing a complete rewrite without recognizing the existing pipeline structure
- Not mapping the modernization to specific filter types
- Ignoring the incremental migration possibility (one filter at a time)

### Reference Answer
This is a textbook implicit pipeline — the JCL steps are already filters connected by datasets (the pipes). My approach: (1) Make the pipeline explicit by mapping each step to a filter type: VSAM extract is the Producer, sort/validate/enrich are Transformers, business rules validation is a Tester (pass/fail routing), format is a Transformer, DB write and report are Consumers. (2) Connect them via Kafka topics or a workflow orchestrator (Step Functions/Airflow). (3) Migrate incrementally: replace the sort step with a cloud-native sort first (low risk, easy to validate), keep the business rules on the mainframe initially (high risk, high value — migrate last). Each filter can be modernized independently because the pipe interface decouples them.

---

## Q2: A developer builds a filter that validates data AND transforms it into a different format in one step "for efficiency." You push back. Explain why single-responsibility filters matter and when the efficiency argument might actually be valid.

### Key Points (self-grade checklist)
- [ ] Single responsibility makes each filter independently testable — validate can be tested without transformation logic
- [ ] Single responsibility enables reuse — the transformer might be needed elsewhere without validation
- [ ] Single responsibility enables reordering — maybe validation should move earlier or later in the pipeline
- [ ] The efficiency argument is valid when the pipe between filters has high overhead (network serialization, disk I/O)
- [ ] If filters are in-process (Java Streams), the overhead of splitting is negligible; if they're distributed (Kafka), serialization cost is real

### Red Flags
- Dogmatically insisting on single-responsibility without acknowledging the performance trade-off
- Accepting the combined filter without explaining the testability/reuse cost
- Not distinguishing between in-process and distributed pipeline contexts

### Reference Answer
Single-responsibility filters are the source of pipeline architecture's power. By combining validate + transform, you've created a filter that: can't be tested independently (you can't test validation without also testing transformation), can't be reused (another pipeline that needs the same transformation but different validation must duplicate code), and can't be reordered (what if a future requirement adds an enrichment step between validation and transformation?). Split them. However — the efficiency argument has merit in distributed pipelines where each pipe is a Kafka topic with serialization overhead. In that case, consider whether the two operations are always co-located (same scaling needs, same change cadence). If yes, combining into one deployed filter is an acceptable optimization. The logical separation should still exist in code (separate functions within the filter).

---

## Q3: Your ETL pipeline has a filter that enriches records by calling an external API. Under normal load it's fine, but during batch runs the API rate-limits you and the entire pipeline stalls. How do you solve this within the pipeline architecture?

### Key Points (self-grade checklist)
- [ ] This is a backpressure problem — one slow filter blocks the entire pipeline
- [ ] Solution 1: async pipes (message queues) between filters — the queue buffers while the enrichment filter processes at its own rate
- [ ] Solution 2: scale the enrichment filter horizontally (multiple instances consuming from the queue)
- [ ] Solution 3: add a caching filter before enrichment to reduce API calls for repeated lookups
- [ ] Solution 4: batch the API calls within the enrichment filter (collect N records, make one bulk API call)

### Red Flags
- Suggesting to remove the enrichment step rather than solving the scaling problem
- Not recognizing backpressure as the core concept
- Proposing to "just increase the rate limit" without an architectural solution

### Reference Answer
This is a backpressure problem: the enrichment filter can't keep pace with upstream filters, and in a synchronous pipeline, everything stalls. The pipeline architecture's distributed variant solves this naturally: put a message queue (Kafka topic) before the enrichment filter. Now upstream filters produce at full speed into the queue, and the enrichment filter consumes at whatever rate the API allows. The queue provides buffering. To improve throughput: (1) scale the enrichment filter horizontally — 5 instances each getting 1/5 of the rate limit. (2) Add a cache filter before enrichment — repeated lookups hit the cache instead of the API. (3) Batch within the enrichment filter — accumulate 100 records and make one bulk API call instead of 100 individual calls. The pipeline pattern's composability makes each of these additive, not disruptive.

---

## Q4: A pipeline processes financial transactions. A record fails validation at step 3, but steps 1 and 2 have already executed (and one wrote to an audit log). The business says "failed records should have no trace in the system." How do you handle this?

### Key Points (self-grade checklist)
- [ ] Pipelines are fundamentally unidirectional — there's no built-in "undo" flowing backward
- [ ] This is a "when not to use" scenario: workflows needing rollback semantics across stages
- [ ] Options: (1) reorder — move validation before any side-effect-producing steps, (2) add a compensation consumer that cleans up audit entries for failed records
- [ ] Best practice: all side-effects should come after all validation/testing filters (Tester filters first, then Consumers)
- [ ] If rollback is truly required and reordering isn't possible, consider saga-style compensation or move to a different pattern

### Red Flags
- Suggesting pipelines naturally support rollback (they don't)
- Not recognizing that filter ordering matters — validators should precede side-effect producers
- Proposing to add "undo" to the pipeline without acknowledging it fights the architecture's nature

### Reference Answer
Pipelines are unidirectional — there's no native "undo" mechanism. This reveals a design flaw: validation (a Tester filter) should execute before any side-effect-producing steps. The fix is to reorder: validate first (steps 1-3 should all be validation/transformation with no side effects), then write the audit log and any persistent changes only after all validation passes. For the existing system: add a Dead Letter Queue for failed records, and a compensation consumer that monitors the DLQ and removes audit entries for failed records. Long-term, restructure the pipeline so no irreversible side effects happen before the final validation gate. If the business process inherently requires interleaved validation and side effects, pipeline architecture may be the wrong choice — consider saga-based orchestration instead.

---

## Q5: Your team is debating between implementing a pipeline as synchronous in-process (Java Streams) vs. asynchronous distributed (Kafka-connected services). What factors determine the right choice?

### Key Points (self-grade checklist)
- [ ] Independent scalability per filter: distributed gives it, in-process doesn't
- [ ] Fault isolation: distributed means one filter's crash doesn't kill others
- [ ] Performance: in-process is nanosecond function calls; distributed adds serialization + network latency per hop
- [ ] Operational complexity: distributed requires monitoring per filter, deployment per filter, Kafka cluster management
- [ ] Data volume: small batches favor in-process; millions of events/second favor distributed for buffering and horizontal scaling

### Red Flags
- Choosing distributed "because it's more modern" without quantifying the need
- Choosing in-process without considering what happens when one filter needs to scale
- Not acknowledging that the distributed variant is effectively a specialized event-driven architecture

### Reference Answer
The decision hinges on three factors: (1) Scale — if any filter needs to scale independently (validation is CPU-heavy, enrichment is I/O-bound), you need distributed. In-process means scaling the whole pipeline as one unit. (2) Failure isolation — if a crash in the enrichment filter shouldn't kill the extraction, you need process isolation. In-process shares a crash domain. (3) Latency budget — each Kafka hop adds milliseconds of serialization and network latency. For sub-millisecond requirements, stay in-process. My heuristic: start in-process, measure, and extract the bottleneck filter to distributed only when you hit a scaling wall. The distributed variant is essentially event-driven architecture with pipeline semantics — and carries all its operational cost.

---

## Q6: You're building a CI/CD pipeline (lint, compile, test, security scan, package, deploy). A developer argues this isn't really "pipeline architecture" — it's just sequential steps. Explain why it IS the pipeline pattern and what architectural benefits you get from recognizing it as such.

### Key Points (self-grade checklist)
- [ ] It matches the topology exactly: data (code/artifact) flows through filters (lint, compile, test) connected by pipes (artifact handoff)
- [ ] Each step is a single-responsibility filter with clear input/output contracts
- [ ] Benefits of recognizing it: you can reorder steps (move security scan earlier), add steps without disrupting existing ones, replace implementations independently
- [ ] Filter type mapping: source=Producer, lint/compile=Transformer, test/scan=Tester, deploy=Consumer
- [ ] The CI/CD pipeline tools (Jenkins, GitHub Actions) are literally implementing pipes-and-filters architecture

### Red Flags
- Agreeing that it's "just sequential steps" rather than an architectural pattern
- Not being able to map CI/CD stages to filter types
- Missing the practical benefits of recognizing the pattern (reorderable, composable, independently replaceable)

### Reference Answer
It's absolutely pipeline architecture. The code artifact is the data flowing through the pipeline. Lint is a Tester (pass/fail gate). Compile is a Transformer (source → binary). Test is a Tester (pass/fail with detailed results). Security scan is a Tester. Package is a Transformer (binary → deployable artifact). Deploy is a Consumer (final destination). Recognizing this gives you architectural leverage: you can reorder (move security scan before tests to fail faster), add new filters without disturbing existing ones (add license-check between lint and compile), and replace implementations independently (swap JUnit for TestNG without touching the compile step). Every CI/CD tool (Jenkins, GitHub Actions, GitLab CI) is literally a pipes-and-filters framework — stages are filters, artifacts passed between them are pipes.

---

## Q7: A pipeline processes insurance claims: validate → assess risk → calculate payout → authorize → disburse. The business wants to add a "fraud detection" step. Where in the pipeline do you place it, and what filter type is it?

### Key Points (self-grade checklist)
- [ ] Fraud detection is a Tester filter — it examines claims and routes them (pass to next step, or divert to investigation)
- [ ] Placement: after "assess risk" but before "calculate payout" — catch fraud before committing to a payout amount
- [ ] Alternative: after "validate" to catch obvious fraud early and save processing resources
- [ ] The pipeline pattern makes this insertion trivial — add a new filter between existing ones without modifying them
- [ ] Define what happens to flagged claims: Dead Letter Queue for manual review, separate investigation pipeline

### Red Flags
- Placing fraud detection after disbursement (too late — money already sent)
- Not identifying it as a Tester filter type
- Not defining the routing behavior for flagged claims (pass/divert)

### Reference Answer
Fraud detection is a Tester filter — it examines each claim and routes it: legitimate claims continue to "calculate payout," flagged claims divert to a fraud investigation queue (Dead Letter equivalent). I'd place it after "assess risk" and before "calculate payout": at that point, you have the risk assessment data to inform fraud scoring, but you haven't yet committed to a payout amount. This is where the pipeline pattern shines — inserting a new filter between existing ones requires no changes to the validate, assess-risk, calculate-payout, or any other filter. The interface contract (claim data in, enriched claim data out) is preserved. If fraud detection is slow (ML model inference), make it asynchronous with a queue on either side so it doesn't block upstream processing.

---

## Q8: Your distributed pipeline has 6 Kafka-connected filters. You're seeing records arrive at the final consumer out of order. The business requires ordered processing for records belonging to the same customer. How do you fix this?

### Key Points (self-grade checklist)
- [ ] Use Kafka partition keys: set the customer ID as the partition key so all events for one customer go to the same partition
- [ ] Within a partition, Kafka guarantees ordering — all records for customer X arrive in sequence
- [ ] Trade-off: partitioning by customer ID means you can only scale consumers up to the number of partitions
- [ ] Consider whether ALL filters need ordering or only the final consumer — earlier filters might not be order-sensitive
- [ ] If a filter has multiple instances consuming from different partitions, ordering is per-partition only

### Red Flags
- Suggesting to make the entire pipeline synchronous (defeats the purpose of distributed)
- Not knowing that Kafka provides ordering guarantees only within partitions
- Not identifying partition key selection as the primary solution

### Reference Answer
The fix is Kafka partition keys. Set the customer ID as the partition key on the initial topic — this guarantees all events for the same customer route to the same partition, and Kafka guarantees ordering within a partition. Each filter's consumer reads from its assigned partition in order, maintaining per-customer sequencing end-to-end. The trade-off: you can only parallelize consumers up to the number of partitions for a given key, so a single high-volume customer's records are processed sequentially by one consumer instance. If only the final consumer needs ordering (earlier filters are commutative), you can use unkeyed topics for early stages and introduce the partition key at the point where ordering matters — maximizing parallelism where order doesn't matter.

---

## Q9: A legacy mainframe has a nightly batch job that runs for 6 hours. The business wants to move to near-real-time processing but can't afford downtime during migration. How does the pipeline pattern enable incremental modernization?

### Key Points (self-grade checklist)
- [ ] The batch job is already an implicit pipeline — each step can be migrated independently
- [ ] Strategy: run old and new in parallel during migration (strangler fig applied to pipeline filters)
- [ ] Replace one filter at a time: easiest/lowest-risk filter first (sort, format) while keeping complex logic on mainframe
- [ ] The pipe interface decouples filters — a cloud filter can consume from the same queue as the mainframe step
- [ ] Near-real-time is achieved by replacing batch pipes (nightly dataset handoff) with streaming pipes (Kafka topics)

### Red Flags
- Proposing big-bang migration off the mainframe
- Not recognizing the implicit pipeline structure in the batch job
- Not addressing how to run old and new in parallel during transition

### Reference Answer
The 6-hour batch job is a pipeline: Extract → Process → Process → ... → Load. Each step is a filter, each dataset handoff is a pipe. Modernization strategy: (1) Make the pipeline explicit — identify each filter's input/output contract. (2) Replace the batch pipes (nightly file handoffs) with streaming pipes (Kafka topics) — this is what converts batch to near-real-time. (3) Migrate filters one at a time: start with the simplest (sort, format), leave complex business logic on the mainframe until last. During migration, run parallel: the mainframe filter writes to the same output topic as the new cloud filter, with a comparison job verifying they produce identical results. Once verified, cut over. The pipeline pattern makes this possible because each filter is independent — swapping one doesn't require changing its neighbors.

---
