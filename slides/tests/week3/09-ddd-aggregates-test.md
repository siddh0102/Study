# Test — DDD: Aggregates

> Source: *Domain-Driven Design Distilled* — Vaughn Vernon, Ch. 5
> Questions: 10 scenario-based

---

## Q1: A developer has designed a Customer aggregate that contains all Orders ever placed by that customer (thousands over time). Performance is degrading and concurrent modifications frequently fail with optimistic locking errors. Diagnose the problem and propose a fix.

### Key Points (self-grade checklist)
- [ ] Identifies the aggregate as too large — violates Rule 2 (keep aggregates small)
- [ ] The unbounded collection (all orders) causes slow loads and lock contention
- [ ] Fix: separate Order into its own aggregate, referencing Customer by ID only
- [ ] Customer and Order have different change rates and different users modifying them concurrently
- [ ] The relationship is maintained via `customerId` on Order, not object containment

### Red Flags
- Suggesting the fix is a faster database or caching
- Not identifying the aggregate sizing problem
- Proposing a shared transaction across Customer and Order aggregates

### Reference Answer
This is a classic over-sized aggregate. An aggregate should contain only what must be immediately consistent together. A Customer does not need all Orders for invariant checking — the customer's credit limit might reference outstanding order totals, but not every historical order. Fix: Order becomes its own aggregate with a `customerId` ID reference. Loading a Customer no longer loads thousands of orders. Concurrent modifications (one person updating address, another placing an order) no longer conflict because they operate on different aggregates. The sizing rule of thumb: if your collection is unbounded or grows over time, it should not be inside the aggregate. Customer aggregate stays small (profile, preferences, credit limit). Orders are independent aggregates.

---

## Q2: Your team is designing an e-commerce system. They want to enforce the invariant "order total must not exceed customer credit limit" by putting both Order and Customer in the same aggregate. Evaluate this design decision.

### Key Points (self-grade checklist)
- [ ] Questions whether this invariant requires IMMEDIATE consistency or can tolerate brief delay
- [ ] If immediate: the aggregate must contain both (but will be large and slow)
- [ ] If eventual consistency is acceptable: separate aggregates with a domain event (OrderPlaced → check credit limit asynchronously)
- [ ] In most real businesses, credit checks are not instant — eventual consistency matches reality
- [ ] Recommends separate aggregates with a saga: place order → validate credit → confirm or reject

### Red Flags
- Automatically accepting that both must be in one aggregate without questioning the consistency requirement
- Not distinguishing between immediately-consistent and eventually-consistent invariants
- Creating a massive aggregate just to enforce one rule that could be handled asynchronously

### Reference Answer
The critical question is: must this invariant hold at every microsecond, or can it tolerate a brief delay? In most real businesses, credit checks are not instantaneous — there is always a small window between order placement and credit verification. If eventual consistency is acceptable (and it usually is), keep Customer and Order as separate aggregates. Implement a saga: OrderPlaced event triggers a credit check; if it fails, the compensating action cancels the order. This keeps both aggregates small, avoids lock contention between order-placing users, and matches how the business actually works. Only merge them into one aggregate if the business absolutely requires zero-latency atomic enforcement — which is rare.

---

## Q3: An engineer is implementing cross-aggregate communication by loading both aggregates in the same database transaction and modifying both. What rule does this violate and what is the correct approach?

### Key Points (self-grade checklist)
- [ ] Violates Rule 4: use eventual consistency across aggregates (one transaction per aggregate)
- [ ] Also violates Rule 3: reference other aggregates by ID only (if holding object references)
- [ ] Correct approach: Aggregate A commits and publishes a domain event; Aggregate B reacts in a separate transaction
- [ ] The multi-aggregate transaction creates implicit coupling — both must be in the same database, same process
- [ ] This defeats independent scalability and deployability

### Red Flags
- Accepting multi-aggregate transactions as acceptable for convenience
- Not explaining the coupling consequences
- Not offering domain events as the alternative mechanism

### Reference Answer
This violates the one-transaction-per-aggregate rule — the single most important operational constraint for aggregates. When you modify two aggregates in one transaction, you create implicit coupling: they must share a database (can never be split into different services), they share locks (contention), and you cannot scale them independently. The correct pattern: Aggregate A processes a command, commits its change, and publishes a domain event in the same transaction (outbox pattern). Aggregate B subscribes to that event and modifies itself in its own separate transaction. The system is briefly inconsistent between the two events, but it converges. This is the price of independence — and the mechanism that allows aggregates to live in different services, databases, and processes.

---

## Q4: You are modeling a shopping cart. The cart has line items, a subtotal, and applicable discounts. Should the cart be one aggregate or multiple? Walk through your design reasoning.

### Key Points (self-grade checklist)
- [ ] Applies the consistency boundary question: what must be immediately consistent?
- [ ] Cart + line items + subtotal are immediately consistent (adding an item must immediately update the total)
- [ ] Discounts may need to be consistent with items (buy-2-get-1-free must see all items)
- [ ] This suggests one Cart aggregate containing items and discount calculations
- [ ] Validates size: cart items are bounded (nobody has 10,000 items in a cart) — so the aggregate stays manageable

