# Test — Microservices Architecture

> Source: *Fundamentals of Software Architecture*, Ch. 17
> Questions: 10 scenario-based

---

## Q1: Your company has 8 engineers on one team, and the CTO wants to adopt microservices because "Netflix does it." How do you counsel the CTO?

### Key Points (self-grade checklist)
- [ ] Directly states that microservices are not recommended for small teams (< 20 engineers)
- [ ] Explains the operational overhead: N deploys, N pipelines, distributed tracing, service mesh, saga orchestration
- [ ] Cites Conway's Law — one team will produce a coupled architecture regardless of the diagram
- [ ] Recommends modular monolith or service-based as better fits for team size
- [ ] Frames the advice in terms of outcomes, not ideology: "we'll ship slower, not faster"

### Red Flags
- Agreeing with the CTO because microservices are "modern"
- Not quantifying the operational tax relative to team size
- Failing to offer a concrete alternative architecture

### Reference Answer
I'd respectfully push back. Microservices impose significant operational overhead — each service needs its own CI/CD pipeline, monitoring, on-call rotation, and deployment infrastructure. For 8 engineers, that overhead will consume more engineering time than the independence benefits save. Conway's Law also applies: one team communicating freely will naturally produce a coupled system regardless of service boundaries. I'd recommend a modular monolith with well-defined internal boundaries, which gives us the modularity benefits without the distributed systems tax. We can always extract services later if we grow to multiple independent teams.

---

## Q2: You've inherited a system labeled "microservices" but teams can't deploy independently — every release requires a cross-team coordination meeting. What's wrong and how do you fix it?

### Key Points (self-grade checklist)
- [ ] Diagnoses this as a distributed monolith — the classic microservices anti-pattern
- [ ] Identifies probable causes: shared database, synchronous call chains, shared libraries with forced upgrades, or coupled schemas
- [ ] Explains the detection heuristic: if you need a release train or shared integration environment, you have a distributed monolith
- [ ] Proposes investigation: map the coupling points (shared DBs, sync call chains, shared deploys)
- [ ] Outlines fix strategy: database-per-service, async communication where possible, contract testing to decouple releases

### Red Flags
- Accepting the "microservices" label at face value and trying to fix with more services
- Not looking for shared databases as the most common cause
- Proposing to "just deploy independently" without fixing the underlying coupling

### Reference Answer
This is a distributed monolith — you have all the operational cost of distributed systems (network failures, serialization, multiple deploy pipelines) with none of the benefits (independent deployment, independent scaling, fault isolation). The root causes are likely: services sharing a database, long synchronous call chains where one service's downtime breaks others, or tightly-coupled schemas requiring coordinated changes. I'd start by mapping every shared database, every synchronous dependency, and every library that forces synchronized upgrades. Then systematically fix each: split shared databases, replace synchronous chains with async events where the caller doesn't need immediate results, and adopt contract testing so each service validates its own contracts independently.

---

## Q3: Your order service makes synchronous HTTP calls to the customer service, inventory service, and payment service to process an order. During peak traffic, the inventory service slows down and causes cascading timeouts across the entire system. How do you redesign this?

### Key Points (self-grade checklist)
- [ ] Identifies the problem: synchronous call chains create runtime coupling — one slow service blocks everything upstream
- [ ] Proposes async communication for operations that don't need immediate responses (inventory reservation, payment confirmation)
- [ ] Discusses circuit breakers to prevent cascading failures when a downstream service degrades
- [ ] Distinguishes between what needs sync (immediate user-facing queries) vs. async (commands and side effects)
- [ ] Mentions bulkhead pattern to isolate the impact of one slow dependency

### Red Flags
- Only suggesting "increase timeouts" (makes the problem worse, not better)
- Not distinguishing between sync-appropriate and async-appropriate interactions
- Ignoring resilience patterns (circuit breakers, bulkheads)

### Reference Answer
Synchronous call chains are a coupling anti-pattern — Service A blocks on B, which blocks on C, so C's latency becomes A's latency. I'd redesign by separating the interaction types. For order placement: publish an "OrderRequested" event and return immediately with "Order Pending." Inventory reservation and payment processing happen asynchronously, each in their own service with local transactions. The order service listens for "InventoryReserved" and "PaymentCompleted" events to advance the order state. For the synchronous path that remains (e.g., customer data lookup), add circuit breakers so that if customer service degrades, we fail fast with cached data rather than blocking the entire chain. Bulkheads isolate the connection pools so one slow dependency can't exhaust resources needed for other calls.

---

## Q4: A new engineer asks you: "If microservices need database-per-service, how do I generate a report that joins customer data with order data with inventory data?" What's your answer?

