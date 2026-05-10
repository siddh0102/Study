# Test — Splitting the Monolith

> Source: *Monolith to Microservices*, Sam Newman, Ch. 3
> Questions: 10 scenario-based

---

## Q1: You are migrating a monolithic e-commerce platform. The Loyalty Points feature is deeply embedded in the order processing pipeline — called from 15 different places in the codebase. It is not reachable via any HTTP endpoint directly. Which migration pattern do you choose and why?

### Key Points (self-grade checklist)
- [ ] Identifies that the functionality is deep inside the monolith, not reachable from the perimeter
- [ ] Selects Branch by Abstraction because Strangler Fig requires perimeter interception
- [ ] Describes the five steps: create interface, refactor callers to use it, create new implementation behind toggle, flip toggle, clean up
- [ ] Mentions feature toggles for safe rollback
- [ ] Notes that this requires ability to modify the monolith source code

### Red Flags
- Choosing Strangler Fig without explaining why perimeter interception is not possible
- Proposing to rewrite all 15 call sites at once (big-bang within the monolith)
- Not mentioning rollback strategy

### Reference Answer
Since Loyalty Points is called from 15 internal code paths and has no external HTTP surface, Strangler Fig cannot intercept it at the perimeter. Branch by Abstraction is the right pattern: I would create an interface (ILoyaltyCalculator), refactor all 15 callers to depend on that interface, build a new implementation that delegates to an external Loyalty microservice (dormant behind a feature toggle), then flip the toggle. If anything fails, the toggle reverts to the old implementation instantly. The rest of the team keeps shipping features because the interface hides the migration in progress.

---

## Q2: Your team has successfully deployed a new Payment Service using Strangler Fig, but leadership asks: "What happens if the new service has a critical bug on Friday evening?" Walk them through the rollback story.

### Key Points (self-grade checklist)
- [ ] Explains that the monolith is still running — it has not been decommissioned
- [ ] Rollback is a proxy/routing configuration change, not a code deployment
- [ ] Takes seconds, not hours — no downtime for users
- [ ] Emphasizes separation of deployment from release (service is deployed; release is the routing decision)
- [ ] Notes this is the fundamental advantage of Strangler Fig over big-bang rewrites

### Red Flags
- Describing a code rollback/redeploy process instead of a routing revert
- Not knowing that the monolith stays alive during migration
- Suggesting rollback requires data migration reversal

### Reference Answer
The beauty of Strangler Fig is trivial rollback. The monolith is still running — it never stopped. If the Payment Service has a critical bug, we revert one proxy routing rule to point payment traffic back to the monolith. This is a configuration change that takes effect in seconds. No code deployment, no data reversal, no downtime. Users never notice. This is why we separate deployment (the service exists in production) from release (the service receives traffic). The routing layer gives us a zero-cost safety net, which is exactly why we chose this pattern.

---

## Q3: You are extracting an insurance claims adjudication module that handles $50M in annual payouts. An error in the migration could cause incorrect payments. Which pattern provides the highest confidence, and how would you implement it?

### Key Points (self-grade checklist)
- [ ] Recommends Parallel Run because correctness is critical (financial domain)
- [ ] Describes running both old and new implementations simultaneously, comparing results
- [ ] Only one implementation is the source of truth at any time
- [ ] Mentions using a Spy for irreversible side effects (actual payments)
- [ ] References GitHub's Scientist library as a comparison harness tool

### Red Flags
- Choosing Strangler Fig alone without a verification layer for a financial system
- Not addressing how to handle side effects during parallel execution
- Suggesting "just test it well" is sufficient for $50M in payouts

