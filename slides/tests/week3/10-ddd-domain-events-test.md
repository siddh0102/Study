# Test — DDD: Domain Events

> Source: *Domain-Driven Design Distilled* — Vaughn Vernon, Ch. 6-7
> Questions: 10 scenario-based

---

## Q1: A developer names an event "ProcessPayment" in your event-driven system. What is wrong with this, and how should it be named instead?

### Key Points (self-grade checklist)
- [ ] "ProcessPayment" is imperative (a command), not past tense (an event)
- [ ] Domain events represent facts that already happened — they are immutable records, not instructions
- [ ] Correct name: "PaymentProcessed" or "PaymentReceived" (past tense)
- [ ] A command says "do this" (can be rejected); an event says "this happened" (cannot be undone)
- [ ] The naming convention communicates semantic meaning: consumers react to facts, they do not execute instructions

### Red Flags
- Accepting imperative names for events
- Not distinguishing between commands and events semantically
- Not connecting naming to the Ubiquitous Language

### Reference Answer
"ProcessPayment" is a command (imperative mood), not a domain event. Commands instruct — they can be accepted or rejected. Events record facts — they already happened and are immutable. The correct name is "PaymentProcessed" or "PaymentReceived" (past tense, declarative). This matters beyond naming: consumers of "ProcessPayment" might think they are being asked to DO something, creating confusion about responsibility. "PaymentProcessed" clearly communicates: this already happened, react if you care. The naming convention also serves as a design smell detector — if you cannot name something in past tense with a domain noun, it is probably not a true domain event. "DatabaseUpdated" fails this test; "OrderShipped" passes.

---

## Q2: Your Order aggregate publishes an OrderPlaced event. Three different bounded contexts need to react: Billing (create invoice), Inventory (reserve stock), and Notifications (send email). The same domain event is consumed differently by each. Should you publish one event or three different ones?

### Key Points (self-grade checklist)
- [ ] Publish ONE domain event (OrderPlaced) — events represent what happened, not what should happen next
- [ ] Each consumer interprets the event according to its own bounded context's needs
- [ ] Publishing separate events per consumer creates coupling between the producer and consumers
- [ ] The producer should not know or care who is listening
- [ ] This is the power of event-driven architecture: producer decoupled from consumer logic

### Red Flags
- Publishing consumer-specific events (CreateInvoice, ReserveStock, SendEmail — these are commands, not events)
- Coupling the producer to knowledge of its consumers
- Not understanding the pub/sub decoupling benefit

### Reference Answer
Publish one event: OrderPlaced. It is a fact about what happened in the Order context — period. The Order context should not know or care that Billing, Inventory, and Notifications exist. Each consumer subscribes to OrderPlaced and interprets it according to their own context: Billing sees it and creates an invoice; Inventory sees it and reserves stock; Notifications sees it and sends an email. If tomorrow a fourth consumer (Analytics) subscribes, the Order context changes nothing. Publishing consumer-specific events (CreateInvoice, ReserveStock) would be commands, not events — and would couple the producer to its consumers, defeating the entire purpose of event-driven architecture.

---

## Q3: Your team is debating between "thin events" (just aggregate ID + event type) and "fat events" (full relevant data included). The system processes 10,000 orders/second. Inventory needs order details to reserve stock. What is your recommendation and why?

### Key Points (self-grade checklist)
- [ ] Thin events create temporal coupling: consumer must call back to the producer for details (producer must be available)
- [ ] Fat events create schema coupling: consumer depends on the event's data structure
- [ ] At 10,000/second, thin events would generate 10,000 callback requests — creating a thundering herd on the Order Service
- [ ] Recommends fat events (include relevant data) to avoid the callback storm and temporal coupling
- [ ] Pragmatic default: include enough data for the most common consumer to act without a callback

### Red Flags
- Recommending thin events at high throughput without considering the callback load
- Including the ENTIRE order model in the event (over-coupling)
- Not analyzing the specific consumer needs

### Reference Answer
At 10,000 orders/second, thin events would force Inventory to make 10,000 callback requests per second to the Order Service to get item details — creating severe temporal coupling and potentially overwhelming Order Service. I recommend fat events: include enough data for Inventory to act independently (order ID, line items with product IDs and quantities, timestamp). Do NOT include everything (customer address, payment details) — only what the most common consumers need. This eliminates temporal coupling (Inventory works even if Order Service is temporarily down) at the cost of schema coupling (Inventory depends on the event structure). At this throughput, reducing inter-service calls is critical. Version the event schema for backward compatibility.

---

## Q4: Your team has a domain event "PolicyIssued" that needs to leave the Policy bounded context and be consumed by the Billing context. What transformations are needed and why can you not just publish the internal domain event directly?

### Key Points (self-grade checklist)
- [ ] Internal domain events may contain implementation details (internal IDs, status codes, unstable field names)
- [ ] When crossing context boundaries, domain events become integration events — must be translated
- [ ] Need to: strip internal details, add context for external consumers, version the schema
- [ ] The integration event becomes a contract — cannot change without considering all consumers
- [ ] Translation may happen via an ACL, event gateway, or dedicated publishing layer