### Key Points (self-grade checklist)
- [ ] Acknowledges this is a genuine challenge — the cost of database-per-service isolation
- [ ] Presents multiple solutions: API composition, CQRS with read-side materialized views, data lake/warehouse for analytics
- [ ] Explains CQRS: services publish events, a read-side service consumes them and builds denormalized views optimized for queries
- [ ] Distinguishes operational queries (real-time, low latency) from analytical queries (batch, can be delayed)
- [ ] Notes that column replication (denormalizing key fields) is valid for simple cases

### Red Flags
- Saying "just use a shared database for reporting" (defeats the purpose)
- Only knowing one solution pattern
- Not distinguishing between real-time operational reporting and analytical reporting

### Reference Answer
Great question — this is the read-side cost of database-per-service. The solution depends on the query's requirements. For real-time operational queries (e.g., customer dashboard): use CQRS — each service publishes domain events, and a dedicated read service consumes them to build denormalized materialized views optimized for the specific query patterns you need. For analytical reporting (e.g., monthly revenue by region): stream events into a data warehouse (Snowflake, BigQuery) where analysts can JOIN freely without touching operational databases. For simple cases (order list showing customer name): column replication — copy `customer_name` into the order record at write time so the order service can display it without calling the customer service.

---

## Q5: You're building a new microservices system. A teammate says "we don't need Kubernetes — we can just run services on EC2." Another says "microservices without K8s is impossible." Who's right?

### Key Points (self-grade checklist)
- [ ] States clearly that Kubernetes is NOT required for microservices
- [ ] Lists alternatives: ECS, Nomad, bare EC2 with systemd, serverless functions
- [ ] Explains what K8s provides (service discovery, scaling, deployment automation) and that these can be achieved other ways
- [ ] Discusses the trade-off: K8s adds operational complexity but solves many microservices challenges natively
- [ ] Recommends based on team expertise and scale — K8s has a steep learning curve

### Red Flags
- Dogmatically requiring Kubernetes
- Dismissing the real operational challenges that K8s solves without offering alternatives
- Not considering team expertise as a factor

### Reference Answer
Neither extreme is right. Kubernetes is typical but not required — many successful microservice systems run on ECS, Nomad, or even bare EC2 with proper automation. What you actually need is: automated deployment per service, service discovery, health checking, and scaling. K8s bundles these elegantly but at the cost of significant operational complexity (cluster management, networking, storage, RBAC). If the team already knows K8s, great. If not, starting with ECS or even serverless (Lambda) for simpler services lets you focus on the microservices design challenges without simultaneously learning container orchestration. The architecture principles are the same regardless of the runtime platform.

---

## Q6: Your organization is migrating from a mainframe monolith directly to microservices. After 6 months, teams are struggling with distributed tracing, deployment coordination, and cascading failures. What went wrong?

### Key Points (self-grade checklist)
- [ ] Identifies the skipped intermediate step — jumping from monolith to microservices directly is an anti-pattern
- [ ] Recommends service-based architecture as the intermediate step (4-12 coarse services)
- [ ] Explains the operational maturity gap: mainframe teams don't have CI/CD, observability, or distributed systems experience
- [ ] Notes the study material's guidance: "don't go from mainframe to microservices — go service-based first"
- [ ] Proposes a recovery plan: consolidate struggling services into coarser services while building operational maturity

### Red Flags
- Blaming the teams rather than the architecture decision
- Proposing more tooling/training without addressing the fundamental granularity problem
- Not recognizing that service-based is a valid permanent destination

### Reference Answer
The mistake was skipping the intermediate step. Going from a mainframe monolith to microservices is like going from a bicycle to a Formula 1 car — the operational requirements are completely different. The team needs to build muscle for distributed systems operations (CI/CD per service, distributed tracing, circuit breakers, independent deployment) and that's best learned with 4-8 coarse-grained services, not 40 fine-grained ones. I'd recommend consolidating the most troubled services back into larger service-based boundaries while investing in observability and deployment automation. Once the team is operating those 6-8 services smoothly with independent deploys and good monitoring, we can evaluate whether further decomposition is warranted.

---

## Q7: Two teams each own a microservice, but both frequently need the other's data. Team A's service calls Team B's API 200 times per second, and vice versa. Latency is climbing and both teams are frustrated. What's your diagnosis?

### Key Points (self-grade checklist)
- [ ] Diagnoses a likely boundary error — the services are too coupled to be separate
- [ ] Considers whether the bounded contexts were drawn correctly (maybe these are one context)
- [ ] Evaluates solutions: merge the services, introduce async events with local caches, or redraw the boundary
- [ ] Mentions the performance cost of microservices (2-star rating) — network calls add latency that in-process calls don't
- [ ] Applies the integrator force: "tightly coupled data with frequent joins" suggests consolidation

### Red Flags
- Only suggesting "add caching" without questioning the boundary
- Defaulting to "services should never be merged" (granularity is reversible)
- Not considering that the bounded context boundary might be wrong

