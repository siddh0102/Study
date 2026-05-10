# Test — Saga Pattern

> Source: microservices.io/patterns/data/saga.html
> Questions: 10 scenario-based

---

## Q1: Your team is decomposing a monolithic order processing system into microservices (Order, Inventory, Payment, Shipping). The current system uses a single database transaction to process an order atomically. How do you maintain consistency across these services without distributed transactions?

### Key Points (self-grade checklist)
- [ ] Use the saga pattern: a sequence of local transactions, each updating its own database and triggering the next
- [ ] Define compensating transactions for each step: release inventory, refund payment, cancel shipment
- [ ] Choose between choreography (event-driven, decentralized) and orchestration (central coordinator)
- [ ] Acknowledge that sagas provide eventual consistency, not ACID — intermediate states are visible
- [ ] The saga replaces ACID atomicity with explicit compensation logic written by engineers

### Red Flags
- Proposing 2PC/XA transactions across microservices (doesn't scale, most cloud DBs don't support it)
- Not mentioning compensating transactions as the mechanism for handling failures

### Reference Answer
I'd implement a saga — a sequence of local transactions connected by events or commands. The order flow becomes: (1) Order Service creates the order, (2) Inventory Service reserves items, (3) Payment Service charges the card, (4) Shipping Service schedules delivery. Each step commits to its own database and triggers the next. If Payment fails, compensating transactions fire in reverse: release the inventory reservation. I'd use orchestration (Step Functions or Temporal) rather than choreography because this is a 4-step workflow where visibility and centralized error handling matter. The key trade-off: we lose ACID atomicity — intermediate states are visible (order exists but payment hasn't been charged yet), so we must handle those states in the UI and in queries. Semantic locks (order status = "PENDING") communicate this to other operations.

---

## Q2: You've implemented a choreography-based saga for order processing. Six months later, the team complains that understanding the end-to-end flow requires reading code across 5 services. How would you evaluate whether to switch to orchestration, and what are the migration trade-offs?

### Key Points (self-grade checklist)
- [ ] Choreography scatters workflow logic across services — no single place shows the full flow
- [ ] Orchestration centralizes the workflow in one readable component — better visibility and monitoring
- [ ] Migration risk: changing from event-driven (reactive) to command-driven (imperative) requires refactoring each service's trigger mechanism
- [ ] Evaluate: number of steps (>4 favors orchestration), need for visibility, frequency of workflow changes
- [ ] Orchestration risk: the orchestrator can become a god-component if business logic leaks into it

### Red Flags
- Dismissing the visibility concern without offering a solution
- Not acknowledging that switching coordination style is a significant refactoring effort

### Reference Answer
The complaint is a known weakness of choreography: as sagas grow beyond 3-4 steps, the end-to-end flow becomes invisible — scattered across event handlers in multiple services. I'd evaluate switching to orchestration if: the saga has 5+ steps, you need workflow dashboards for operations, or the flow changes frequently. The migration involves: (1) introducing an orchestrator service (Temporal, Step Functions) that explicitly defines the step sequence; (2) refactoring each service from "react to events" to "expose a command API" (ReserveInventory, ChargePayment); (3) removing the implicit event chains. Trade-offs: you gain visibility and centralized error handling, but add an infrastructure dependency (the orchestration platform) and risk the orchestrator becoming a god-component. Guard against this by keeping business logic in the services — the orchestrator only sequences and handles compensation.

---

## Q3: In your saga, the Payment Service successfully charges a customer's credit card (step 3 of 4). Then the Shipping Service (step 4) fails because the item is too large for the selected carrier. Design the compensation flow and explain why "compensation is not rollback."

### Key Points (self-grade checklist)
- [ ] Compensation for the payment step is "issue a refund" — not a database rollback but a new business transaction
- [ ] The refund has real-world effects: the charge appeared on the customer's statement, a refund takes days, fees may be non-recoverable
- [ ] Each compensation must be idempotent — the compensation message might be delivered twice
- [ ] Order of compensation: unwind in reverse (refund card, then release inventory)
- [ ] Some compensations are imperfect: "unsend a notification email" is impossible — you send an apology instead

### Red Flags
- Describing compensation as "just rolling back the transaction"
- Not acknowledging that compensation has real-world side effects that can't be perfectly undone

### Reference Answer
When Shipping fails, compensation fires in reverse: (1) Payment compensation: issue a refund for the charged amount. This is NOT a database rollback — the charge already hit the customer's card, the payment processor recorded it, and fees were assessed. The refund is a new financial transaction with its own audit trail. (2) Inventory compensation: release the reserved items back to available stock. Key insight: "compensation is not rollback" because the side effects are real and can't be perfectly erased. The charge appeared on the customer's statement (even if briefly), a notification email was already sent (can't unsend it), and the customer's experience includes seeing "order confirmed" then "order cancelled." Each compensating action must be idempotent (the refund message might be delivered twice — processing it twice must not double-refund) and must be designed explicitly by engineers who understand the business implications.

