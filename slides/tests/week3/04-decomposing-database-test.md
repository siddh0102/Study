# Test — Decomposing the Database

> Source: *Monolith to Microservices*, Sam Newman, Ch. 4
> Questions: 10 scenario-based

---

## Q1: You have successfully extracted an Order Service and a Shipping Service from the monolith, but both still read from the shared `orders` database. An engineer argues this is fine because "it works." What is your case for continuing the decomposition?

### Key Points (self-grade checklist)
- [ ] Explains that the shared database is the highest-friction coupling — it destroys independent deployability
- [ ] Notes that the schema becomes a public-facing contract that cannot change
- [ ] Points out invisible contracts: SQL queries scattered across two codebases with no explicit interface
- [ ] Explains that any schema change requires coordinating both teams, negating the benefit of separate services
- [ ] Frames it as "you have not actually achieved microservices — you have code-level separation with database-level coupling"

### Red Flags
- Accepting shared database as permanent because "it works today"
- Not explaining the long-term maintenance cost
- Treating database decomposition as optional rather than necessary for true independence

### Reference Answer
It works today, but we have not achieved independent deployability — which is the entire point of the extraction. The shared `orders` schema is an invisible contract: any column rename, index change, or table normalization requires coordinating both the Order and Shipping teams. Neither team can evolve their data model freely. Over time, this coupling prevents the teams from deploying independently, which means we are paying all the costs of distributed services (network calls, operational complexity) without reaping the benefits (autonomy, independent evolution). The database is the last and hardest coupling to break, but without breaking it, we have a distributed monolith.

---

## Q2: Your team must split a database, and there is debate about approach. One architect wants to split the database first (before extracting the service code). Another wants to split the code first. A third wants to do both simultaneously. How do you advise, and for what kind of system?

### Key Points (self-grade checklist)
- [ ] Explains all three strategies with their trade-offs
- [ ] Database-first: surfaces transactional boundary problems early, lower risk since code is still one unit
- [ ] Code-first: delivers an independently deployable artifact sooner, but risks stopping before DB split
- [ ] Both together: fastest to done, but largest blast radius and hardest to troubleshoot
- [ ] Recommends database-first for new/greenfield systems and code-first when you want quick wins, with a plan to finish

### Red Flags
- Recommending "both together" for a complex system without acknowledging risk
- Not mentioning that code-first teams often stop before completing the DB split
- Treating this as a purely technical decision without considering team capability

### Reference Answer
For our current situation, I recommend splitting the database first. It exposes transactional boundary problems early — if code that used a single SQL join now needs two queries and an in-memory merge, we discover that in a low-risk single-process environment rather than after distributing the code. If we split code first, we get an independently deployable artifact quickly (good for morale), but the shared DB remains and teams often declare victory prematurely. Both-together works for very small, well-understood modules but becomes dangerous for anything complex — if something breaks, you cannot tell whether the problem is the code split or the data split. Newman's general preference: database-first for the safety it provides.

---

## Q3: After splitting your Order and Inventory databases, you realize that a critical business process previously relied on a single ACID transaction: "debit inventory AND create order line in one commit." How do you handle this without distributed transactions?

### Key Points (self-grade checklist)
- [ ] Explains that ACID is lost across databases — atomicity, isolation, and consistency must be handled differently
- [ ] Recommends a saga pattern with compensating actions
- [ ] Describes the flow: reserve inventory → create order → if either fails, compensate (release inventory or cancel order)
- [ ] Mentions reordering: place the step most likely to fail earlier to minimize compensations
- [ ] Explicitly rejects 2PC (distributed transactions) — explains why (locks, SPOF coordinator, latency)

### Red Flags
- Suggesting 2PC as the solution
- Not acknowledging that eventual consistency is a real trade-off with user-visible implications
- Treating this as a simple problem with a one-line fix

### Reference Answer
We have lost ACID across these two databases. I would implement an orchestrated saga: Step 1, reserve inventory (Inventory Service commits locally). Step 2, create order line (Order Service commits locally). If Step 2 fails, the compensating action releases the inventory reservation. I would put the step most likely to fail first — if payment validation fails 5% of the time, check it before reserving inventory so we rarely need to compensate. I explicitly reject 2PC here: it holds locks during the voting phase, the coordinator is a single point of failure, and it is not designed for services that may be independently scaled. We accept eventual consistency — the system may briefly show reserved-but-not-ordered state, which we model explicitly as a business concept.

---

## Q4: A data analyst complains: "Since you split the monolith database, I can no longer run my SQL joins across orders, customers, and products for the quarterly business report." How do you solve this without reintroducing shared database coupling?

