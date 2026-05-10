# Test — Transactional Sagas (Deep Dive)

> Source: *Software Architecture: The Hard Parts*, Ch. 12 — "Transactional Sagas"
> Questions: 10 scenario-based

---

## Q1: You're building a saga for a travel booking system: Reserve Flight → Reserve Hotel → Charge Payment → Send Confirmation Email. The email step cannot be undone once sent. A developer places the email step third (before payment). What's wrong with this ordering and how do you fix it?

### Key Points (self-grade checklist)
- [ ] Identifies that non-compensable steps must be placed LAST in the saga sequence
- [ ] Explains the consequence: if Payment (step 4) fails after Email (step 3), you cannot undo the email — customer received a confirmation for a booking that won't happen
- [ ] Provides the correct ordering: Flight → Hotel → Payment → Email (non-compensable step last)
- [ ] Explains the general principle: arrange steps so compensation never needs to reach a non-compensable step
- [ ] Discusses alternatives if email MUST happen earlier: send a "pending" email first, then a "confirmed" email after payment

### Red Flags
- Not recognizing that email sending is non-compensable
- Suggesting "just send a cancellation email" without acknowledging this is an imperfect compensation
- Not articulating the general ordering principle for non-compensable steps

### Reference Answer
Placing the email step before payment violates a fundamental saga rule: non-compensable steps must be last. If payment fails after the email is sent, you cannot unsend the email — the customer has a confirmation for a booking that will be cancelled. The correct ordering is: Reserve Flight → Reserve Hotel → Charge Payment → Send Confirmation Email. This way, if any earlier step fails, compensation unwinds without ever reaching the email step. If business requirements force communication earlier (e.g., "tell the customer we're processing"), send a preliminary "Your booking is being processed" message that does not confirm the booking, and send the true confirmation only at the end.

---

## Q2: Your orchestrated saga for order processing occasionally produces duplicate payments. Investigation shows the SEC (Saga Execution Coordinator) sometimes crashes after sending the "ChargePayment" command but before persisting the response. On restart, it re-sends the command. How do you fix this without changing the SEC's crash recovery behavior?

### Key Points (self-grade checklist)
- [ ] Identifies the root cause: the SEC correctly retries on crash recovery, but Payment Service is not idempotent
- [ ] Proposes idempotency on the participant side: Payment Service should accept a payment-request-id and reject/deduplicate if already processed
- [ ] Explains that idempotency keys (saga-id + step-id or a payment-request-id) make retries safe
- [ ] Notes that this is a design requirement for ALL saga participants, not just Payment
- [ ] Discusses the implementation: check for existing payment with this ID before processing, return existing result if found

### Red Flags
- Proposing to fix the SEC instead of making participants idempotent (SEC crash recovery is correct behavior)
- Suggesting distributed transactions or 2PC to solve this (defeats the purpose of sagas)
- Not recognizing that idempotency is a fundamental requirement for all saga participants

### Reference Answer
The SEC's behavior is correct — it should retry on crash recovery because it does not know whether the command succeeded. The fix is on the Payment Service side: make it idempotent. Every "ChargePayment" command should include a payment-request-id (derived from saga-id + step number). Payment Service checks: "Have I already processed payment-request-id X?" If yes, return the existing result without charging again. If no, process the charge and record the ID. This pattern applies to all saga participants — every service must be designed to handle duplicate commands gracefully. The SEC can then freely retry without fear of side effects. Implementation: a unique constraint on payment-request-id in the payments table, with an upsert pattern that returns the existing record on conflict.

---

## Q3: A colleague argues that choreographed sagas are better because "there's no single point of failure." You're designing a 7-step order fulfillment saga. Walk through the concrete problems they would face with choreography at this scale.

### Key Points (self-grade checklist)
- [ ] Explains exponential complexity: each of the 7 services must know which failure events require its compensation
- [ ] Gives a concrete example: if step 5 fails, services 1-4 all need to know about the failure event and independently compensate — each must subscribe to multiple failure scenarios
- [ ] Discusses debugging: tracing one failed order requires correlating events across 7 services
- [ ] Mentions the "stuck saga" detection problem: no central entity tracks whether the workflow completed
- [ ] Acknowledges their point is valid (no SPOF) but contextualizes the trade-off as worse at this scale

### Red Flags
- Dismissing choreography entirely without acknowledging its valid strength (no SPOF)
- Not providing concrete examples of the exponential complexity
- Arguing purely theoretically without connecting to operational reality (on-call, debugging)

