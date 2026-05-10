# Test — Component-Based Decomposition Patterns

> Source: *Software Architecture: The Hard Parts*, Ch. 4-5
> Questions: 10 scenario-based

---

## Q1: Your team wants to jump straight from their monolith to microservices by extracting services immediately. Based on the component decomposition patterns, why is this dangerous and what should they do first?

### Key Points (self-grade checklist)
- [ ] Identifies this as the most common modernization failure — extracting from a tangled monolith produces a distributed monolith
- [ ] Explains that patterns 1-5 must happen BEFORE pattern 6 (crossing the network boundary)
- [ ] States the principle: most decomposition work happens while still a monolith
- [ ] Describes what goes wrong: same coupling as before, but now with network latency, serialization overhead, and partial failure modes
- [ ] Proposes the ordered approach: identify, gather common, flatten, map dependencies, create domains, THEN extract services

### Red Flags
- Supporting immediate extraction without mentioning the prerequisite steps
- Not knowing the six-pattern sequence
- Treating "going distributed" as the first step rather than the last

### Reference Answer
Jumping from a tangled monolith directly to services is the most common modernization failure. You get a distributed monolith: the same coupling you had before, but now with network latency, serialization overhead, and partial failure modes on top. The component decomposition patterns prescribe an order of operations: first reshape the monolith (identify components, consolidate common logic, flatten hierarchies, map dependencies, group into domains), then — only when boundaries are clean — extract to services. The first five patterns create a clean modular monolith; only the sixth crosses the network. The moment you go distributed should be anticlimactic because the hard work of untangling is already done. If your team skips patterns 1-5, they'll discover their service boundaries don't match domain boundaries — and redrawing distributed boundaries is much harder than redrawing monolith package boundaries.

---

## Q2: You're analyzing a monolith and discover one component (ReportingModule) has 12,000 lines of code while the average component has 800 LOC. What does this tell you and what do you do?

### Key Points (self-grade checklist)
- [ ] Identifies this as Pattern 1 (Identify and Size Components) — the 12K LOC component is a 15x outlier
- [ ] Applies the rule of thumb: largest component should be no more than ~2x the average
- [ ] Diagnoses that the component almost certainly contains multiple responsibilities that should be separated
- [ ] Proposes splitting before extraction — this giant must be broken into sub-components first
- [ ] Notes that extracting a 12K LOC monolithic component as-is would just create a monolithic service

### Red Flags
- Treating all components as ready for extraction regardless of size
- Extracting the 12K LOC component as one service
- Not questioning what responsibilities are hidden inside the oversized component

### Reference Answer
A 12,000 LOC component in an 800 LOC average system is a 15x outlier — it's almost certainly doing multiple things and must be split before any extraction attempt. Pattern 1 (Identify and Size Components) says the largest should be no more than ~2x average. I'd analyze ReportingModule to find its internal responsibilities: perhaps it contains report generation, data aggregation, scheduling, and export formatting — each of which could be its own component. Extracting it as-is would just produce a "reporting monolith" service that has all the same internal coupling problems. Split first: decompose into 4-5 right-sized components (Report Generation, Data Aggregation, Report Scheduler, Export Formatter), then during Pattern 5 (Create Component Domains) decide whether they form one domain or multiple.

---

## Q3: During Pattern 2 (Gather Common Domain Components), a team member proposes consolidating all validation logic across the system into a single "Validation Component." Why might this be problematic?

### Key Points (self-grade checklist)
- [ ] Distinguishes between truly common logic (same implementation) and superficially similar logic (same pattern, different rules)
- [ ] Explains the "Watch out" warning: over-collecting creates the very god-component you're fighting
- [ ] Notes that validation rules are domain-specific — order validation differs from customer validation even if the pattern looks similar
- [ ] Contrasts with good consolidation candidates: audit logging (truly the same across domains), configuration loading
- [ ] States the principle: common does NOT equal universal

### Red Flags
- Supporting the consolidation without examining whether the logic is truly identical
- Not distinguishing between shared patterns and shared implementations
- Creating a god-component in the name of "reducing duplication"

### Reference Answer
This is the over-collection trap Pattern 2 warns about. "Validation" is a pattern all domains use, but each domain has completely different validation rules — order validation (check inventory, verify pricing) has nothing in common with customer validation (check email format, verify address) except that both "validate." Consolidating them creates a god-component that every domain depends on, changes whenever ANY domain's rules change, and couples unrelated teams. Good consolidation candidates are truly identical implementations: audit logging (every service logs actions the same way), authentication token parsing, or configuration loading. The test: would this common component change for the same reason across all consumers? If yes, consolidate. If each consumer needs different behavior, keep separate.

---

## Q4: You've completed Pattern 4 (Determine Component Dependencies) and your dependency graph shows a cycle: Order depends on Customer, Customer depends on Billing, and Billing depends on Order. What's the impact and how do you break it?