### Red Flags
- Publishing internal domain events directly across boundaries
- Not versioning integration events
- Not stripping internal implementation details

### Reference Answer
Internal domain events and cross-boundary integration events serve different purposes with different contracts. PolicyIssued internally might include internal status enum values, implementation-specific field names, or references to internal aggregate structures that are meaningless to Billing. When crossing the context boundary, you must: (1) Strip internal implementation details that consumers do not need and should not depend on. (2) Add context that was implicit internally but external consumers need (e.g., full customer name that the Policy context had in memory but did not include in its internal event). (3) Version the schema (policy.issued.v2) because once published, it is a contract. The translation layer (event gateway or ACL) converts the internal domain event into a stable, versioned integration event. This protects both sides: Policy can refactor internally without breaking Billing.

---

## Q5: A developer is implementing event publishing. They commit the aggregate change to the database, then publish the event to Kafka. In production, they discover that sometimes the database commit succeeds but the Kafka publish fails — leading to silent data loss. How do you fix this?

### Key Points (self-grade checklist)
- [ ] Identifies the dual-write problem: two separate operations (DB commit + Kafka publish) are not atomic
- [ ] Recommends the Outbox Pattern: write the event to an outbox table in the SAME database transaction as the domain change
- [ ] A separate process reads the outbox and publishes to Kafka — guaranteed at-least-once delivery
- [ ] This ensures: event is published if and only if the change was committed
- [ ] Alternative: use CDC on the outbox table (Debezium reads the outbox for you)

### Red Flags
- Suggesting "retry the Kafka publish" (does not guarantee delivery)
- Proposing distributed transactions between DB and Kafka
- Not identifying this as the classic dual-write problem

### Reference Answer
This is the dual-write problem — two independent systems (database and Kafka) cannot be made atomic without a coordination protocol. The fix is the Outbox Pattern: in the same database transaction that commits the aggregate change, write the domain event to an `outbox` table. A separate publisher process (or CDC connector like Debezium) reads the outbox table and publishes to Kafka. Because the event and the domain change share one transaction, either both are committed or neither is. The publisher retries until Kafka acknowledges receipt, guaranteeing at-least-once delivery. This eliminates the "commit succeeded but publish failed" scenario entirely. It is the standard solution for reliable event publishing in microservices.

---

## Q6: Your system uses domain events to keep Order and Inventory aggregates eventually consistent. A business stakeholder asks: "What happens if someone places an order and inventory runs out between the order and the stock reservation? Won't we oversell?" How do you explain and address this?

### Key Points (self-grade checklist)
- [ ] Acknowledges that eventual consistency means a brief window where overselling is theoretically possible
- [ ] Explains that this is how real-world commerce works (backorders exist, not every shelf check is real-time)
- [ ] The saga handles this: if ReserveStock fails, the compensating action cancels or backorders the order
- [ ] The business decides the acceptable window (seconds? minutes?) and the compensation policy
- [ ] Alternative: if zero overselling is required, inventory check must be part of order placement (larger aggregate or synchronous call)

### Red Flags
- Dismissing the concern as "impossible" without explaining the mechanism
- Immediately proposing to merge Order and Inventory into one aggregate (over-reaction)
- Not discussing business-acceptable compensation strategies

### Reference Answer
Eventual consistency means there IS a brief window where an order could be accepted for out-of-stock items. This is actually how physical retail works — you can put an item in your cart, but by checkout someone else may have taken the last one. The saga handles it: OrderPlaced triggers ReserveStock. If stock is insufficient, the Inventory aggregate publishes StockReservationFailed, which triggers the compensation: notify the customer, offer alternatives, or backorder. The business decides: "Is a 500ms window of potential overselling acceptable if we notify customers within 2 seconds?" Usually yes — Amazon, every e-commerce platform, operates this way. If truly zero overselling is required (like concert tickets), the stock check must be synchronous within the order placement command — trading availability for consistency.

---

## Q7: You are designing the event payload for an OrderPlaced event. The marketing team wants full customer demographic data included. The privacy team says PII should not be in event payloads. How do you resolve this?

### Key Points (self-grade checklist)
- [ ] Agrees with the privacy team: PII should not flow freely through event infrastructure
- [ ] Include a customer ID (reference) rather than full demographics — marketing can look up what they need
- [ ] If marketing needs data for real-time processing, consider encrypted/tokenized PII or a purpose-built feed
- [ ] Event payloads should contain what is needed to ACT, not everything known about the entities
- [ ] This is also a schema coupling issue: including demographics means the event schema changes when customer model changes

### Red Flags
- Including full PII in the event because "it is convenient"
- Making events so thin that every consumer must make callbacks (temporal coupling)
- Not considering privacy/compliance implications of event payload design