---

## Q4: Two sagas are running concurrently: Saga A is processing an order that reserves the last 5 items of a product, and Saga B is processing another order for the same product. Because sagas lack ACID isolation, Saga B reads the inventory as available (Saga A hasn't committed yet). How do you prevent this anomaly?

### Key Points (self-grade checklist)
- [ ] This is a "dirty read" anomaly in sagas — Saga B sees Saga A's uncommitted intermediate state
- [ ] Countermeasure 1: Semantic locks — set item status to "RESERVED" (not just decrement count), so Saga B sees it's in-flight
- [ ] Countermeasure 2: Commutative updates — design inventory as `available - reserved = sellable`, allowing concurrent reservations to compose safely
- [ ] Countermeasure 3: Reread value before final commit — Saga B re-checks inventory just before committing its reservation
- [ ] The broader lesson: sagas push isolation concerns from the DB into application code — you must handle them explicitly

### Red Flags
- Ignoring the isolation problem entirely ("sagas handle this automatically")
- Not being able to name specific countermeasures for saga isolation anomalies

### Reference Answer
This is a dirty-read anomaly — sagas lack ACID isolation, so concurrent sagas see each other's intermediate states. I'd apply the semantic lock countermeasure: when Saga A reserves inventory, it doesn't just decrement the count — it marks those specific items as "RESERVED-by-SagaA" with the saga's correlation ID. Saga B, when checking availability, sees the items are in a "RESERVED" state and knows they're part of an in-flight saga. Saga B can either wait (poll until the saga completes) or proceed with only genuinely-available items. Additionally, I'd use commutative updates: model inventory as `total - sum(reservations) = available` rather than a single counter that gets decremented. This way, concurrent reservations don't overwrite each other — they add reservation records that compose. The key discipline: every saga design session must explicitly discuss which isolation anomalies can occur and which countermeasures to apply.

---

## Q5: Your orchestration-based saga uses AWS Step Functions. During a failure scenario, the compensating transaction for the Inventory Service fails repeatedly (the service is down). What happens to the saga, and how do you design for this "compensation failure" scenario?

### Key Points (self-grade checklist)
- [ ] If compensation fails, the saga is stuck in a "partially compensated" state — business inconsistency persists
- [ ] Compensating actions MUST eventually succeed — design them to be retriable with exponential backoff
- [ ] Step Functions provides built-in retry with backoff + max attempts; after exhaustion, route to a dead-letter/human intervention
- [ ] Compensating actions should be idempotent so unlimited retries are safe
- [ ] Have a "stuck saga" alert and manual resolution process for cases where automated compensation can't succeed

### Red Flags
- Assuming compensation always succeeds on the first try
- Not having a plan for when compensations are permanently unresolvable

### Reference Answer
If the Inventory Service is down and compensation (releasing reserved items) fails, the saga enters a "compensation-pending" state — the customer has been refunded but inventory is still incorrectly reserved. My design: (1) All compensating actions are idempotent and retriable — Step Functions retries with exponential backoff (e.g., 5 attempts over 10 minutes). (2) If retries exhaust, route the failed compensation to a dead-letter queue for operations review. (3) Alert on "stuck sagas" — any saga that hasn't completed (forward or compensated) within the expected time window triggers a page. (4) Provide a manual resolution console where an operator can see the saga state, the failed compensation, and either retry it manually or mark it resolved after manual DB correction. The underlying principle: compensations must be designed to eventually succeed — they should only depend on their own service's database, not on external services, to minimize failure chains.

---

## Q6: A colleague argues that sagas are unnecessary overhead — "we can just use eventual consistency without all this compensation logic. Things will sort themselves out." How do you counter this argument?