### Key Points (self-grade checklist)
- [ ] Acknowledges this is a common and often-overlooked problem
- [ ] Proposes a dedicated reporting database populated via CDC or events from each service
- [ ] Explains that the reporting schema can be denormalized/star-schema optimized for analytics
- [ ] Notes that reporting needs should be considered BEFORE decomposition begins
- [ ] Mentions that the reporting schema should be decoupled from any individual service's internal schema

### Red Flags
- Giving the analyst direct access to service databases
- Not having a solution for this problem
- Treating it as the analyst's problem to solve

### Reference Answer
This is a textbook growing pain that should have been planned for before decomposition. The solution is a dedicated reporting database — a separate schema optimized for analytics queries (denormalized, star schema). Each service publishes changes via CDC or domain events into this reporting store. The analyst gets full SQL join capability against the reporting DB without coupling back to any service's internal schema. The key: the reporting schema is independently designed for read patterns, populated asynchronously, and owned by the data team. Services push data out; the reporting DB never reaches into service internals.

---

## Q5: During a database migration, your team is implementing dual-writes — writing the same data to both the old and new database from application code. A senior engineer raises concerns. What are the risks and what alternative do you propose?

### Key Points (self-grade checklist)
- [ ] Identifies three risks: inconsistency window (two writes are not atomic), no ordering guarantee, error handling complexity
- [ ] Explains "what happens when write #1 succeeds but write #2 fails?"
- [ ] Proposes CDC (Change Data Capture) as the alternative — single write, second DB populated from transaction log
- [ ] Explains why CDC is better: single source of truth, guaranteed ordering, no divergence possible
- [ ] Mentions the outbox pattern as another safe alternative

### Red Flags
- Dismissing dual-write risks because "it works most of the time"
- Not understanding the atomicity problem
- Proposing 2PC to make dual-writes atomic

### Reference Answer
Dual-writes are inherently dangerous because you are trying to maintain consistency between two independent systems without a transaction coordinator. Risk 1: two writes are not atomic — one can succeed while the other fails, leaving databases permanently inconsistent. Risk 2: concurrent writes can arrive in different orders at the two databases. Risk 3: error handling is unresolvable — if write #1 succeeds and write #2 fails, do you rollback #1? The alternative is CDC: write to one database (the source of truth), then read the transaction log to populate the second database. CDC guarantees ordering, eliminates divergence (only one write exists), and handles failures gracefully because the log is durable and replayable.

---

## Q6: You are advising a team on how to handle country codes, currency codes, and other reference data that multiple services need. Three different services currently read this data from the same shared table. What are your options?

### Key Points (self-grade checklist)
- [ ] Lists four options: duplicate in each service, dedicated reference data schema, static library/config, or reference data service
- [ ] Explains when each is appropriate based on change frequency and consistency requirements
- [ ] Notes that for rarely-changing data (country codes), duplication is perfectly acceptable
- [ ] Distinguishes this (shared static data) from shared mutable data (which is much harder)
- [ ] Recommends the simplest option that satisfies requirements — likely duplication or versioned library

### Red Flags
- Treating reference data the same as shared mutable data
- Over-engineering with a full microservice for data that changes once per year
- Not considering the consistency requirements before choosing

### Reference Answer
For truly static reference data (country codes change maybe once per decade), the simplest solutions are best. Option 1: duplicate in each service — each has its own copy, updated on deploy. Option 2: package as a versioned library (npm/Maven artifact) that services include. Both are fine for data that changes rarely. If you need guaranteed consistency (e.g., all services must use the same currency list simultaneously), a dedicated reference data service or shared schema works — but that is rarely necessary for static data. The key question is: what happens if two services briefly disagree? For country codes, nothing bad happens. For exchange rates, you might need the service approach. Match complexity of solution to severity of inconsistency.

---

## Q7: Two services in your system — Billing and Fulfillment — both need to write to the same "order status" field. Orders transition from "paid" (Billing) to "shipped" (Fulfillment). How do you handle this shared mutable data?

### Key Points (self-grade checklist)
- [ ] Identifies this as a shared mutable data problem — harder than shared static data
- [ ] First option: designate a single owner (Order Service) that manages the state machine; Billing and Fulfillment request transitions via API
- [ ] Second option: use domain events — Billing publishes "PaymentCompleted," Fulfillment publishes "ShipmentDispatched," and the Order Service reacts to advance status
- [ ] Third option: reconsider the boundary — if two services jointly own mutable state, perhaps they should be one service
- [ ] Mentions saga for coordinating complex multi-step state transitions

### Red Flags
- Allowing both services to directly write to the same field (shared DB anti-pattern)
- Not considering that the boundary might be wrong
- Treating state transitions as simple writes rather than business operations requiring validation