### Reference Answer
PII should not propagate through event infrastructure — it creates compliance risk (GDPR right-to-deletion becomes impossibly complex when customer data lives in Kafka forever) and schema coupling. Include a `customerId` reference in OrderPlaced, not demographic data. Marketing subscribes to the event, uses the customer ID to query the Customer Service for demographics they are authorized to access — through a proper API with access controls, audit logging, and data retention policies. If real-time processing requires demographics without callback latency, consider a purpose-built enrichment step: a stream processor that joins OrderPlaced events with authorized customer data from a read model, producing an enriched internal event with appropriate access controls.

---

## Q8: An architect proposes using Event Sourcing for ALL services in your microservices platform. They argue: "If domain events are the foundation of our architecture, we should go all-in." Evaluate this proposal.

### Key Points (self-grade checklist)
- [ ] Distinguishes between using domain events (communication pattern) and Event Sourcing (persistence pattern)
- [ ] Event Sourcing means events ARE the persistence model — state = replay of all events. Much more complex operationally.
- [ ] Not all services benefit: CRUD-heavy services, simple data stores gain nothing from event sourcing
- [ ] Event Sourcing is best for: complex domain logic, audit requirements, temporal queries (Core domains)
- [ ] Apply it selectively where the benefits (full audit, temporal queries, replay) justify the complexity

### Red Flags
- Agreeing to event source everything without analyzing per-service needs
- Conflating domain events (communication) with Event Sourcing (persistence)
- Not acknowledging the operational complexity of event-sourced systems

### Reference Answer
Domain events as communication (between aggregates and services) and Event Sourcing as persistence (events ARE the data store) are different things with different trade-offs. Using domain events everywhere: good idea, enables loose coupling and eventual consistency. Event Sourcing everywhere: almost certainly over-engineering. Event Sourcing adds complexity: no simple queries (need projections/read models), no updates (append-only), schema evolution is hard, and operational tooling is less mature. Apply it where it pays off: Core domain services with complex state machines, audit requirements (regulatory), or need for temporal queries ("what was the account state last Tuesday?"). For simple CRUD services (user profiles, feature flags, reference data), traditional persistence is simpler and sufficient. The architecture should be heterogeneous — use the right persistence pattern per service.

---

## Q9: Your team is implementing the Command → Aggregate → Event pattern. The flow is: `PlaceOrder` command → `Order` aggregate → `OrderPlaced` event. But the developer has the event being created BEFORE the aggregate validates the command. What is wrong with this and what is the correct ordering?

### Key Points (self-grade checklist)
- [ ] Events represent facts that HAPPENED — they must only be created AFTER successful validation and state change
- [ ] If the event is created before validation, it might describe something that never actually occurred
- [ ] Correct ordering: command received → aggregate validates → state changes → event created → event published
- [ ] The event is the RESULT of a successful command, not an optimistic prediction
- [ ] If validation fails, no event should exist — the command was rejected

### Red Flags
- Accepting pre-validation event creation
- Not distinguishing between event creation and event publishing
- Publishing events for failed commands

### Reference Answer
The ordering is critically wrong. A domain event is a record of something that HAPPENED — a historical fact. Creating it before validation means you might publish a fact that did not occur (the command was rejected). Correct ordering: (1) Receive PlaceOrder command. (2) Order aggregate loads its current state. (3) Aggregate validates the command against business rules (sufficient credit, valid items, etc.). (4) If validation PASSES: state transitions, event is created (past tense: OrderPlaced). (5) Event + state change are committed in one transaction (outbox pattern). If validation FAILS: no state change, no event, return error to caller. The event is the output of a successful state transition, never an optimistic assumption about a transition that has not been validated.

---

## Q10: You are building a notification system that reacts to domain events from 5 different bounded contexts (Orders, Payments, Shipping, Returns, Customer). Each context publishes events in their own schema format. How do you design the Notification service's event consumption without coupling it to all 5 internal models?

### Key Points (self-grade checklist)
- [ ] Each upstream context should publish versioned integration events (not raw internal domain events)
- [ ] The Notification service consumes integration events through its own ACL that translates into notification-domain concepts
- [ ] Maps events to notification concepts: who to notify, what channel, what template — not order/payment/shipping details
- [ ] Decouples via a thin event translation layer per upstream context
- [ ] If upstream events change, only the ACL needs updating — not the notification logic

### Red Flags
- Having the Notification service understand the internal models of all 5 contexts
- Tightly coupling notification templates to event payload structures
- Not using any translation layer

### Reference Answer
The Notification service should not understand Order internals, Payment internals, etc. Design: each upstream context publishes versioned integration events (OrderPlaced.v2, PaymentFailed.v1). The Notification service has a thin ACL per upstream context that translates each event into its own domain concept: `NotificationRequest(recipient, channel, template, parameters)`. The ACL for Orders knows that OrderPlaced means "send confirmation email to customer with order details." The ACL for Payments knows that PaymentFailed means "send retry prompt via SMS." The core notification logic only understands its own domain: recipients, channels, templates, delivery tracking. When an upstream context changes their event schema (v2 → v3), only the corresponding ACL translator is updated — notification logic is untouched. This keeps the Notification service independent of all 5 upstream domains.

---
