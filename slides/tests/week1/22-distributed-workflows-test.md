# Test — Managing Distributed Workflows

> Source: *Software Architecture: The Hard Parts*, Ch. 11 — "Managing Distributed Workflows"
> Questions: 10 scenario-based

---

## Q1: Your team is building an order fulfillment workflow that spans Inventory, Payment, Shipping, and Notification services. A senior developer proposes using choreography because "it's more resilient." The workflow has 6 steps with complex error handling (partial refunds, re-stocking, notification retries). How do you evaluate their proposal?

### Key Points (self-grade checklist)
- [ ] Identifies that 6 steps with complex error handling is a strong signal for orchestration, not choreography
- [ ] Explains that choreography complexity grows exponentially with step count — each service must know about failures from multiple others
- [ ] Acknowledges the developer's valid point about resilience (no single point of failure) but contextualizes it
- [ ] Discusses the debugging nightmare: correlating events across 6 services to trace one order
- [ ] Proposes orchestration with HA/clustering to address the resilience concern

### Red Flags
- Accepting the proposal without analyzing the complexity implications
- Dismissing choreography entirely without acknowledging its genuine strengths
- Not connecting the choice to operational reality (debugging, monitoring, on-call experience)

### Reference Answer
With 6 steps and complex error handling, choreography would create exponential complexity — each service must independently understand failure scenarios from multiple upstream services. The developer is right that orchestration introduces a single point of failure, but that is a solvable problem (HA clustering, durable state persistence). The unsolvable problems with choreography at this scale are: no single place to answer "where is order #12345?", no centralized compensation logic, and debugging requires correlating events across 6 services. I would choose orchestration with a durable Saga Execution Coordinator, deployed in HA mode. The trade-off of a central coordinator is worth the operational clarity it provides for a 6-step workflow with partial failure handling.

---

## Q2: You're running an orchestrated order workflow. The orchestrator crashes mid-saga — after Payment was charged but before Shipping was triggered. It restarts 30 seconds later. Walk me through what should happen and what design decisions make this recovery possible.

### Key Points (self-grade checklist)
- [ ] States that the orchestrator must persist saga state to a durable store (database, not in-memory)
- [ ] Explains crash recovery: on restart, the orchestrator reads all incomplete sagas and resumes from their last persisted state
- [ ] Discusses idempotency: the orchestrator might re-send the "charge payment" command on recovery, so Payment Service must handle duplicates
- [ ] Mentions the state machine: current_state = "PaymentCharged" tells the orchestrator to proceed to Shipping
- [ ] Addresses the 30-second gap: no data loss if state was persisted before the crash

### Red Flags
- Assuming in-memory state is sufficient for an orchestrator
- Not addressing the duplicate command problem (what if the orchestrator retries a command that already succeeded?)
- Suggesting manual intervention as the primary recovery mechanism

### Reference Answer
This scenario is exactly why orchestrator state must be persisted to a durable database. The saga row should show current_state = "PaymentCharged" (persisted before the crash). On restart, the orchestrator queries for all sagas in non-terminal states and resumes: it sees this saga at "PaymentCharged" and sends the "ScheduleShipment" command to Shipping. Key design decisions enabling this: (1) state transitions are atomic DB writes, (2) each saga has a unique ID, (3) participants are idempotent — if the orchestrator accidentally re-sends "ChargePayment" (because it crashed before persisting the response), Payment Service recognizes the duplicate and returns success without double-charging. The 30-second delay means a slightly slower order, but no data loss or inconsistency.

---

## Q3: Your company has a choreographed event-driven workflow for user onboarding: Account Service creates the account, Profile Service sets up the profile, Email Service sends the welcome email, and Analytics Service tracks the signup. A bug report says some users have accounts but never received their welcome email. How do you diagnose this in a choreographed system?

### Key Points (self-grade checklist)
- [ ] Identifies the core debugging challenge: no centralized state to query — must correlate events across services
- [ ] Proposes distributed tracing with correlation IDs as the primary diagnostic tool
- [ ] Lists possible failure points: Email Service didn't receive the event, received but failed to process, event bus lost the message
- [ ] Discusses the lack of built-in timeout detection in choreography — nobody is tracking "this onboarding is incomplete"
- [ ] Connects this to the disadvantage of choreography: distributed state makes debugging hard

