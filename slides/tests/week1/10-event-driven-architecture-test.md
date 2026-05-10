# Test — Event-Driven Architecture (EDA)

> Source: *Fundamentals of Software Architecture*, Ch. 14
> Questions: 10 scenario-based

---

## Q1: A developer proposes using events for communication between services but names them "PaymentRequired" and "InventoryReservationNeeded." You push back on the naming. Why?

### Key Points (self-grade checklist)
- [ ] These are disguised commands (imperative: "do this"), not events (past tense: "this happened")
- [ ] True events (PaymentReceived, InventoryReserved) don't expect a specific consumer to act — they announce a fact
- [ ] Commands (PaymentRequired, InventoryReservationNeeded) expect a specific service to comply — creating tight coupling
- [ ] Using command-style naming over event infrastructure gives you synchronous coupling hiding behind async transport
- [ ] Correct naming: "OrderPlaced" (fact), not "ProcessOrder" (command). Consumers independently decide how to react

### Red Flags
- Not recognizing the semantic difference between events and commands
- Thinking naming is cosmetic rather than an indicator of coupling design
- Not explaining how command-style "events" create hidden coupling

### Reference Answer
Those names reveal disguised commands, not events. "PaymentRequired" implies a specific consumer must act — it's a command in event clothing. True events state facts in past tense: "OrderPlaced," "InventoryChecked," "PaymentReceived." The difference matters architecturally: with events, producers don't know or care who listens. With commands, the producer expects a specific service to comply — you've just built synchronous coupling over async infrastructure, getting the complexity of both without the decoupling benefit of either. Rename to: "OrderPlaced" (fact that happened), and let the Payment service independently decide to initiate payment processing. Now you can add a LoyaltyPoints service that also reacts to "OrderPlaced" without modifying the producer.

---

## Q2: You're designing an order processing system. The flow is: validate order, reserve inventory, charge payment, schedule shipping. Should you use broker or mediator topology? Walk through the trade-offs.

### Key Points (self-grade checklist)
- [ ] This is an ordered, multi-step workflow with dependencies (charge only after inventory is confirmed) — mediator fits better
- [ ] Broker would require each service to know "what comes next" — distributing orchestration logic
- [ ] Mediator provides: centralized error handling (if payment fails, release inventory), clear workflow state, orderly execution
- [ ] Mediator risk: SPOF, bottleneck, coupling to all participants
- [ ] Possible hybrid: mediator for the happy path, events for side-effects (email, analytics) that don't need coordination

### Red Flags
- Choosing broker for a workflow with strict ordering requirements
- Choosing mediator without acknowledging its SPOF and coupling risks
- Not considering a hybrid approach

### Reference Answer
Mediator topology for the core workflow. The order depends on each step succeeding before the next: you must confirm inventory before charging, must confirm payment before scheduling shipping. With broker topology, who enforces this ordering? Each service would need to know about the next step, distributing orchestration logic everywhere. A mediator makes the workflow explicit: it sends "reserve inventory" → waits for confirmation → sends "charge payment" → waits → sends "schedule shipping." If payment fails, the mediator knows to emit "release inventory reservation" — centralized compensation logic. However: for side-effects that don't participate in the workflow (send confirmation email, update analytics, trigger fraud scoring), use broker topology — these consumers independently react to "OrderCompleted" events without needing coordination. Hybrid: mediator orchestrates the critical path; broker distributes notifications.

---

## Q3: Your event-driven system is experiencing a bug where an order was charged twice. The team can't reproduce it locally. Diagnose the likely cause and explain what architectural safeguards should have been in place.

### Key Points (self-grade checklist)
- [ ] Most likely cause: at-least-once delivery + lack of idempotency — the payment event was delivered twice and processed both times
- [ ] Safeguard 1: idempotency keys — consumer checks "have I already processed event with ID X?" before acting
- [ ] Safeguard 2: correlation IDs for end-to-end tracing — enables tracking the full lifecycle of Order 123
- [ ] Safeguard 3: distributed tracing (Jaeger/Zipkin) — would show the duplicate processing visually
- [ ] The difficulty of debugging is the 2-star testability score in action — async systems fail in subtle, delayed ways