### Red Flags
- Over-splitting (each line item as its own aggregate) when they must be immediately consistent
- Under-splitting (including product catalog data or customer data in the cart aggregate)
- Not applying the consistency boundary reasoning

### Reference Answer
I apply the consistency boundary question: what must be immediately consistent? When you add an item to the cart, the subtotal must update instantly, and discount rules (buy-2-get-1-free) must be re-evaluated immediately — you cannot show an incorrect total even briefly. This means line items, subtotal, and discount calculations all belong in one Cart aggregate. The root is the Cart itself; line items are child entities. Size check: carts are bounded (typically 1-50 items) — this will not grow unbounded. What does NOT belong in the Cart: Customer details (reference by `customerId`), Product catalog details (reference by `productId`, look up externally when needed), or Inventory availability (separate aggregate, eventually consistent with cart contents).

---

## Q5: A colleague proposes modeling Address as an Entity with its own ID, lifecycle, and mutation methods. Is this correct? What would you recommend instead, and why?

### Key Points (self-grade checklist)
- [ ] Recommends modeling Address as a Value Object, not an Entity
- [ ] Address has no meaningful identity — two addresses with the same street/city/zip are equal
- [ ] Value Objects are immutable — when a customer moves, you REPLACE the address, not mutate it
- [ ] Entity identity tracking adds unnecessary complexity (identity generation, equality by ID, lifecycle management)
- [ ] The test: "Do I need to track this specific address instance over time?" If no → Value Object

### Red Flags
- Accepting Address as an Entity without questioning
- Not understanding the identity vs. equality distinction
- Treating all domain objects as Entities

### Reference Answer
Address should be a Value Object, not an Entity. The test: does identity matter? Can two Addresses with identical street, city, and zip code be "different" in any meaningful way? No — they are equal by their attributes, not by some assigned ID. Value Objects are immutable: when a customer moves, you create a new Address and replace the old one — you do not mutate fields on the existing one. This is simpler (no ID generation, no lifecycle management, no mutation tracking), safer (immutable objects cannot have inconsistent state), and more testable (equality by attributes, not by reference). The rule: prefer Value Objects where possible, use Entities only when identity tracking over time genuinely matters.

---

## Q6: Your team is debating aggregate boundaries for a hotel reservation system. One design puts Room, Reservation, and Guest all in one aggregate. Another separates them into three aggregates. How do you evaluate which is correct?

### Key Points (self-grade checklist)
- [ ] Applies the invariant question: what must be immediately consistent?
- [ ] Room and Reservation: "a room cannot be double-booked" — is this immediate consistency? Likely yes for concurrent requests
- [ ] But: Reservation and Guest have different lifecycles (guests exist independently of reservations)
- [ ] Proposes: Reservation aggregate (with room dates) and Guest aggregate (referenced by ID)
- [ ] For double-booking prevention: either include Room availability in Reservation aggregate or use a saga with conflict detection

### Red Flags
- Putting everything in one aggregate without analyzing invariants
- Separating things that MUST be immediately consistent (room availability + reservation)
- Not considering the concurrent access patterns

### Reference Answer
I evaluate by asking: what invariants must hold immediately? "A room cannot be double-booked" is critical — if two people try to book the same room, exactly one must succeed atomically. This suggests Reservation needs to own room-date availability checking. Guest has an independent lifecycle (exists before booking, survives cancellation) — clearly a separate aggregate referenced by `guestId`. My design: Room aggregate (owns availability calendar), Reservation aggregate (references roomId + guestId, validates dates against room availability). For the double-booking check: either the Room aggregate handles `bookRoom(dates)` atomically (simple), or Reservation checks with Room via a domain event and compensates if conflict detected (more complex but more scalable for high-concurrency scenarios).

---

## Q7: You are working on a banking application. The business says: "When a customer transfers money, the debit and credit MUST happen atomically — no exceptions." But the source and destination accounts are separate aggregates. How do you resolve this?

### Key Points (self-grade checklist)
- [ ] Acknowledges the tension: business says "atomic" but aggregate rules say "one transaction per aggregate"
- [ ] Questions whether "atomic" truly means "same millisecond" or "guaranteed to complete" (usually the latter)
- [ ] In real banking, transfers are NOT single-transaction — they use eventual consistency with guaranteed delivery
- [ ] Proposes a saga with strong delivery guarantees: debit (commit) → transfer event (guaranteed delivery) → credit (commit)
- [ ] Alternatively: if truly same-database, consider whether the accounts should be in one aggregate (usually not — contention too high)

### Red Flags
- Immediately reaching for 2PC (distributed transactions)
- Merging all accounts into one aggregate (creates massive contention in a bank with millions of accounts)
- Not challenging the "atomic" requirement with how banking actually works