### Reference Answer
For a $50M financial system where incorrect payments are unacceptable, I would use Parallel Run on top of the primary migration pattern. Both the monolith and the new service process every claim simultaneously. The monolith remains the source of truth (payments go through it), while the new service runs in shadow mode. A comparison harness (like GitHub's Scientist) verifies functional equivalence — same inputs produce same outputs — and checks latency/error rates. For the actual payment side effect, I would use a Spy that logs what the new service would have paid without executing it. Only after sustained 100% agreement do we switch the source of truth.

---

## Q4: Your monolith exposes a SOAP API that returns order confirmation responses. Product wants to add a new feature: loyalty points awarded on every purchase. You cannot modify the monolith code (outsourced, contract restrictions). How do you add this capability?

### Key Points (self-grade checklist)
- [ ] Identifies Decorating Collaborator as the pattern — adds behavior without modifying monolith
- [ ] Describes placing a proxy that intercepts the order confirmation response
- [ ] The proxy inspects the response (order total, customer ID) and triggers the Loyalty Service
- [ ] Notes the constraint: request/response must contain enough info for the new behavior
- [ ] Mentions that if data is insufficient, CDC might be needed instead

### Red Flags
- Suggesting modifications to the monolith when the constraint says it cannot be changed
- Not considering whether the response contains sufficient data for the loyalty calculation
- Building the loyalty logic directly into the proxy (proxy should stay thin)

### Reference Answer
Since we cannot modify the monolith, Decorating Collaborator is perfect. I would place a proxy between clients and the monolith. When the monolith returns an "Order Confirmed" response, the proxy inspects it — extracting order total and customer ID — and calls a new Loyalty Service to award points. The monolith has no awareness this is happening. Key constraint: the response must contain enough data for the loyalty calculation. If it does not (e.g., we need product categories to determine point multipliers), we would need Change Data Capture to access that data from the database instead. Keep the proxy logic thin — if it grows complex, extract it into its own service.

---

## Q5: An engineer proposes using Change Data Capture (CDC) to react to changes in the monolith's database. What are the trade-offs, and when would you advise against it?

### Key Points (self-grade checklist)
- [ ] Explains CDC reads the database transaction log — no monolith code changes needed
- [ ] Identifies the key trade-off: coupled to the monolith's database schema
- [ ] Notes that schema changes break the CDC pipeline (invisible coupling)
- [ ] Lists implementation options: transaction log polling (Debezium), triggers (avoid at scale), batch delta copier
- [ ] Advises against it when you CAN modify the monolith code (API-based events are cleaner)

### Red Flags
- Not mentioning schema coupling as a risk
- Recommending database triggers as the primary approach
- Not distinguishing CDC from application-level event publishing

### Reference Answer
CDC is powerful when you cannot modify the monolith — it lets you react to data changes via the transaction log without touching application code. Tools like Debezium read DB2 journals or PostgreSQL WAL with zero application-level changes. The primary trade-off is schema coupling: if the monolith's DBA renames a column or restructures a table, your CDC pipeline breaks silently. I would advise against CDC when you CAN modify the monolith code — in that case, publishing domain events via an API is cleaner and decoupled from schema internals. CDC is best as a bridge pattern for black-box systems, not a permanent architecture.

---

## Q6: You have chosen Strangler Fig for your migration. The monolith uses a custom binary protocol over TCP (not HTTP). How does this change your implementation approach?

### Key Points (self-grade checklist)
- [ ] Acknowledges that Strangler Fig works with any protocol — it is not HTTP-specific
- [ ] Discusses proxy options for non-HTTP: service mesh sidecar (Envoy), content-based message router
- [ ] Suggests pushing protocol translation into the service (support both old protocol + new), not the proxy
- [ ] Warns against building a smart custom proxy that becomes a new monolith at the edge
- [ ] Mentions "keep pipes dumb, endpoints smart" principle

### Red Flags
- Assuming Strangler Fig only works with HTTP
- Building a complex protocol-translating proxy that accumulates business logic
- Suggesting the entire system must be rewritten to use HTTP before migration can start

### Reference Answer
Strangler Fig is protocol-agnostic — HTTP is just the most common case. For a custom TCP protocol, I would use a service mesh sidecar (like Envoy) as the routing layer, or build a thin TCP proxy that routes based on message type. The critical principle is "keep pipes dumb, endpoints smart." If protocol translation is needed (old binary to new gRPC), push it into the new service — have it support both protocols during transition rather than making the proxy do translation. A proxy that accumulates protocol logic and business rules becomes a new monolith at the edge. Each migrated capability learns to speak the old protocol temporarily until all clients are migrated.

---

## Q7: During a Branch by Abstraction migration, the feature toggle has been live for 2 weeks routing to the new microservice. Everything looks stable. An engineer asks: "Can we delete the old code now?" What is your guidance?

### Key Points (self-grade checklist)
- [ ] Advises waiting longer — 2 weeks may not cover all edge cases (month-end processing, quarterly reports)
- [ ] Explains that the old code is the rollback safety net until migration is fully confirmed
- [ ] Recommends criteria for deletion: sustained production traffic, all edge cases exercised, no rollbacks needed
- [ ] Notes that cleanup (Step 5) is important — dead code accumulates if never removed
- [ ] Suggests setting a concrete "sunset date" rather than leaving old code indefinitely

### Red Flags
- Advising immediate deletion after 2 weeks without considering edge cases
- Leaving old code forever "just in case" without a plan to remove it
- Not having criteria for what "confirmed stable" means

### Reference Answer
Two weeks is encouraging but likely insufficient — have we hit month-end batch processing, payroll cycles, or other periodic edge cases? My guidance: define explicit deletion criteria upfront. For example: 4 weeks of production traffic with zero rollbacks, all known edge cases exercised (month-end, peak load), and the team is comfortable with observability on the new path. Set a sunset date (say, 6 weeks from toggle-flip). If criteria are met, clean up the old implementation AND the abstraction layer if possible. Dead code left indefinitely becomes confusing for future developers and a maintenance burden.

---

## Q8: You are migrating a batch-processing system that runs nightly ETL jobs with no HTTP interface. A colleague suggests Strangler Fig. Do you agree? What alternatives exist?

### Key Points (self-grade checklist)
- [ ] Explains that Strangler Fig is difficult for batch systems because there is no request/response flow to intercept
- [ ] Identifies that batch systems lack the "perimeter" that Strangler Fig requires
- [ ] Suggests Parallel Run as the primary pattern — run old and new batch jobs, compare outputs
- [ ] Mentions Change Data Capture as an alternative (react to data written by the batch job)
- [ ] Notes that if the batch reads from files, you could intercept at the file level (FTP adapter)

### Red Flags
- Blindly applying Strangler Fig without recognizing the batch-processing limitation
- Not offering any alternative patterns
- Suggesting a big-bang rewrite as the only option for batch systems

### Reference Answer
Strangler Fig is problematic for batch systems because it relies on intercepting requests at the perimeter — batch jobs have no request/response flow to route. I would not use it here. For a nightly ETL, I would recommend Parallel Run: execute both old and new batch jobs on the same input data, compare outputs for functional equivalence and performance. Once the new job produces identical results over multiple cycles, switch the source of truth. Alternatively, CDC could capture the output of the batch job's database writes and feed a new streaming implementation. If the batch reads input files, a file-level adapter (intercept the upload, feed both old and new) approximates Strangler Fig's routing concept.

---

## Q9: Your team is about to extract the Notifications bounded context from the monolith. Someone suggests rewriting it from scratch in a new language (Rust). Another argues for copying the existing well-tested Java code. How do you decide?

### Key Points (self-grade checklist)
- [ ] References Newman's guidance: if existing code is well-factored and well-tested, prefer copying over rewriting
- [ ] Notes that reimplementation is acceptable if scope is days/weeks, not months
- [ ] Considers whether the language change serves a real goal (performance, team skills) or is resume-driven
- [ ] Advises leaving the original code in the monolith as a rollback option until migration is confirmed
- [ ] Weighs risk: rewrite introduces behavioral unknowns; copy preserves known-good behavior

### Red Flags
- Choosing rewrite purely for technology novelty without business justification
- Copying tangled code that brings coupling along with it
- Not considering rollback implications of either choice

### Reference Answer
If the existing Java Notifications code is well-factored and well-tested, copying it to the new service is lower risk — you preserve known-good behavior and can focus purely on the extraction concerns (API design, deployment, data ownership). A rewrite in Rust introduces two unknowns simultaneously: new service boundaries AND new implementation. Only justify a rewrite if there is a concrete requirement that demands it (e.g., notifications need sub-millisecond latency that Java cannot deliver). If scope is small (days/weeks), a rewrite is acceptable. Either way, leave the monolith's notification code intact as a rollback path until the new service proves itself in production under real load.

---

## Q10: You are selecting a migration pattern for extracting customer authentication from a legacy system. You can modify the monolith's code, the functionality is called from the login endpoint (HTTP), and getting authentication wrong locks users out. Walk through your decision process using the pattern selection flowchart.

### Key Points (self-grade checklist)
- [ ] Starts the flowchart: Can you intercept at perimeter? Yes (HTTP login endpoint) → Strangler Fig is candidate
- [ ] Asks: Is this high-risk? Yes (authentication errors lock users out) → Add Parallel Run for verification
- [ ] Describes the combined approach: route via proxy + shadow-run both implementations + compare results
- [ ] Mentions that since you CAN modify the monolith, Branch by Abstraction is also available if internal changes are needed
- [ ] Emphasizes incremental rollout: perhaps by user segment or percentage-based traffic splitting

### Red Flags
- Not identifying authentication as high-risk
- Choosing only one pattern without considering combining patterns
- Not planning for the failure mode (users locked out)

### Reference Answer
Walking the decision flowchart: Authentication is reachable at the HTTP perimeter (login endpoint), so Strangler Fig applies. But authentication is high-risk — errors lock users out — so I overlay Parallel Run for verification. Implementation: insert a proxy at the login endpoint. Build the new auth service. Run both simultaneously: the monolith handles real logins while the new service processes the same credentials in shadow mode. Compare results (same accept/reject decisions, acceptable latency). Only after sustained agreement, start routing a percentage of traffic to the new service (canary). If any deviation, roll back to monolith instantly via proxy rules. The combination of Strangler Fig + Parallel Run gives both incremental migration AND mathematical confidence for a high-stakes capability.

---