### Red Flags
- Blaming "message queue bug" rather than recognizing at-least-once delivery as expected behavior
- Not knowing what idempotency keys are or why they're needed in event-driven systems
- Not connecting this to the broader testability/debuggability challenges of EDA

### Reference Answer
Almost certainly at-least-once delivery without idempotent consumers. Most message brokers guarantee at-least-once delivery (messages may be delivered more than once) but NOT exactly-once. If the payment consumer processed the "ChargeCard" command, charged the card, but crashed before acknowledging the message, the broker redelivers it and the consumer charges again. The fix: every consumer must be idempotent — check "have I processed event ID abc-123?" before executing side effects. Implementation: store processed event IDs in a database table, check before processing, use database transactions to make check-and-process atomic. Additionally, correlation IDs (Order-123 tagged on every event) with distributed tracing would have made this visible immediately — you'd see two processing spans for the same event. This is why EDA scores 2-star on testability: these bugs are invisible in local testing and only appear under production conditions.

---

## Q4: Your broker-topology system has 5 consumers reacting to "OrderPlaced." One consumer (Fraud Detection) is slow, causing a growing backlog. What's the impact on other consumers, and how do you address it?

### Key Points (self-grade checklist)
- [ ] In a properly designed broker topology, slow consumers don't block other consumers — they have independent consumer offsets/queues
- [ ] If using Kafka: each consumer group has its own offset — Fraud Detection's lag doesn't affect Email or Inventory
- [ ] If using a single queue with competing consumers: this IS a problem (one slow consumer blocks the queue)
- [ ] Solution: ensure each consumer has its own subscription/consumer group (fan-out, not competing consumers)
- [ ] For the slow consumer itself: scale it horizontally (more instances), or add backpressure alerts to detect lag early

### Red Flags
- Saying "the slow consumer blocks all other consumers" without distinguishing queue models
- Not knowing the difference between fan-out (independent subscriptions) and competing consumers (shared queue)
- Proposing to speed up the slow consumer without addressing the architectural isolation question

### Reference Answer
In a properly designed broker topology with fan-out (each consumer has its own subscription or consumer group), the slow Fraud Detection consumer doesn't impact others at all. Email, Inventory, and Analytics each read at their own pace from their own offset — they're completely independent. If they ARE impacting each other, the architecture is wrong: you're using competing consumers on a single queue instead of fan-out topics. Fix the topology: each consumer gets its own subscription. For Fraud Detection's backlog specifically: (1) scale it horizontally (more instances, each processing a partition), (2) set consumer lag alerts so you know when it's falling behind, (3) consider whether fraud detection needs to be real-time (blocking order flow) or can be near-real-time (processing its backlog at its own pace, flagging orders retroactively).

---

## Q5: A PM asks for a new feature: "When a customer places an order, show them a confirmation with their loyalty points updated in real-time." Your event-driven system uses eventual consistency. How do you handle this user-facing requirement?

### Key Points (self-grade checklist)
- [ ] The challenge: loyalty points are calculated by a consumer that processes asynchronously — there's a consistency window
- [ ] Option 1: synchronous query to loyalty service at confirmation time (request/reply pattern with correlation ID)
- [ ] Option 2: optimistic UI — calculate expected points client-side and display, async reconciliation in background
- [ ] Option 3: hybrid — order confirmation is synchronous (core path), loyalty points update streams in via websocket moments later
- [ ] The "when not to use" scenario: if immediate synchronous response is required, pure async adds unwanted complexity

### Red Flags
- Promising "real-time" consistency in an eventually consistent system without acknowledging the trade-off
- Not offering practical patterns to bridge the gap (optimistic UI, hybrid sync/async)
- Suggesting a full architectural change to synchronous for one feature

### Reference Answer
This is the tension between event-driven's eventual consistency and user expectations of immediacy. Options: (1) Request-reply pattern — the Order service, after emitting "OrderPlaced," synchronously queries the Loyalty service for the updated points (using a correlation ID). This couples Order to Loyalty for this flow but gives immediate response. (2) Optimistic UI — calculate the expected points client-side ("you'll earn approximately 150 points") and show immediately, then reconcile when the Loyalty consumer's result arrives. (3) Progressive disclosure — confirm the order immediately, then stream the loyalty update via websocket 1-2 seconds later (the UI shows a loading spinner for points). My recommendation: option 3 for most cases. It preserves the decoupling of event-driven while giving the user a near-real-time experience. Reserve option 1 for cases where the exact points value affects the user's purchase decision.