### Reference Answer
This is the classic aggregate tension point. Real-world banking is actually eventually consistent — when you transfer between banks, a clearing process takes hours or days. Even within one bank, debits and credits are separate ledger entries that reconcile. I would challenge the "atomic" interpretation: do they mean "both operations guaranteed to complete" or "both in the same database transaction"? Almost always it is the former. Implement with a saga: debit the source account (commit, publish TransferInitiated event), credit the destination account in a separate transaction on receipt of the event. If credit fails, compensate by reversing the debit. Use an outbox pattern to guarantee event delivery. This keeps accounts as independent aggregates (essential for a bank with millions of accounts) while ensuring transfer integrity.

---

## Q8: A junior developer asks: "Why can't external code directly access OrderLines within an Order aggregate? I need to update the quantity on line item #3." Explain the rule and the reasoning.

### Key Points (self-grade checklist)
- [ ] Rule: the aggregate root is the ONLY entry point for external code
- [ ] Direct access bypasses the root's invariant enforcement (e.g., "order total must not exceed credit limit")
- [ ] If external code changes a quantity without the root knowing, invariants may be violated silently
- [ ] The correct approach: call `order.updateLineQuantity(lineId, newQuantity)` — the root validates and applies
- [ ] This ensures every modification passes through business rule checks

### Red Flags
- Allowing direct access "for performance" or "convenience"
- Not connecting the rule to invariant enforcement
- Treating this as an arbitrary limitation rather than a design guarantee

### Reference Answer
The aggregate root is the single entry point because it is the invariant guardian. If you modify OrderLine #3's quantity directly, who checks that the new order total does not exceed the credit limit? Who validates that the minimum order quantity is met? Who ensures the discount rules still apply correctly? Nobody — because you bypassed the root. The correct approach: call `order.updateLineQuantity(lineItemId, 5)`. The Order root receives the request, applies it to the internal line item, recalculates totals, re-evaluates discount rules, checks invariants, and either commits the change or rejects it with a domain exception. Every business rule is checked on every change. This guarantee disappears the moment you allow external code to reach in and modify children directly.

---

## Q9: Your system has an Order aggregate and a Payment aggregate. When an order is placed, you need to initiate payment processing. Describe how you connect these two aggregates without violating aggregate design rules.

### Key Points (self-grade checklist)
- [ ] Order publishes an OrderPlaced domain event after committing its transaction
- [ ] Payment aggregate subscribes to OrderPlaced and initiates processing in its own transaction
- [ ] No object references between Order and Payment — only ID references (orderId in Payment)
- [ ] The two operations happen in separate transactions (Rule 4: eventual consistency)
- [ ] Uses the outbox pattern to guarantee event delivery

### Red Flags
- Loading both aggregates and modifying them in one transaction
- Holding a direct object reference from Order to Payment
- Calling Payment synchronously from within Order's transaction

### Reference Answer
The connection is through domain events — the mechanism for cross-aggregate eventual consistency. Flow: (1) Order aggregate handles the PlaceOrder command, transitions to "placed" state, and commits its transaction. In the same transaction, the OrderPlaced event is written to an outbox table. (2) An event publisher reads the outbox and publishes OrderPlaced to the message broker. (3) The Payment aggregate's handler receives OrderPlaced (with orderId and amount), creates a new Payment entity referencing `orderId` (ID only, not object reference), and initiates processing in its own transaction. Two aggregates, two transactions, connected by an event. No shared transactions, no object references, no coupling beyond the event contract. If payment fails, a PaymentFailed event triggers compensation in Order (saga pattern).

---

## Q10: You are reviewing an aggregate design where the Product aggregate contains a list of all Reviews. The product has 50,000 reviews and growing. Loading takes 3 seconds. The developer says: "But I need to enforce the invariant that a customer can only review a product once." How do you redesign this?

### Key Points (self-grade checklist)
- [ ] Identifies the unbounded collection as violating Rule 2 (keep aggregates small)
- [ ] Separates Review into its own aggregate referencing `productId`
- [ ] For the uniqueness invariant: enforce via a unique constraint in the database (productId + customerId)
- [ ] Or: use a domain event (ReviewSubmitted) with a pre-check query before creating the Review aggregate
- [ ] Not all invariants must be enforced inside the aggregate — some are better enforced at the infrastructure level

### Red Flags
- Keeping all 50,000 reviews in the Product aggregate
- Saying "you cannot enforce the invariant without them being in the same aggregate"
- Not considering database-level constraints as an alternative enforcement mechanism

### Reference Answer
The 50,000-review collection makes the Product aggregate unloadable — a clear violation of "keep aggregates small." Review should be its own aggregate with references to `productId` and `customerId`. For the uniqueness invariant ("one review per customer per product"): this is a set-based constraint, not a transactional invariant within a single aggregate. Enforce it with a database unique constraint on (productId, customerId) in the Review table. The database rejects duplicates atomically without loading all reviews into memory. Alternatively, before creating a Review aggregate, query the repository to check existence. Not all business rules must live inside aggregates — constraints that span many instances (uniqueness, cardinality limits) are often better enforced at the persistence layer or via pre-checks, keeping aggregates small and fast.

---
