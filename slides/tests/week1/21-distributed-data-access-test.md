# Test — Distributed Data Access Patterns

> Source: *Software Architecture: The Hard Parts*, Ch. 10 — "Distributed Data Access"
> Questions: 10 scenario-based

---

## Q1: You've decomposed a monolithic e-commerce system into Order Service and Customer Service. The Order Service needs customer name and email for order confirmation emails. Currently it makes a synchronous REST call to Customer Service for every order placed. During Black Friday, the Customer Service starts responding slowly, causing order placement latency to spike to 8 seconds. How would you fix this, and what trade-offs do you weigh?

### Key Points (self-grade checklist)
- [ ] Identifies this as a classic inter-service communication coupling problem (Pattern 1 breaking under load)
- [ ] Proposes moving to Column Schema Replication or Replicated Caching to remove the runtime dependency
- [ ] Discusses that customer name/email rarely changes, making eventual consistency perfectly acceptable here
- [ ] Mentions the event-driven sync mechanism (Customer Service publishes change events, Order Service subscribes)
- [ ] Acknowledges the cold-start/backfill problem if switching to a cache and how to handle it

### Red Flags
- Suggesting a shared database between Order and Customer services (violates data ownership)
- Not acknowledging that the chosen solution introduces eventual consistency
- Proposing only "scale up Customer Service" without considering architectural alternatives

### Reference Answer
This is a runtime coupling problem — Order Service has a hard dependency on Customer Service availability. Since customer name and email change rarely, I would introduce Column Schema Replication: replicate those two fields into Order Service's database via an event subscription. Customer Service publishes a CustomerUpdated event; Order Service maintains a local copy. This removes the runtime dependency entirely — orders can be placed even if Customer Service is down. The trade-off is eventual consistency (a name change might take seconds to propagate), but for order confirmation emails, that staleness window is acceptable. I would keep the sync call as a fallback for cache-miss scenarios during the initial migration.

---

## Q2: Your team is building a product catalog service that 12 other microservices need to query for product details (name, price, category). Currently each service makes REST calls to the catalog. You're seeing 50,000 requests/second to the catalog API and it's becoming a bottleneck. Walk me through how you'd solve this and what patterns you'd consider.

### Key Points (self-grade checklist)
- [ ] Identifies Replicated Caching as the primary pattern for high-throughput reads
- [ ] Discusses that product catalog data is read-heavy and tolerates seconds/minutes of staleness
- [ ] Mentions event-driven cache population (CDC or domain events from Catalog Service)
- [ ] Considers Data Domain pattern and explains why it may or may not apply here
- [ ] Discusses cache invalidation strategy (TTL, event-driven refresh, or hybrid)

### Red Flags
- Suggesting only "add more instances of catalog service" without addressing the architectural pattern
- Not recognizing that 50K RPS to a single service indicates a design problem, not just a scaling problem
- Ignoring the cold-start problem when proposing caching

### Reference Answer
With 12 consumers at 50K RPS, this is a textbook case for Replicated Caching. Product catalog data is read-heavy and tolerates short staleness — prices might update hourly, not per-second. I would have each consuming service maintain a local Redis cache populated via events from the Catalog Service. When products change, Catalog publishes a ProductUpdated event; consumers refresh their local cache. This reduces catalog API load by 95%+ and gives sub-millisecond reads. The trade-off is bounded staleness and cache warm-up complexity. I'd also evaluate whether the catalog deserves a Data Domain service if its data truly belongs to no single bounded context, but that is an organizational decision more than a performance one.

---

## Q3: You're working on a financial services platform where regulatory requirements mandate that account balance queries must always return the most current value — no stale reads allowed. However, the Account Service is experiencing availability issues. Another team's Transaction Service needs the current balance to validate transactions. How do you reconcile real-time data requirements with availability?

### Key Points (self-grade checklist)
- [ ] Recognizes the fundamental tension between real-time freshness and fault tolerance
- [ ] Acknowledges that Column Schema Replication and Replicated Caching are unsuitable here due to staleness
- [ ] Proposes Inter-Service Communication as the necessary pattern given the real-time requirement
- [ ] Discusses mitigations for the availability problem: circuit breakers, retries, HA clustering of Account Service
- [ ] Mentions the option of a Data Domain pattern if "account balance" is truly a shared concept