---

## Q6: You're implementing error handling for a saga (distributed transaction) across 4 services. Service 3 fails after services 1 and 2 have already committed their local transactions. Walk through the compensation strategy.

### Key Points (self-grade checklist)
- [ ] Compensation = "reverse events" — emit events that undo the effects of steps 1 and 2
- [ ] Each service must implement a compensation action (e.g., "ReleaseInventory" undoes "ReserveInventory")
- [ ] Compensation is semantic reversal, not transactional rollback — you can't undo a sent email, only send an apology
- [ ] Idempotency keys on compensation events — what if the compensation event is delivered twice?
- [ ] The saga coordinator (or the failed service) initiates compensation by emitting the reverse events

### Red Flags
- Suggesting database rollback across services (impossible in distributed systems)
- Not recognizing that some operations can't be truly "undone" (sent emails, external API calls)
- Forgetting idempotency on compensation events

### Reference Answer
When Service 3 fails: the mediator (or the failed service itself in choreography) initiates compensation. It emits: "CompensateService2" (e.g., "ReleaseInventoryReservation") and "CompensateService1" (e.g., "RefundPayment"). Each service processes its compensation event: Service 2 releases the reserved inventory, Service 1 reverses the charge. Critical nuances: (1) compensation events must be idempotent — if delivered twice, the service doesn't double-reverse. (2) Some operations aren't perfectly reversible — you can't unsend a notification, only send a follow-up ("disregard the previous message"). (3) There's a window where the system is in an inconsistent state (inventory reserved but order failed) — the system must tolerate this temporary inconsistency. (4) Log everything — saga failures need complete audit trails for debugging and manual intervention when automated compensation fails.

---

## Q7: Your team wants to add a new consumer (Recommendations service) that reacts to "ProductViewed" and "OrderPlaced" events. In a well-designed EDA, what should this require — and what should it NOT require?