### Key Points (self-grade checklist)
- [ ] Identifies cyclic dependencies as a must-break-before-extraction blocker
- [ ] Explains why: a cycle means all three components form a single "quantum" — they can't be deployed independently
- [ ] Proposes solutions: introduce an interface/abstraction to break one edge, extract the shared concept that creates the cycle, or merge the cyclic components
- [ ] Investigates the root cause: what specific reference creates each edge? Often one edge is a weak dependency that can be eliminated
- [ ] Notes that cyclic dependencies become circular runtime calls in a distributed system — causing deadlocks or infinite loops

### Red Flags
- Ignoring the cycle and extracting anyway
- Not understanding why cycles prevent independent deployment
- Only proposing "merge them" without considering other options

### Reference Answer
Cyclic dependencies mean Order, Customer, and Billing form a single deployment quantum — they can't be separated because each transitively depends on all the others. If extracted as-is, you'd get circular runtime calls (A calls B calls C calls A) or at minimum coordinated deployments defeating the purpose of separation. To break it: first, identify which edges are essential and which are incidental. Often one reference is weak — maybe Billing only references Order for a single notification, which could be replaced with an event. Options: (1) introduce an interface/event to replace the weakest dependency edge, (2) extract the shared concept causing the cycle into its own component (maybe "Account" sits between all three), or (3) if they're truly inseparable, accept they're one domain and keep them together. Break the cycle in the monolith before going distributed.

---

## Q5: After grouping components into domains (Pattern 5), you find that the "Order" domain and "Customer" domain share significant logic around "customer preferences during checkout." Both domains claim ownership. How do you resolve this?

### Key Points (self-grade checklist)
- [ ] Recognizes this as the "tightly entangled domains" signal — a missing domain needs to be extracted
- [ ] Proposes extracting a "Checkout" or "Shopping" domain that sits between Order and Customer
- [ ] Applies the test: components that change together frequently should be in the same domain
- [ ] Notes that cross-domain dependencies should be few and explicit — shared logic between domains is a boundary error
- [ ] Validates by asking: "Does checkout preference logic change when orders change, when customers change, or independently?"

### Red Flags
- Arbitrarily assigning the shared logic to one domain without analysis
- Duplicating the logic in both domains
- Not recognizing this as a signal of a missing domain

### Reference Answer
When two domains are tightly entangled around a shared concept, it usually means you've found a missing domain — extract it. "Customer preferences during checkout" isn't purely Order logic (it changes when checkout flow changes) and isn't purely Customer logic (it's specific to the shopping context, not all customer interactions). I'd extract a "Checkout" domain that owns the preference-resolution logic, the cart, and the checkout flow. Order domain calls Checkout to get preference-resolved order details; Customer domain provides raw preference data to Checkout. The test: does this logic change when orders change? When customer profiles change? Or when the checkout experience changes? If it's the last one, it has its own change cadence and deserves its own domain.

---

## Q6: You've completed all five restructuring patterns and have a clean modular monolith with well-defined domain boundaries. A stakeholder asks: "We've spent 4 months restructuring and we still don't have microservices. Are we behind schedule?" How do you respond?

### Key Points (self-grade checklist)
- [ ] Explains that patterns 1-5 ARE the hard work — the actual extraction (Pattern 6) is now straightforward
- [ ] Frames the monolith restructuring as risk reduction: extraction will be anticlimactic because boundaries are clean
- [ ] Notes that service-based (4-12 services) is the natural first distributed step, not full microservices
- [ ] Contrasts with what would have happened without restructuring: distributed monolith, 6 more months of fixing coupling issues in production
- [ ] Reassures that the investment front-loads the difficult decisions, making the rest predictable

### Red Flags
- Apologizing for the timeline without defending the approach
- Skipping remaining patterns to "catch up"
- Not explaining the value of the work already done

### Reference Answer
We're exactly on schedule — in fact, we've completed the hardest part. Patterns 1-5 untangle the code, map dependencies, and establish clean domain boundaries. This is where 80% of the intellectual and risk-reduction work happens. Pattern 6 (actually extracting services) is now straightforward: package each domain with its data access layer, expose an API, deploy independently. Without these 4 months of restructuring, we'd have extracted services with tangled boundaries and spent the next 6 months fighting a distributed monolith in production — same coupling, worse debugging. The extraction itself should take 2-3 weeks per domain because the boundaries are already clean. We've de-risked the entire migration.

---

## Q7: Your dependency analysis (Pattern 4) reveals that the "Auth" component has 15 other components depending on it (high fan-in). What are the implications for your eventual service extraction?

### Key Points (self-grade checklist)
- [ ] Identifies Auth as a high-fan-in component that will become a high-traffic service and potential bottleneck
- [ ] Notes that it becomes a critical path component — if Auth goes down, 15 services are affected
- [ ] Proposes mitigations: make it extremely reliable (redundancy, caching), consider sidecar pattern for auth checks
- [ ] Evaluates whether some dependencies could be reduced (e.g., JWT validation done locally without calling Auth service)
- [ ] Plans for Auth service to receive commensurate investment: robust testing, multi-AZ, aggressive caching, dedicated team

### Red Flags
- Treating Auth like any other service despite being a system-wide dependency
- Not planning for the traffic concentration and availability requirements
- Extracting Auth without planning for the cascading failure scenario