### Red Flags
- Not acknowledging that this is fundamentally harder to debug than an orchestrated system
- Suggesting "just check the logs" without a structured approach using correlation IDs
- Not considering message broker issues (dead-letter queue, dropped messages, consumer lag)

### Reference Answer
In a choreographed system, there is no single place to ask "which users have incomplete onboarding." I would start by checking the distributed trace for affected users using a correlation ID (if one exists — if not, that is the first fix). The failure could be at multiple points: the event bus might have dropped the message, Email Service might not have subscribed to the right event, or Email Service received the event but crashed during processing. I would check the dead-letter queue for failed email events, check Email Service consumer lag, and verify the subscription topology. The deeper issue is that choreography has no built-in "stuck workflow" detection — I would recommend adding a reconciliation process that periodically compares Account Service records against Email Service send logs. Long-term, this kind of issue is a signal that the workflow has outgrown choreography.

---

## Q4: You're designing a payment processing workflow where regulations require that every transaction must eventually complete — it cannot simply be rolled back. If the final settlement step fails, the transaction must retry indefinitely until it succeeds. How does this requirement change your workflow design?

### Key Points (self-grade checklist)
- [ ] Identifies this as a forward recovery requirement (as opposed to the default backward recovery)
- [ ] Discusses retry policies: exponential backoff, maximum retry intervals, dead-letter queues for persistent failures
- [ ] Mentions the need for alerting/monitoring when retries exceed expected bounds
- [ ] Explains that forward recovery means no compensating transactions are needed (or even allowed)
- [ ] Notes that idempotency of the settlement step is critical since it will be retried many times

### Red Flags
- Proposing standard backward recovery (compensate and fail) for a "must complete" requirement
- Not addressing what happens when retries are exhausted (alerting, manual intervention queue)
- Ignoring idempotency — a settlement that retries without idempotency could double-charge

### Reference Answer
This is a textbook forward recovery scenario. The workflow state machine must not have a "Failed" terminal state for the settlement step — instead, it loops on retry with exponential backoff. Design requirements: (1) the settlement step must be idempotent (settlement-id based deduplication), (2) retry policy with escalating backoff (1s, 5s, 30s, 5min, 30min), (3) after N retries, route to a dead-letter queue with alerts to operations team, (4) monitoring dashboard showing retry counts and stuck settlements. The orchestrator needs a "RetryingSettlement" state with a retry_count and next_retry_at timestamp. I would also implement a circuit breaker to the settlement provider — if they are fully down, back off and alert rather than hammering their API. The key trade-off: forward recovery is more complex (retry policies, DLQ, alerting) but the business requires eventual completion.

---

## Q5: Your team wants to add a Loyalty Points step to an existing 4-step orchestrated order workflow. The Loyalty Service is owned by a different team that deploys independently and prefers event-driven communication. How do you integrate this without disrupting the existing workflow?

### Key Points (self-grade checklist)
- [ ] Proposes the hybrid pattern: orchestrator continues driving the core flow via commands, Loyalty subscribes to an event
- [ ] Distinguishes between steps that are part of the critical path (orchestrated) and extensions that are not (event-driven)
- [ ] Explains that loyalty points are likely non-critical — the order should succeed even if loyalty fails
- [ ] Discusses the "Saga Orchestrator with Event Notifications" pattern
- [ ] Addresses team autonomy: the Loyalty team can subscribe without the orchestrator team modifying their code

### Red Flags
- Forcing the Loyalty team to accept synchronous commands from the orchestrator (ignoring their autonomy)
- Adding Loyalty as a critical-path step that can block or fail the entire order
- Not considering whether this step should be compensable or fire-and-forget

### Reference Answer
This is the perfect use case for the hybrid pattern — "Saga Orchestrator with Event Notifications." The orchestrator continues to drive the critical path (Inventory, Payment, Shipping) via commands. At the appropriate point (after payment succeeds), the orchestrator or Payment Service emits a "PaymentCharged" domain event. The Loyalty Service subscribes to this event independently and awards points. This approach respects both architectures: the core flow remains orchestrated (visible, debuggable), and the Loyalty extension is event-driven (team autonomy, independent deployment). Loyalty is explicitly non-critical — if it fails, the order still completes. The Loyalty team owns their subscription and retry logic. No modification to the orchestrator is needed, which is the ideal extensibility property of the hybrid pattern.