### Key Points (self-grade checklist)
- [ ] SHOULD require: subscribe to the existing topics/events — configuration change only
- [ ] SHOULD NOT require: any change to the producer (it doesn't know or care about consumers)
- [ ] SHOULD NOT require: any change to existing consumers (they're independent)
- [ ] SHOULD NOT require: any code changes to the event publishing logic
- [ ] This is the "open for extension, closed for modification" principle at the system level — EDA's key benefit

### Red Flags
- Saying the producer needs to be modified to send events to the new consumer
- Requiring changes to existing consumers
- Not recognizing this as the primary benefit of event-driven architecture

### Reference Answer
In a well-designed EDA, adding the Recommendations consumer should require: (1) subscribing to the existing "ProductViewed" and "OrderPlaced" topics — a new consumer group configuration. (2) Deploying the new service with its own processing logic. That's it. It should NOT require: changing the producer (it emits events without knowing who listens), changing any existing consumer (they're independent), modifying the event schema, or redeploying anything that already exists. This is EDA's killer feature — the open/closed principle at architecture scale. The "OrderPlaced" event was designed without knowing Recommendations would exist, but it works because events are facts, not instructions. If adding a consumer requires modifying a producer, you have commands disguised as events.

---

## Q8: An architect proposes moving your entire system to event-driven architecture. The team has no experience with async debugging, no distributed tracing, and no DLQ monitoring in place. What's your advice?

### Key Points (self-grade checklist)
- [ ] The "when not to use" criteria explicitly warns: teams without operational maturity for async debugging
- [ ] EDA scores 2-star on simplicity and testability — the team will face bugs they can't diagnose
- [ ] Advice: invest in observability FIRST (distributed tracing, DLQ monitoring, consumer lag alerts), THEN adopt EDA
- [ ] Consider gradual adoption: start with one asynchronous flow (notifications), build team capability, then expand
- [ ] Without observability, EDA failures are silent, delayed, and cascade across the system

### Red Flags
- Agreeing with wholesale adoption without considering team readiness
- Saying "we'll figure out observability later" (you'll spend months debugging without it)
- Not proposing a gradual adoption path that builds team capability incrementally

### Reference Answer
I'd block the proposal. Event-driven architecture without distributed tracing, DLQ monitoring, and async debugging skills is a recipe for an undebuggable system. EDA failures are fundamentally different from synchronous failures: they're delayed (an event sits in a queue for hours before failing), silent (no immediate exception — just a growing backlog), and cascade unpredictably (one stuck consumer causes downstream starvation). Without tooling to make these visible, the team will spend more time firefighting than building features. My advice: (1) Invest 2-3 months in observability infrastructure — deploy Jaeger/Zipkin, set up DLQ monitoring, implement consumer lag alerting. (2) Adopt EDA for one non-critical flow (email notifications) to build team muscle. (3) Only expand to critical flows once the team can confidently diagnose async issues. Tooling and culture before architecture.

---

## Q9: Your event-driven system uses Kafka. A developer asks "Should we use one big topic for all events, or one topic per event type?" What are the trade-offs and what do you recommend?

### Key Points (self-grade checklist)
- [ ] One big topic: simpler infrastructure, but consumers must filter irrelevant events, ordering is global (not per-entity)
- [ ] Per-event-type topics: consumers subscribe only to relevant events, but more topics to manage (100+ topics possible)
- [ ] A middle ground: per-domain topics (OrderEvents, PaymentEvents) — reasonable number, domain-aligned
- [ ] Partition key strategy matters more than topic count for ordering guarantees
- [ ] Consider consumer needs: if a consumer needs multiple event types from the same domain, per-domain topics reduce subscription complexity

### Red Flags
- Choosing one extreme without acknowledging the trade-offs
- Not mentioning partition keys and ordering as part of the topic design
- Ignoring operational cost of managing hundreds of topics

### Reference Answer
Neither extreme is ideal. One big topic means every consumer receives every event and must filter — wasted bandwidth and processing. Hundreds of per-type topics create operational overhead (monitoring, retention policies, permissions per topic). My recommendation: per-domain topics. An "OrderEvents" topic contains OrderPlaced, OrderUpdated, OrderCancelled, OrderShipped. Consumers interested in orders subscribe to one topic and filter by event type header. Consumers interested in payments subscribe to "PaymentEvents." This gives: manageable topic count (one per domain, 8-15 total), domain-aligned subscriptions, and ordering guarantees within a domain (partition by entity ID within the topic). The key insight: topic boundaries should match your domain boundaries, because consumers typically care about all events in a domain, not individual event types in isolation.

---

## Q10: You're evaluating EDA for a financial system that requires strong consistency (an account balance must never go negative). The team likes EDA's scalability but is worried about eventual consistency. How do you reconcile these requirements?

### Key Points (self-grade checklist)
- [ ] This is a "when not to use" case for pure EDA: strong consistency across components conflicts with async's eventual consistency
- [ ] Option 1: synchronous validation at the command boundary (check balance synchronously), async for downstream effects (notifications, audit)
- [ ] Option 2: event sourcing with synchronous command handling — the aggregate enforces the invariant before emitting the event
- [ ] Option 3: hybrid — the balance check is a synchronous call within the Payment service (local consistency), downstream processing is event-driven
- [ ] The key principle: strong consistency where invariants must hold (account balance), eventual consistency where it's acceptable (reporting, notifications)

### Red Flags
- Claiming EDA can provide strong consistency without acknowledging the fundamental tension
- Abandoning EDA entirely because of one consistency requirement
- Not proposing a hybrid approach that uses the right consistency model for each concern

### Reference Answer
You don't have to choose "all async" or "all sync." The architecture should use the right consistency model for each concern. For the account balance invariant: enforce it synchronously within the Payment service boundary. When a debit command arrives, the service checks the balance, rejects if insufficient, and only emits "DebitCompleted" after the local database transaction commits. This is local strong consistency — the invariant is protected. For everything downstream of that event (update the reporting database, send notifications, trigger fraud checks): use async event-driven processing with eventual consistency. The architecture becomes: synchronous command handling (enforcing invariants) followed by asynchronous event propagation (scaling and decoupling). EDA's scalability benefits apply to the event propagation; strong consistency applies to the command validation. This hybrid is how real financial systems work.

---