### Reference Answer
A high-fan-in component becomes the most critical service in your distributed system. When 15 services depend on Auth, it receives 15x concentrated traffic, becomes a system-wide single point of failure, and its team becomes the organizational bottleneck. Before extraction, I'd plan for this: (1) evaluate whether Auth actually needs to be a synchronous service — JWT validation can be done locally by each service using the public key, reducing runtime dependency. (2) If Auth must be a service (for token issuance, session management), invest heavily in reliability: multi-AZ deployment, aggressive caching, sub-10ms response times. (3) Consider the sidecar pattern: Auth logic runs as a local sidecar in each service's pod, eliminating the network hop while maintaining centralized policy control. High fan-in deserves disproportionate reliability investment.

---

## Q8: A component in your monolith has high fan-out — it calls 10 other components. What does this tell you about the component, and how does it affect extraction planning?

### Key Points (self-grade checklist)
- [ ] Identifies this as an integration or orchestration component — it "knows too much" about the system
- [ ] Notes that when extracted, it becomes a service that must handle 10 potential failure points
- [ ] Plans for robust resilience patterns: circuit breakers, retries, fallbacks, bulkheads for each dependency
- [ ] Questions whether it's doing too much: should it be split, or is it a legitimate orchestrator?
- [ ] Notes the compound failure probability: with 10 dependencies, the probability of all being healthy drops significantly

### Red Flags
- Extracting it without planning for resilience against 10 potential failures
- Not questioning whether a 10-dependency component should be split
- Ignoring the operational complexity of a service with 10 downstream dependencies

### Reference Answer
A high-fan-out component is either a legitimate orchestrator (it coordinates a complex workflow) or a "god component" that does too much. Either way, extraction is complex: when it becomes a service calling 10 other services, each call is a potential failure point. The compound reliability is 0.99^10 = 0.90 — meaning 10% of requests will hit at least one failure. Before extraction, I'd first question: are all 10 dependencies actually needed for every request, or does it handle multiple unrelated workflows? If the latter, split it. If it's a legitimate orchestrator, plan for robust resilience: circuit breakers on each dependency, bulkheads to prevent one slow service from exhausting resources, fallback strategies for each failure case, and timeout budgets that sum to less than the user-facing SLA. This service needs the most sophisticated error handling in your system.

---

## Q9: You're at Pattern 6 (Create Domain Services) and your team is debating whether to extract all 6 domains simultaneously or one at a time. What's your recommendation?

### Key Points (self-grade checklist)
- [ ] Strongly recommends one at a time (incremental extraction)
- [ ] Explains why: each extraction is a learning experience that improves the next one
- [ ] Notes that the system stays running throughout — no big-bang cutover risk
- [ ] Proposes starting with the domain that has the fewest cross-domain dependencies (lowest risk)
- [ ] Validates each extraction in production before moving to the next — stop and ship if needed

### Red Flags
- Proposing simultaneous extraction of all domains (big-bang approach)
- Not considering which domain to extract first based on risk/dependency analysis
- Not acknowledging that each extraction teaches you something

### Reference Answer
Extract one domain at a time, starting with the lowest-risk, least-dependent domain. Reasons: First, each extraction is a learning experience — you'll discover unexpected issues (data synchronization, auth propagation, latency changes) that inform how you extract the next one. Second, the system remains fully operational throughout — if something goes wrong with one extraction, you haven't disrupted everything. Third, you can stop at any point with a working system. Start with the domain that has the fewest incoming dependencies and the cleanest data boundary. Deploy it, run it in production for 2-4 weeks, validate everything works, document what you learned, then extract the next domain using those learnings. You'll probably find that domains 5 and 6 extract in half the time of domain 1 because you've built the muscle.

---

## Q10: After completing the six patterns, you've extracted 5 domain services from the monolith. A stakeholder asks when you'll move to "real microservices" (50+ services). How do you respond?

### Key Points (self-grade checklist)
- [ ] Explains that service-based (4-12 services) is a valid architecture — not a waypoint
- [ ] Notes the study material's guidance: "Stay here a while. Service-based gives independent deployment and scaling without full operational complexity"
- [ ] Lists criteria for going further: substantially different scaling needs within a service, multiple teams within one service domain, different deployment cadences within a service
- [ ] Explains that not every system needs to become microservices — many organizations find service-based is enough
- [ ] Frames it as a cost/benefit decision: further decomposition adds operational complexity; does the benefit justify it?

### Red Flags
- Automatically planning for 50 microservices without justification
- Treating service-based as "not done yet" rather than a valid destination
- Not evaluating whether further decomposition provides concrete benefit

### Reference Answer
Five domain services is service-based architecture — and it may be exactly where we should stay. Service-based gives us independent deployment, independent scaling, and fault isolation without the full microservices operational tax (50 pipelines, 50 on-call rotations, distributed tracing across 50 services). We should only split further if specific drivers emerge: one service has a component that needs 10x scale while the rest doesn't, or multiple teams within one service domain need independent release cadences. The question isn't "when do we get to 50 services?" but "what concrete problem would the 6th service solve?" Many successful organizations run permanently on 5-10 well-drawn services. Going further without a specific driver just adds operational cost without proportional benefit.

---