### Key Points (self-grade checklist)
- [ ] "Eventual consistency" without compensation means there's no defined mechanism to correct inconsistencies
- [ ] What happens when Payment succeeds but Shipping fails? Without compensation, the customer is charged but never receives their order
- [ ] Sagas provide STRUCTURED eventual consistency — a defined protocol for reaching a consistent end state (either all forward or all compensated)
- [ ] "Things sort themselves out" is not an architecture — it's hope. Production systems need deterministic recovery paths.
- [ ] Sagas are the minimal structure needed to ensure the system converges to a valid business state after failures

### Red Flags
- Agreeing that "eventual consistency" without a recovery mechanism is adequate for business-critical flows
- Not distinguishing between "eventually consistent reads" (acceptable) and "eventually consistent state transitions" (needs sagas)

### Reference Answer
"Eventual consistency without compensation" means when something fails mid-way, you have no defined mechanism to fix it. Consider: Payment charges $100 successfully, then Shipping fails. Without a saga, the customer is charged $100 and never receives their order — and your system has no automated path to resolve this. "Things will sort themselves out" is not an architecture; it's a customer-support queue that grows indefinitely. Sagas provide STRUCTURED eventual consistency: a defined protocol that guarantees the system reaches one of two valid end states — either all steps succeed (happy path) or all successful steps are compensated (failure recovery). The compensation logic is the engineering cost of not having distributed transactions. It's not optional overhead — it's the mechanism that replaces ACID's automatic rollback in a distributed world.

---

## Q7: You're advising a team that's designing a saga for an insurance claim processing workflow. One step involves sending a physical check to the claimant. The check has already been mailed when a subsequent step fails. How do you handle compensation for an irreversible action?

### Key Points (self-grade checklist)
- [ ] Some actions are genuinely irreversible — you cannot "un-mail" a physical check
- [ ] Design the saga so irreversible steps are placed LAST (after all fallible steps have completed)
- [ ] If impossible to reorder, the compensation is a business-level mitigation: stop-payment on the check, send a follow-up letter, issue a debit
- [ ] "Pessimistic view" countermeasure: order steps so consumers see only safe intermediate states — risky steps go last
- [ ] This scenario may indicate the saga boundary is wrong — perhaps the check mailing should be a separate, triggered process that only fires after the saga completes