### Reference Answer
At 7 steps, choreography creates exponential complexity. Consider: if step 5 (Shipping) fails, services 1-4 must all independently trigger their compensations. That means Inventory Service must subscribe to ShippingFailed, PaymentFailed, AND any other failure event that could trigger its release. With 7 steps, each service potentially handles failure events from all downstream services. Now consider debugging: order #12345 is incomplete — which of 7 services is stuck? You need to query all 7, correlate their event logs, and reconstruct the timeline. With orchestration, you query one table. The "no SPOF" argument is valid but solvable — deploy the orchestrator in HA mode with persistent state. The unsolvable problem with choreography at this scale is the N-squared relationship between services and failure events that each must understand and handle.

---

## Q4: Your saga's compensation step for Payment (refund) fails because the payment processor's API returns a 500 error. The refund cannot complete. What happens to the saga, and how should you design for this scenario?

### Key Points (self-grade checklist)
- [ ] States the fundamental rule: compensations must always eventually succeed — a permanently failed compensation leaves the system inconsistent
- [ ] Proposes retry with exponential backoff as the first defense
- [ ] Discusses dead-letter queue / poison pill handling for persistent failures
- [ ] Mentions human intervention as the last resort: operations dashboard showing stuck compensations
- [ ] Acknowledges that this is one of the hardest problems in saga design — there is no fully automatic solution for permanently failed compensations

### Red Flags
- Accepting that the saga just enters "Failed" state without addressing the inconsistent system state (payment charged but no refund)
- Not mentioning retries as the first and most important defense
- Suggesting compensations can simply be skipped if they fail

### Reference Answer
A failed compensation is the most dangerous state in a saga — the customer has been charged but the system cannot refund them. The design must ensure compensations eventually succeed. First line of defense: retry with exponential backoff. The payment processor's 500 is likely transient — retry after 1s, 5s, 30s, 5min. Second: if retries are exhausted (e.g., after 1 hour), route to a dead-letter queue with a high-priority alert to operations. Third: the operations dashboard shows "stuck refund for saga X" with enough context for manual intervention. The saga remains in a "COMPENSATING_PAYMENT" state until the refund succeeds — it does not advance to "FAILED" until all compensations complete. Design principle: compensations must be designed to minimize failure scenarios — use simple, reliable APIs, and accept that human intervention is the ultimate backstop.

---

## Q5: You're implementing a saga where Step 2 (Reserve Hotel) and Step 3 (Reserve Car) are independent — neither depends on the other's result. A developer asks: "Can we run these in parallel to reduce latency?" What are the implications for the saga's compensation logic?

### Key Points (self-grade checklist)
- [ ] Acknowledges that parallel execution is possible and can reduce saga latency
- [ ] Identifies the compensation complexity: if one parallel step succeeds and the other fails, you must compensate only the successful one
- [ ] Discusses the state machine impact: you need a composite state like "RESERVING_HOTEL_AND_CAR" with partial success tracking
- [ ] Mentions that the SEC must track individual step outcomes within the parallel group
- [ ] Notes that parallel sagas are harder to reason about and debug — added complexity should be justified by latency requirements

### Red Flags
- Saying parallel execution is impossible in sagas (it is possible, just complex)
- Not addressing the partial-failure scenario within the parallel group
- Ignoring the state machine complexity this introduces

### Reference Answer
Parallel execution is possible and reduces latency — instead of sequential (Hotel 200ms + Car 200ms = 400ms), you get parallel (max of 200ms, 200ms = 200ms). The complication is partial failure: if Hotel succeeds but Car fails, you must compensate only Hotel. The state machine needs a composite state: "PARALLEL_RESERVATIONS" with sub-states for each leg. The SEC must track: Hotel=SUCCESS, Car=FAILED → compensate Hotel, move to FAILED. The compensation logic becomes: "for each successful parallel step, run its compensation." This is implementable but adds significant complexity to the state machine and SEC logic. My recommendation: only parallelize if the latency reduction is meaningful for the use case (e.g., user-facing real-time flow). For background processing, sequential is simpler and easier to debug. Document this as an explicit decision with the trade-off clearly stated.

---

## Q6: An engineering manager asks you to design a saga that spans 3 external partner APIs (airline, hotel chain, car rental company). Unlike internal services, you don't control these APIs. What special considerations apply?