### Red Flags
- Suggesting eventual consistency for financial balance checks without acknowledging the regulatory constraint
- Not recognizing that this scenario has no perfect solution — you must accept the coupling
- Proposing a cache without addressing the freshness requirement

### Reference Answer
When regulation mandates real-time data, you cannot use replication or caching patterns — the staleness they introduce violates the requirement. Inter-Service Communication is the only viable pattern here. The trade-off is explicit: Transaction Service has a hard runtime dependency on Account Service. To mitigate availability risk, I would invest heavily in Account Service reliability — active-active deployment, circuit breakers in Transaction Service with a "reject transaction" fallback rather than serving stale data. If multiple services need real-time balance, I might extract balance into a dedicated Data Domain service with its own HA guarantees. The key insight is that some data characteristics leave you no architectural choice — you must accept the coupling and engineer for reliability instead.

---

## Q4: A team has implemented Column Schema Replication to keep customer addresses in the Shipping Service's database. They sync via events from Customer Service. However, they're now reporting that 5% of shipments go to stale addresses because address changes aren't propagating fast enough. How do you diagnose and address this?

### Key Points (self-grade checklist)
- [ ] Identifies this as an event propagation lag problem inherent to eventual consistency
- [ ] Asks diagnostic questions: What is the event lag? Where in the pipeline is the bottleneck (publishing, broker, consumer)?
- [ ] Proposes solutions: reduce consumer lag, add a "freshness check" for high-value operations, hybrid approach
- [ ] Considers whether address changes should trigger a synchronous verification at ship-time (combining patterns)
- [ ] Discusses the business impact framing — 5% error rate may or may not be acceptable depending on cost

### Red Flags
- Immediately suggesting switching entirely to synchronous calls without analyzing the root cause of lag
- Not asking about the acceptable staleness window for this specific business operation
- Treating all data equally — not considering that address verification at ship-time is a different moment than order placement

### Reference Answer
First, I would diagnose where the lag lives: is the Customer Service slow to publish events, is the broker backlogged, or is Shipping Service slow to consume? Often it is consumer lag that is fixable with parallelism or faster processing. Second, I would consider a hybrid approach: keep the replicated address for display purposes but add a synchronous verification call to Customer Service at the moment of shipping label generation — that is the point where freshness truly matters. This combines Pattern 2 (column replication for fast reads) with Pattern 1 (sync call for critical-path accuracy). The 5% error rate is a business question: if each stale-address shipment costs $15 in re-routing, that quantifies how much investment in freshness is justified.

---

## Q5: You're advising a team that has 3 services all needing "product pricing" data owned by the Pricing Service. Team A uses caching, Team B uses sync calls, and Team C replicated the pricing columns into their database. Each team chose independently. What concerns does this raise, and what would you recommend?

### Key Points (self-grade checklist)
- [ ] Identifies the inconsistency problem — three services may have three different prices for the same product at any given moment
- [ ] Recognizes this as a potential signal for the Data Domain pattern (pricing as a shared bounded context)
- [ ] Discusses the operational complexity of maintaining three different sync mechanisms
- [ ] Proposes standardizing on one pattern or formalizing pricing as its own domain service
- [ ] Mentions that the choice should be driven by the freshness/consistency needs of each consumer

### Red Flags
- Saying "each team can choose whatever works" without addressing the consistency implications
- Not recognizing that pricing is likely a missing bounded context that deserves its own service
- Ignoring the operational burden of maintaining three different integration patterns