### Reference Answer
Shared mutable data is a strong signal to examine boundaries. My first recommendation: introduce an Order Service that owns the order status state machine. Billing does not write "paid" directly — it calls Order Service's "mark as paid" operation, which validates the transition and emits an OrderPaid event. Similarly, Fulfillment requests "mark as shipped" through the Order Service. This gives us a single point that enforces valid transitions (you cannot ship before paying) and publishes events for interested parties. If introducing a third service feels heavy, I would seriously reconsider whether Billing, Fulfillment, and Order Management are correctly bounded — joint ownership of mutable state often means the boundary is drawn wrong.

---

## Q8: You are using the "synchronize data in application" pattern to migrate data from an old schema to a new schema. You are currently at Step 2: writing to both, reading from new. How do you verify correctness before moving to Step 3 (new as source of truth)?

### Key Points (self-grade checklist)
- [ ] Compares reads from both old and new schemas to verify they return identical results
- [ ] Runs this comparison under real production traffic, not just in testing
- [ ] Checks edge cases: null handling, timezone conversions, encoding differences, large data sets
- [ ] Monitors for drift between the two databases over time (not just point-in-time comparison)
- [ ] Sets explicit criteria for "good enough to switch" — e.g., 7 days of 100% agreement

### Red Flags
- Moving to Step 3 without production verification
- Only checking a subset of data or queries
- Not having a plan to detect drift over time

### Reference Answer
At Step 2, we are writing to both and reading from new — this is our verification window. I would implement continuous comparison: for every read from the new schema, also read from old (in shadow mode) and compare results. Log any discrepancy with full context (record ID, field differences, timestamp). Run this for at least one full business cycle (typically 1 month to cover month-end processing). Check edge cases explicitly: nulls, character encoding, timezone handling, decimal precision. Set the bar: zero discrepancies for 7 consecutive days under full production traffic before moving to Step 3. Any discrepancy found should be root-caused and fixed before proceeding.

---

## Q9: Your organization is splitting a monolith database, and a team proposes using database views as the long-term solution for cross-service data access. What is your position?

### Key Points (self-grade checklist)
- [ ] Acknowledges views as a valid stepping stone — information hiding via projection
- [ ] Explains limitations: read-only, same database engine, still physically coupled
- [ ] Insists views are not a permanent solution — they should lead to proper schema decomposition
- [ ] Notes that published views must be treated as service contracts (maintained like APIs)
- [ ] Recommends a timeline: views now for immediate decoupling, service APIs within 6 months

### Red Flags
- Accepting views as the permanent architecture
- Rejecting views entirely without acknowledging their value as a transition tool
- Not treating views as contracts that must be maintained

### Reference Answer
Database views are a legitimate stepping stone but not a destination. They provide immediate value: information hiding via projection (expose only what consumers need), allowing internal schema to evolve behind the view. But they are limited: read-only, tied to one database engine, and still physically coupled — if the database goes down, all consumers fail. My position: use views now to formalize what external services can see, treating each published view as a contract. Simultaneously plan for proper decomposition — a wrapping service or full schema split — within 6 months. Set a review date. Views that become permanent accumulate technical debt because they create a false sense of separation while maintaining physical coupling.

---

## Q10: You are designing a saga for an order fulfillment process: Reserve Inventory → Process Payment → Ship Order. The shipping step fails 2% of the time due to carrier API issues. How do you design this saga to minimize compensation complexity?

### Key Points (self-grade checklist)
- [ ] Applies the reordering principle: place steps most likely to fail earlier in the saga
- [ ] Since shipping fails most often (2%), move it earlier — or at least check carrier availability before payment
- [ ] Describes compensating actions for each step if a later step fails
- [ ] Discusses orchestrated vs. choreographed implementation and recommends orchestrated for within-team flows
- [ ] Notes that compensation is not always a perfect rollback — some actions have real-world consequences

### Red Flags
- Not considering reordering steps to minimize compensations
- Implementing compensation as "just undo everything" without considering business implications
- Using 2PC instead of sagas

### Reference Answer
Newman's reordering tip: place steps most likely to fail earlier in the saga to minimize compensating actions. Since shipping fails 2% of the time (vs. payment at maybe 0.5%), I would restructure: Step 1: Reserve Inventory. Step 2: Validate shipping availability with carrier (can we ship to this address?). Step 3: Process Payment. Step 4: Confirm Shipment. By validating shipping before taking payment, we avoid the most common compensation (refunding payment when shipping fails). Each step has a compensating action: release inventory, void carrier reservation, refund payment. I would use an orchestrated saga here (single team owns order fulfillment) so the complete flow is visible in one place and easier to debug.

---