### Reference Answer
200 calls/second between two services in both directions is a strong signal that the boundary is wrong. These aren't independent bounded contexts — they're one context that was incorrectly split. I'd evaluate two options: first, merge them into one service (the simplest fix if the domain is actually one cohesive concept). Second, if there are legitimate reasons to keep them separate (different scaling needs, different teams), introduce async events with local read caches — each service publishes changes, the other caches what it needs locally, eliminating the synchronous round-trips. The key question for the teams: "Can you describe what each service does in one sentence without the other?" If not, they're one service.

---

## Q8: Your microservices system has 25 services. Each one implements its own auth token validation, logging format, retry logic, and metrics collection. Teams are implementing these differently, creating inconsistency and duplicated effort. What's your solution?

### Key Points (self-grade checklist)
- [ ] Identifies this as the "microservices tax" — cross-cutting concerns must be solved per-service
- [ ] Proposes sidecar pattern or service mesh (Istio, Linkerd) for infrastructure concerns
- [ ] Distinguishes between concerns suited for a sidecar (auth, retries, metrics, mTLS) and those needing shared libraries (logging format, domain validation)
- [ ] Explains the service mesh model: each service gets a proxy that handles cross-cutting infra without code changes
- [ ] Mentions OpenTelemetry for observability standardization across polyglot services

### Red Flags
- Proposing a centralized ESB-like component to handle all cross-cutting concerns (recreating the old problem)
- Saying "each team should just do it right" without providing shared tooling
- Not distinguishing between infra concerns (sidecar) and domain concerns (library)

### Reference Answer
This is the operational tax of microservices — every cross-cutting concern must be solved, and without coordination you get 25 inconsistent implementations. I'd address this in layers. For infrastructure concerns (auth validation, retries, circuit breakers, mTLS, metrics collection): deploy a service mesh like Linkerd or Istio — each service gets a sidecar proxy that handles these consistently without any code changes to the service. For application-level concerns (logging format, request tracing context propagation): provide a shared library per language with clear versioning, making adoption easy but not forced. For observability specifically: standardize on OpenTelemetry, which gives consistent tracing and metrics across all languages. The principle is: centralize the policy, distribute the enforcement.

---

## Q9: You need to decide whether communication between your Order service and Notification service should be synchronous or asynchronous. The notification sends an email confirmation after order placement. Walk me through your decision process.

### Key Points (self-grade checklist)
- [ ] Identifies this as clearly async-appropriate: the caller (Order) doesn't need Notification's result
- [ ] Applies the heuristic: "use sync for user-facing queries, async for commands and side effects"
- [ ] Email sending is a side effect — the user doesn't wait for the email to be sent before seeing their order confirmation
- [ ] Discusses benefits of async: Notification can be down without affecting order placement, can retry independently, can scale independently
- [ ] Notes that making this synchronous would couple order placement availability to the email system

### Red Flags
- Choosing synchronous because "it's simpler"
- Not considering what happens if the notification service is down during sync call
- Treating all inter-service communication the same way

### Reference Answer
This is a textbook case for async communication. The order placement workflow shouldn't block on email sending — the user cares that their order was placed, not that the email was sent in the same millisecond. I'd have the Order service publish an "OrderPlaced" event to a message queue. The Notification service subscribes and sends the email when it's ready. Benefits: if Notification is temporarily down, orders still work (the events queue up and process when it recovers). If email sending is slow, it doesn't affect order latency. If we need to scale — say during a promotion with 10x orders — we scale the notification consumers independently. The principle is: async for side effects where the caller doesn't need the result to proceed.

---

## Q10: Your platform has 40 microservices and a production incident occurs. The user reports that "checkout is slow." How do you diagnose which service is the bottleneck?

### Key Points (self-grade checklist)
- [ ] Emphasizes distributed tracing as the primary diagnostic tool (OpenTelemetry, Jaeger, Zipkin)
- [ ] Explains how a trace ID propagates through all service calls for a single request, showing latency at each hop
- [ ] Mentions the prerequisite: you must have invested in observability infrastructure before incidents
- [ ] Discusses the three pillars: traces (request flow), metrics (per-service latency/error rates), logs (correlated by trace ID)
- [ ] Notes that without this infrastructure, debugging 40-service systems is "essentially guessing"

### Red Flags
- Suggesting "check each service's logs one by one" (doesn't scale to 40 services)
- Not mentioning distributed tracing
- Not acknowledging that observability must be built proactively, not reactively

### Reference Answer
With 40 services, you need distributed tracing — it's non-negotiable for microservices at this scale. I'd pull up the trace for a slow checkout request in Jaeger or Tempo, which shows the full call graph with latency at each hop. The waterfall view immediately reveals which service is the bottleneck (e.g., payment service taking 4 seconds instead of 200ms). I'd then drill into that service's metrics: is it CPU-bound, waiting on a downstream dependency, or saturating its database connection pool? Critically, this only works if we've invested in observability infrastructure proactively — OpenTelemetry instrumentation across all services, centralized trace storage, and metrics dashboards. Without it, debugging 40 services is guessing.

---