### Reference Answer
Three services using three different patterns for the same data creates an inconsistency problem and operational complexity. At any moment, Team A (cache) might show $9.99, Team B (sync) shows $10.99 (just updated), and Team C (replicated) shows $9.99 (event hasn't arrived yet). If pricing consistency matters to the business, this is a signal that pricing is a shared concept that deserves the Data Domain pattern — extract it into a first-class Pricing Service with clear SLOs. If different staleness tolerances are genuinely acceptable per consumer, standardize on one integration pattern (likely event-driven caching) with different TTL configurations. The key question is: can the business tolerate users seeing different prices depending on which service they interact with?

---

## Q6: You're migrating a legacy monolith where a single SQL JOIN returns customer, order, and inventory data in one query for a dashboard. Post-decomposition, that data lives in three services. The dashboard must load in under 200ms. How do you architect the data access?

### Key Points (self-grade checklist)
- [ ] Recognizes that three synchronous calls in sequence would likely exceed 200ms
- [ ] Proposes a BFF (Backend-for-Frontend) or API composition layer that calls services in parallel
- [ ] Considers Replicated Caching for the dashboard specifically (CQRS read model)
- [ ] Discusses materialized views or pre-computed aggregations as alternatives
- [ ] Acknowledges that this is a common pain point of decomposition and the trade-offs are real

### Red Flags
- Suggesting the services share a database for the dashboard (reintroducing the monolith)
- Not considering parallel execution of independent data fetches
- Assuming 200ms is impossible without a shared database

### Reference Answer
This is the classic "distributed JOIN" problem. Three sequential sync calls at 50-80ms each would blow the budget. I would approach this with a combination of parallel calls and caching. First, the dashboard's BFF layer calls all three services in parallel — so latency is the max of three, not the sum. If that is still too slow, I would build a dedicated read model (CQRS pattern): a pre-materialized view that combines data from all three services via event subscriptions, stored in a format optimized for the dashboard query. This replicated read model is eventually consistent, but dashboards typically tolerate 5-10 seconds of staleness. The trade-off is maintaining the read model (additional infrastructure), but it gives sub-50ms dashboard loads regardless of individual service latency.

---

## Q7: A junior architect proposes using inter-service communication (sync REST calls) for ALL cross-service data needs in your new platform because "it's the simplest and avoids data duplication." How do you mentor them on when this breaks down?

### Key Points (self-grade checklist)
- [ ] Acknowledges that "start simple" is the right instinct but explains when it fails
- [ ] Identifies the failure modes: cascading failures, latency accumulation, availability coupling
- [ ] Gives concrete examples of when each alternative pattern is needed
- [ ] Explains the "one service down takes everyone down" problem with pure sync
- [ ] Discusses fan-out scenarios where N services calling one service creates a bottleneck

### Red Flags
- Dismissing sync calls entirely ("never use REST between services")
- Not acknowledging that for low-volume, non-critical cases, sync calls are perfectly fine
- Being condescending rather than building on their valid instinct for simplicity

### Reference Answer
The instinct for simplicity is correct — sync calls ARE the right starting point for low-volume, non-critical data needs. The problem emerges at scale: if Service B calls Service A, and Service A calls Service C, then C's latency becomes A's latency becomes B's latency (latency accumulation). Worse, if A goes down, B goes down too (cascading failure). I would explain the criteria for escalating: if the data changes rarely and is read frequently, replicate it (Column Schema Replication). If you need sub-millisecond reads at thousands of RPS, cache it (Replicated Caching). If multiple services all need the same data and it does not belong to any of them, extract it (Data Domain). The key teaching: "simple" at one scale becomes "fragile" at another — the architecture must evolve with the load.

---

## Q8: Your system uses Replicated Caching for product data. After a deployment, the cache warming process fails silently, and the service starts with an empty cache. All requests now fallback to the source service, which gets overwhelmed and crashes. How do you prevent this failure mode in your architecture?

### Key Points (self-grade checklist)
- [ ] Identifies the cold-start / thundering herd problem as a known risk of replicated caching
- [ ] Proposes cache priming as a deployment prerequisite (health check includes cache readiness)
- [ ] Discusses circuit breakers on the fallback path to prevent overwhelming the source
- [ ] Mentions stale-while-revalidate patterns where old cache data is served while refreshing
- [ ] Suggests monitoring/alerting on cache hit rates to detect this scenario early

### Red Flags
- Not recognizing that cache emptiness is a predictable failure mode that should be designed for
- Suggesting only "make the source service handle more load" instead of architectural safeguards
- Not considering the readiness probe / health check angle

### Reference Answer
This is the thundering herd problem — a known failure mode of caching architectures. The fix is defense in depth. First, make cache readiness a deployment gate: the service should not accept traffic until its cache is warm (Kubernetes readiness probe checks cache population). Second, implement stale-while-revalidate: if the cache TTL expires, serve the stale value while asynchronously refreshing, rather than falling through to the source. Third, put a circuit breaker on the fallback path — if the source is overwhelmed, fail fast rather than adding load. Fourth, monitor cache hit ratios with alerts at <95%. These layers together mean an empty cache never produces a cascading failure. The trade-off is more complex deployment choreography.

---

## Q9: Two teams disagree about data access patterns. Team A (Order Service) wants to replicate customer data locally for independence. Team B (Customer Service) objects because "there should be one source of truth." How do you mediate this, and what principle guides your answer?

### Key Points (self-grade checklist)
- [ ] Clarifies that replication does NOT violate single source of truth — Customer Service remains the authority
- [ ] Explains the distinction between ownership (who writes) and access (who reads a copy)
- [ ] Discusses that the replicated copy is explicitly secondary — Customer Service events drive updates
- [ ] Acknowledges Team B's valid concern: replication creates a sync responsibility they must maintain
- [ ] Proposes clear ownership semantics: Customer Service OWNS and PUBLISHES; Order Service SUBSCRIBES

### Red Flags
- Siding entirely with one team without acknowledging the other's valid concern
- Confusing data replication with shared ownership (replication maintains single ownership)
- Not addressing who bears the operational burden of keeping replicas in sync

### Reference Answer
Both teams have valid concerns that stem from imprecise language. "Source of truth" means ownership of writes — Customer Service remains the sole writer and authority. Replication for reads does not violate this; it is a standard caching/projection pattern. Customer Service publishes CustomerUpdated events (this is its responsibility as the data owner). Order Service subscribes and maintains a read-only copy. I would make this explicit: Customer Service OWNS the data and MUST publish changes. Order Service READS a projection and MUST NOT write back. The operational contract is: Customer Service bears the publishing burden, Order Service bears the subscription and staleness tolerance. Document this in an ADR so both teams share the same mental model.

---

## Q10: You're evaluating whether to introduce a Data Domain service for "Product" data that is currently owned by the Catalog Service but accessed by 8 other services. What criteria would lead you toward or away from extracting a Data Domain, and how do you know you're not over-engineering?

### Key Points (self-grade checklist)
- [ ] States the criteria FOR extraction: multiple services need the data, it represents a genuine shared concept, Catalog Service is becoming a bottleneck
- [ ] States the criteria AGAINST: it is still fundamentally Catalog's domain, adding a service adds operational cost, only 2-3 services truly need it
- [ ] Discusses the signal that this might be a "missing bounded context" — product data might not belong to Catalog
- [ ] Mentions the over-engineering test: if removing the Data Domain just means putting the logic back in Catalog with no loss, it was not needed
- [ ] Proposes an incremental approach: try Replicated Caching first, extract only if caching does not solve the coupling/ownership problems

### Red Flags
- Immediately jumping to extract a new service without considering simpler alternatives first
- Ignoring the operational cost of running and maintaining an additional service
- Not distinguishing between "many services READ this data" (caching solves it) and "many services have a stake in DEFINING this data" (Data Domain needed)

### Reference Answer
The key question is: do multiple services need to READ product data, or do they have a stake in DEFINING it? If they only read, Replicated Caching solves the performance problem without a new service. If services like Pricing, Inventory, and Marketing all contribute attributes to what "Product" means, then Product is a missing bounded context that deserves its own domain service. My criteria for extraction: (1) more than 3 services both read AND have opinions about the data model, (2) the current owner (Catalog) is becoming a coordination bottleneck for schema changes, (3) the concept is genuinely shared, not just frequently referenced. I would try caching first — it is cheaper and reversible. Only extract the Data Domain if the coupling is conceptual, not just performance-related.

---