### Key Points (self-grade checklist)
- [ ] Identifies that external APIs may not support compensation (no cancellation endpoint, or cancellation has business rules like time windows)
- [ ] Discusses the need to verify compensation capabilities before designing the saga
- [ ] Mentions API reliability concerns: higher latency, less predictable failure modes, rate limiting
- [ ] Proposes wrapping external APIs in adapter services that add idempotency, retry logic, and timeout handling
- [ ] Discusses the "non-compensable external call" scenario and the ordering principle (put last or accept imperfect compensation)

### Red Flags
- Assuming external APIs will behave like internal services (predictable, always available, idempotent)
- Not considering the cancellation policies of external partners (e.g., non-refundable bookings)
- Designing the saga without accounting for external rate limits and API contracts

### Reference Answer
External APIs introduce three unique challenges: (1) Compensation may not be possible — some airline bookings are non-refundable after confirmation, hotel cancellation policies have time windows. You must verify each partner's cancellation API exists and understand its constraints before designing the saga. (2) Reliability is lower — external APIs have unpredictable latency, rate limits, and downtime windows you cannot control. (3) Idempotency is not guaranteed — you may not be able to safely retry. My approach: wrap each external API in an internal adapter service that provides idempotency (tracks request IDs locally), retry logic (with rate-limit awareness), and compensation abstraction (maps partner-specific cancellation APIs to a uniform interface). Order saga steps so the least-compensable external API is last. Accept that some compensations will be "best effort" (e.g., non-refundable booking becomes a credit rather than a full undo).

---

## Q7: You discover that a saga in production has been running for 4 hours — far exceeding the expected 30-second completion time. The saga is stuck in "CHARGING_PAYMENT" state. Nobody noticed until a customer complained. How do you prevent this from happening again?

### Key Points (self-grade checklist)
- [ ] Proposes timeout detection: a background process that monitors saga duration and triggers compensation or alerts when thresholds are exceeded
- [ ] Discusses implementing `last_updated` timestamps and expected duration per state
- [ ] Recommends monitoring and alerting on saga state age (e.g., alert if any saga exceeds 5 minutes in a non-terminal state)
- [ ] Mentions a sweep/reaper process that periodically checks for stuck sagas
- [ ] Connects to the state machine: each state should have a defined maximum duration, making "stuck" an explicit, detectable condition

### Red Flags
- Relying solely on customer complaints to detect stuck sagas
- Not implementing automated timeout detection and compensation
- Proposing only logging without actionable alerting

### Reference Answer
This is a timeout detection failure. The fix has multiple layers: (1) Each saga state should have a defined max_duration (e.g., CHARGING_PAYMENT max = 60 seconds). (2) A background reaper process runs every 30 seconds, querying for sagas where current_time - last_updated > max_duration for the current state. (3) When a stuck saga is detected, the reaper either retries the step (if retry count allows) or triggers compensation. (4) Alerting fires when any saga exceeds its expected total duration — operations should know within minutes, not hours. (5) A dashboard shows all in-flight sagas with time-in-state, making stuck sagas visually obvious. The root cause in this case might be that Payment Service never responded and the SEC has no timeout logic for individual steps — that is the code fix. But the systemic fix is making "stuck" a first-class concern with automated detection and response.

---

## Q8: Your team debates whether to use backward recovery or forward recovery for a saga that processes insurance claims. Claims are legally required to be adjudicated within 30 days. Processing involves Validation → Fraud Check → Adjudication → Payment Disbursement. Which recovery strategy do you recommend and why?

### Key Points (self-grade checklist)
- [ ] Identifies the regulatory requirement ("must adjudicate within 30 days") as the key driver toward forward recovery
- [ ] Explains that backward recovery (abandon the claim) would violate regulatory obligations
- [ ] Proposes forward recovery with retry policies for transient failures
- [ ] Discusses hybrid approach: retry for transient failures, escalate to manual intervention for persistent failures (but never abandon)
- [ ] Notes that forward recovery requires dead-letter queues, alerting, and operations support for persistent failures