---

## Q6: You're inheriting a system where the workflow state is not modeled as a state machine — instead, it's a series of if/else checks scattered across the orchestrator code. Orders are getting "stuck" in unknown states and nobody can diagnose why. How do you stabilize this and what would you refactor toward?

### Key Points (self-grade checklist)
- [ ] Identifies the root cause: implicit state rather than explicit state machine means invalid/unrepresentable states can occur
- [ ] Proposes refactoring to an explicit finite state machine with defined states, transitions, and terminal states
- [ ] Discusses adding a `current_state` column and `last_updated` timestamp to detect stuck workflows
- [ ] Mentions timeout detection: a cron job that identifies workflows stuck in non-terminal states beyond expected duration
- [ ] Recommends modeling all valid transitions and rejecting invalid ones defensively

### Red Flags
- Adding more if/else checks rather than refactoring to a state machine
- Not addressing the immediate operational problem (stuck orders need manual resolution before refactoring)
- Suggesting a rewrite without a migration path from current state to new model

### Reference Answer
The immediate problem is stuck orders: I would first build a query to find all orders in non-terminal states with last_updated older than the expected workflow duration, and create an operations runbook to manually advance or compensate them. For the refactor: replace the scattered if/else logic with an explicit state machine. Define every valid state (PENDING, RESERVING_INVENTORY, INVENTORY_RESERVED, CHARGING_PAYMENT, etc.), every valid transition, and every timeout threshold. Store current_state and last_updated in the workflow table. The state machine rejects invalid transitions defensively — if code tries to move from PENDING to COMPLETED, it throws rather than silently corrupting state. Add a timeout monitor that compensates stuck workflows. This makes the system diagnosable: "Order #123 is in state CHARGING_PAYMENT since 5 minutes ago — that exceeds the 30-second threshold, triggering compensation."

---

## Q7: Leadership asks you: "Should we use orchestration or choreography for our new platform?" The platform will have 15+ services across 4 business domains, with 6 teams. How do you structure your answer?

### Key Points (self-grade checklist)
- [ ] Does NOT give a single answer for the entire platform — recognizes this is not a binary choice
- [ ] Proposes the hybrid: orchestration across domain boundaries, choreography within domains
- [ ] Connects to team structure: 6 teams across 4 domains means cross-domain coordination needs visibility
- [ ] Explains that within-domain choreography preserves team autonomy
- [ ] Frames the answer in terms leadership cares about: operational visibility, debugging cost, team velocity

### Red Flags
- Giving a blanket "orchestration everywhere" or "choreography everywhere" answer
- Not considering the organizational structure (6 teams, 4 domains) in the architectural decision
- Framing the answer purely in technical terms without connecting to business impact