### Red Flags
- Claiming all operations can be compensated (they can't — physical-world actions are often irreversible)
- Not suggesting reordering the saga to put irreversible steps last

### Reference Answer
This is the hardest saga design problem: irreversible actions. You cannot un-mail a check. Two architectural responses: (1) Reorder the saga so the physical check mailing is the LAST step — after all fallible operations (approval, fraud check, bank verification) have succeeded. Only trigger the irreversible action when failure probability is minimal. (2) If reordering is impossible, design a "business compensation" that's imperfect but acceptable: issue a stop-payment on the check, send a letter explaining the error, and record a debit against the claimant's account. (3) Consider extracting the check mailing from the saga entirely — make it a separate process triggered only by a "ClaimFullyApproved" event that fires after the saga completes successfully. The broader principle: sagas should be designed so irreversible external side effects happen only when all preceding validations have passed. If a step can't be compensated, it must be the last thing that happens.

---

## Q8: Your team is replacing a CICS transaction that atomically updates customer, policy, and billing records on the mainframe. The new microservices architecture has separate services for each. Why did the mainframe "get this for free" and what does the migration cost you?

### Key Points (self-grade checklist)
- [ ] On the mainframe, all three records are in VSAM files or DB2 tables within the same LPAR — single-DB ACID is free
- [ ] CICS provides automatic transaction coordination within the LPAR at nanosecond overhead
- [ ] In microservices, each service owns its own database — no shared transaction boundary exists
- [ ] Migration cost: you must implement explicit saga orchestration, compensating transactions, and handle isolation anomalies
- [ ] The trade-off: you lose free ACID but gain independent scaling, modern deployment, and decoupled evolution

### Red Flags
- Not understanding why the mainframe had "free" ACID (single-database, shared-memory transactions)
- Underestimating the engineering cost of replacing ACID with sagas

### Reference Answer
The mainframe got atomicity "for free" because all three records lived within the same LPAR and shared a single transaction manager. A CICS transaction updating customer, policy, and billing records is a local multi-row database transaction — ACID is guaranteed by the transaction manager at essentially zero overhead beyond the writes themselves. In the decomposed architecture, these are three independent databases in three services — no shared transaction boundary exists. The migration costs you: (1) explicit saga orchestration (Step Functions/Temporal) to coordinate the three-step flow; (2) compensating transactions for each step (reverse customer update, reverse policy change, reverse billing charge); (3) handling isolation anomalies (semantic locks, commutative updates); (4) UI that handles intermediate states gracefully. You will write significantly more code than the mainframe COBOL program. What you gain: independent scaling, deployability, observability, and the ability to evolve each service separately — but ACID replacement is not free.

---

## Q9: Your saga orchestrator (Temporal) shows that 3% of sagas are timing out on the Payment Service step. The Payment Service is healthy but slow under load. Should you increase the saga step timeout, add retries, or redesign? Walk through your decision framework.

### Key Points (self-grade checklist)
- [ ] First diagnose: is the Payment Service legitimately slow (capacity issue) or occasionally timing out (network jitter)?
- [ ] If capacity: scaling the Payment Service is better than extending timeouts (which holds saga state longer)
- [ ] If transient: limited retries (1-2) with idempotency keys are appropriate — the operation may succeed on retry
- [ ] Longer timeouts mean longer lock-holding (semantic locks on inventory, etc.) which increases isolation anomaly risk
- [ ] Decision framework: Is the operation idempotent? → retry. Is it consistently slow? → scale downstream. Is 3% acceptable? → evaluate business impact

### Red Flags
- Blindly increasing timeouts without investigating root cause
- Retrying without ensuring the payment operation is idempotent (risk of double-charging)

### Reference Answer
3% timeout rate requires investigation before any fix. My framework: (1) Diagnose — is the Payment Service's p99 latency near the timeout threshold (capacity issue) or is latency bimodal (occasional hangs)? Check metrics. (2) If consistently slow under load: scale the Payment Service (more instances, optimize DB queries). Extending the timeout just makes sagas hold state longer, increasing lock contention and anomaly windows. (3) If transient: add 1-2 retries with idempotency keys (the payment request must carry a unique key so retries never double-charge). (4) Evaluate business impact: is 3% failing sagas causing 3% of customers to see errors? If so, this is urgent. If the retries succeed and customers are unaffected, it's an optimization. (5) Never retry without idempotency — a "timed out" payment might have succeeded (charge went through, ack was lost). A naive retry would charge twice.

---

## Q10: You're presenting the saga pattern to a team of mainframe developers who've always had ACID transactions. They ask: "Isn't this just making things worse? We had atomicity. Now we have this complex compensation logic AND eventual consistency. What do we actually gain?" How do you answer?

### Key Points (self-grade checklist)
- [ ] Acknowledge their concern is valid — sagas ARE more complex than local ACID transactions
- [ ] Gain 1: Independent scaling — each service scales based on its own load, not the whole transaction
- [ ] Gain 2: Independent deployment — update the payment service without redeploying the entire system
- [ ] Gain 3: Technology diversity — each service can use the best database for its needs
- [ ] Gain 4: Fault isolation — a payment service outage doesn't take down the entire system (saga retries/compensates)
- [ ] The honest framing: sagas are the cost of decoupling. If you don't need decoupling, you don't need sagas.

### Red Flags
- Dismissing their concern — the complexity IS real
- Not providing concrete, tangible benefits that justify the increased complexity

### Reference Answer
Your concern is completely valid — sagas are objectively more complex than CICS ACID transactions. You're paying a real engineering cost. Here's what you get in return: (1) Independent scaling: when Black Friday triples payment load, you scale the Payment Service alone — not the entire system. On the mainframe, you scale the whole LPAR. (2) Independent deployment: fix a billing bug and deploy in minutes without touching customer or policy services. On the mainframe, a single change requires a full regression cycle. (3) Fault isolation: if the Shipping Service is down, orders still get created and paid — the saga pauses and resumes when Shipping recovers. On the mainframe, any component failure typically stops everything. (4) Technology choice: use DynamoDB for orders, PostgreSQL for billing — each optimized for its workload. The honest answer: if you don't need these benefits (you're fine with a monolithic deployment and single-system scaling), keep the mainframe. Sagas are the cost of decoupling — only pay it if decoupling delivers business value.

---