### Red Flags
- Proposing pure backward recovery for a legally-mandated process
- Not distinguishing between transient failures (retry) and permanent failures (escalate, but don't abandon)
- Ignoring the 30-day deadline as a timeout constraint on the forward recovery

### Reference Answer
The regulatory requirement is decisive: claims must be adjudicated, not abandoned. This mandates forward recovery. If the Fraud Check step fails transiently (API timeout), the saga retries with exponential backoff. If it fails persistently (fraud system down for extended period), the saga enters a "WAITING_FOR_MANUAL_INTERVENTION" state with an alert to the claims team — but it never compensates backward. The 30-day deadline adds a time dimension: I would implement an escalation ladder — after 24 hours stuck, alert the team lead; after 72 hours, alert management; after 15 days, trigger emergency manual processing. Each step remains locally ACID. The saga's terminal states are only "DISBURSED" (success) or "ESCALATED_TO_MANUAL" (never truly failed, just transferred to human processing). The key insight: for must-complete processes, the saga design must make "give up" impossible.

---

## Q9: A developer writes a saga where the Inventory Service holds a database transaction open while waiting for the Payment Service response (to ensure atomicity across both steps). What's wrong with this, and what should they do instead?

### Key Points (self-grade checklist)
- [ ] Identifies this as the "distributed 2PC in disguise" anti-pattern
- [ ] Explains that holding a local transaction open waiting for a remote response blocks database connections, reduces throughput, and creates deadlock risk
- [ ] States the correct pattern: each saga step commits its local transaction immediately and independently
- [ ] Explains that the saga provides eventual consistency globally, not instant atomicity
- [ ] Discusses what Inventory should do instead: commit the reservation immediately, and if Payment later fails, a compensating transaction releases it

### Red Flags
- Not recognizing this as an anti-pattern (it reintroduces distributed locking)
- Suggesting the approach is fine for "short calls" (even a 100ms call holding a DB transaction is wrong)
- Not explaining the correct local-transaction-per-step pattern

### Reference Answer
This violates a fundamental saga rule: never hold a local transaction open waiting for another service's response. The developer is accidentally implementing 2PC (two-phase commit) — the exact distributed locking mechanism that sagas are designed to avoid. The problems: database connection is held for the duration of the Payment call, reducing connection pool availability; if Payment is slow or down, the transaction holds locks on inventory rows, blocking all other operations on those rows; and if the Inventory Service crashes during the wait, the database rolls back but the payment might have already been charged. The correct approach: Inventory commits its reservation immediately (local ACID), responds to the SEC, and the SEC then calls Payment. If Payment fails, the SEC sends a "ReleaseInventory" compensation command. The brief window where inventory is reserved but payment has not yet been attempted is the acceptable cost of saga-based eventual consistency.

---

## Q10: You're choosing between building a custom SEC or using a workflow engine (like Temporal, Camunda, or AWS Step Functions) for your saga orchestration. What factors drive this build-vs-buy decision, and what are the risks of each approach?

### Key Points (self-grade checklist)
- [ ] Lists factors favoring buy: proven reliability, built-in durability/retry/timeout handling, faster time-to-market, community support
- [ ] Lists factors favoring build: full control over behavior, no vendor lock-in, simpler for very small workflows, lower learning curve for existing team patterns
- [ ] Discusses the "hidden complexity" of building your own: crash recovery, idempotency, concurrency control, timeout detection — each is a subtle engineering challenge
- [ ] Mentions vendor/platform lock-in as a real risk of workflow engines
- [ ] Recommends evaluating team expertise and operational maturity as key decision factors

### Red Flags
- Recommending "always build your own" without acknowledging the complexity (persistence, recovery, concurrency)
- Recommending "always buy" without acknowledging lock-in and the learning curve of workflow engines
- Not listing the specific technical challenges a custom SEC must solve (persistence, idempotency, timeout detection, crash recovery, concurrency control)

### Reference Answer
The build-vs-buy decision hinges on team expertise and workflow complexity. Building your own SEC means solving: durable persistence, crash recovery, idempotent command dispatch, timeout detection, concurrency control (one worker per saga), and retry policies — each is a production incident waiting to happen if done wrong. A workflow engine (Temporal, Step Functions) provides these out-of-the-box and is battle-tested at scale. Factors favoring buy: team is new to distributed systems, workflows are complex (5+ steps), faster delivery matters. Factors favoring build: team has deep distributed-systems expertise, workflows are simple (2-3 steps), avoiding vendor lock-in is critical, or the workflow engine's programming model does not fit your language/stack. My default recommendation: use a workflow engine unless you have strong reasons against it. The hidden complexity of a correct SEC is consistently underestimated — teams think it is "just a state machine in a database" until they hit crash recovery edge cases in production.

---