### Reference Answer
This is not an either/or decision for a platform of this size. I would recommend a hybrid: orchestrate across domain boundaries, choreograph within domains. Cross-domain workflows (e.g., Order fulfillment spanning Inventory, Payment, and Shipping domains) need an orchestrator for visibility — when an order fails, operations needs one place to look. Within each domain (e.g., the Fulfillment domain's internal workflow of warehouse → packing → shipping), the owning team choreographs via events for autonomy and independent deployability. This maps to your org structure: cross-team coordination benefits from centralized control; intra-team work benefits from decentralized freedom. The trade-off is maintaining orchestrators at domain boundaries, but you get clear accountability and debuggability where it matters most — at the seams between teams.

---

## Q8: You have a choreographed 3-step workflow (Order → Inventory → Payment). A new requirement says you need to track the state of each order and show a real-time status page to customers. In choreography, how do you provide workflow visibility without adding an orchestrator?

### Key Points (self-grade checklist)
- [ ] Proposes event sourcing or an event log that can reconstruct workflow state
- [ ] Discusses a "workflow status" read model that subscribes to all relevant events and builds a composite view
- [ ] Acknowledges this adds the complexity of a "shadow orchestrator" — a service tracking state without directing it
- [ ] Mentions correlation IDs as essential for grouping events into workflow instances
- [ ] Discusses at what point this complexity signals you should just add an orchestrator

### Red Flags
- Saying "you can't do this with choreography" without exploring solutions
- Proposing that each service expose its own status API and the UI calls all three (fragile, no composite view)
- Not recognizing that a status tracking service is functionally close to an orchestrator without the directing capability

### Reference Answer
In choreography, workflow state is reconstructed from events. I would build a dedicated Order Status Service that subscribes to all workflow-relevant events (OrderPlaced, InventoryReserved, PaymentCharged) and maintains a composite read model showing current state per order. This service does not direct the workflow — it only observes. It needs correlation IDs to group events by order. For the customer-facing status page, it exposes a simple API: "Order #123 is in state PaymentCharged." The caveat: this is essentially a "read-only orchestrator" and adds significant complexity. If the workflow grows beyond 3 steps or error handling becomes complex, I would argue this is a signal to adopt true orchestration — you are already paying the cost of centralized state tracking without getting the benefit of centralized error handling.

---

## Q9: Your orchestrator calls Inventory Service to reserve stock, but the response never comes back — the call times out after 30 seconds. You don't know whether the reservation succeeded or failed. What does your orchestrator do, and what design principles prevent data corruption here?

### Key Points (self-grade checklist)
- [ ] Identifies the fundamental ambiguity: timeout means unknown state, not failure
- [ ] Proposes idempotent retry with the same reservation ID — if it already succeeded, Inventory returns the existing reservation
- [ ] Discusses the orchestrator's timeout handling: transition to a "RESERVATION_UNCERTAIN" state, retry with backoff
- [ ] Mentions that after max retries, the orchestrator may need to query Inventory's state or trigger compensation
- [ ] Emphasizes that idempotency on the participant side is what makes retry safe

### Red Flags
- Treating timeout as failure and immediately compensating (the reservation might have succeeded — you would lose stock)
- Treating timeout as success and proceeding (the reservation might have failed — you would oversell)
- Not mentioning idempotency as the key design principle that makes retries safe

### Reference Answer
Timeout is the hardest failure mode because the state is unknown — the reservation might have succeeded (response lost) or failed (service crashed). The orchestrator must NOT treat this as definitive success or failure. Instead: (1) the orchestrator retries with the same reservation-id (idempotent key), (2) Inventory Service checks "does reservation X exist?" — if yes, returns success without re-reserving; if no, processes the reservation normally. This idempotent design makes retries safe regardless of what happened. The orchestrator state machine should have a "RESERVING_INVENTORY" state with a retry count and exponential backoff. After N retries (e.g., 3), the orchestrator can query Inventory's reservation status directly, and if still unknown, fall back to compensation. The key principle: idempotent participants make retry the universal recovery strategy for ambiguous failures.

---

## Q10: You're migrating a monolithic order processing system to microservices. In the monolith, "place order" is one database transaction that atomically creates the order, reserves inventory, charges payment, and sends a confirmation. How do you explain to stakeholders that this atomicity is lost in the new architecture, and what do you gain in exchange?

### Key Points (self-grade checklist)
- [ ] Honestly explains that distributed systems cannot provide the same atomic guarantees (no distributed ACID at scale)
- [ ] Describes the saga pattern as the replacement: local ACID per step, eventual consistency globally
- [ ] Frames the trade-off clearly: you lose instant consistency but gain independent scalability, fault isolation, and team autonomy
- [ ] Addresses stakeholder concern about "partial orders" — compensating transactions ensure the system reaches a consistent end state
- [ ] Uses business language: "Orders will always end up either fully completed or fully cancelled — but there is a brief window where they are in-progress"

### Red Flags
- Claiming the new system will have the same guarantees as the monolith (it won't — be honest)
- Being overly technical about CAP theorem without translating to business impact
- Not explaining what they GAIN — just listing what they lose

### Reference Answer
I would be direct: in the monolith, "place order" is atomic — it either fully succeeds or fully rolls back, instantly. In microservices, we replace that with a saga — a sequence of steps that each commit independently. There IS a brief window (seconds) where an order is partially processed. However, the system guarantees eventual consistency: every order will reach either "Completed" or "Fully Cancelled," never stuck in between. What you gain: if Payment Service is slow, Inventory and Shipping still work (fault isolation). Each team can deploy independently without coordinating releases. Each service scales independently — during peak, we can scale Payment without scaling everything else. The trade-off is worth it because your current monolith cannot scale to next year's volume, and a deploy takes 4 hours of coordination. I would use concrete numbers to make the case.

---
