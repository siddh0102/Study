# Test — Pulling Apart Operational Data

> Source: *Software Architecture: The Hard Parts*, Ch. 6
> Questions: 10 scenario-based

---

## Q1: You've successfully split your code into 5 services, but they all still read from and write to the same PostgreSQL database. A colleague says "we have microservices now." Do you agree?

### Key Points (self-grade checklist)
- [ ] Strongly disagrees: a shared database means services aren't truly independent
- [ ] Explains that the shared DB is a hidden coupling — schema changes by one service can break others
- [ ] Notes the "single quantum" concept: until the DB is split, they deploy independently but are coupled at the data layer
- [ ] Lists specific problems: lock contention across services, can't scale data access independently, schema governance bottleneck
- [ ] Identifies this as "service-based at best, distributed monolith at worst"

### Red Flags
- Agreeing that shared-DB services are microservices
- Not knowing that database-per-service is non-negotiable for true independence
- Ignoring the coupling that a shared database creates

### Reference Answer
Hard disagree. A shared database is the most insidious form of coupling — it looks like you have independent services, but any service can bypass another's business rules by writing directly to shared tables, schema changes require cross-team coordination, and one service's expensive query can lock out all others. This is service-based architecture at best — the services share a deployment quantum (the database). Until the database is split, teams can't independently evolve their data models, can't scale data access independently, and can't choose different storage technologies per domain. The code split was the easy part; the data split is where microservices actually become real.

---

## Q2: You're about to split a shared database. Your DBA is nervous because they've identified 47 foreign key relationships that cross what would become service boundaries. How do you approach this?

### Key Points (self-grade checklist)
- [ ] Acknowledges foreign keys as "integrator" forces — reasons to keep data together
- [ ] Uses the 5-step graduated process: don't jump to physical DB split immediately
- [ ] Proposes Step 3 (separate connections) first to make cross-boundary dependencies visible
- [ ] For each foreign key: evaluate whether referential integrity is truly needed or can be handled by the application
- [ ] Notes that cross-service foreign keys will become API calls or eventual consistency guarantees

### Red Flags
- Dropping all foreign keys without analysis ("just remove them")
- Being paralyzed by the FK count and refusing to proceed
- Not using the graduated process (jumping straight to physical DB split)

### Reference Answer
47 cross-boundary foreign keys is daunting but workable with the graduated approach. First, don't jump to physical separation — use Step 3 (separate connections) to categorize each FK. For each one, ask: is this enforcing business-critical integrity (payment can't reference a non-existent order) or just convenient querying (report joins customer name)? Critical integrity FKs have three resolutions: (1) keep those tables in the same service (redraw the boundary), (2) enforce integrity via API calls (Order service validates customer exists before accepting), or (3) accept eventual consistency with cleanup processes. Convenience FKs are easier: denormalize (copy the field), use replicated caching, or accept that cross-service queries go through an API. Work through them in batches — the DBA's nervousness is valid; rushing this is how you get orphaned records.

---

## Q3: Your team is at Step 2 (Assign Tables to Data Domains) and has identified a `countries` reference table that 12 services read from but nobody "owns." How do you handle this?

### Key Points (self-grade checklist)
- [ ] Identifies this as the "shared reference table" problem — a special case in data decomposition
- [ ] Lists the three strategies: replicated caching (recommended), reference data service, or embedded library
- [ ] Recommends dedicated reference data service + replicated caching: each service pulls a snapshot at startup
- [ ] Explains why this works: reference data is read-mostly, small, rarely changes — eventual consistency is perfectly acceptable
- [ ] Notes that the refresh cadence can be long (hourly/daily) because country codes change extremely rarely

### Red Flags
- Putting the countries table in one random service's database
- Keeping all 12 services connected to a shared DB just for this one table
- Over-engineering a real-time sync solution for data that changes once every few years

### Reference Answer
Reference data like `countries` has special properties: read-mostly, small, changes extremely rarely, needed by everyone. The recommended pattern is a dedicated reference data service as the source of truth, with replicated caching — each service pulls a snapshot at startup and refreshes on a schedule (daily is more than sufficient for country codes). This gives each service fast local reads with zero runtime dependency on the reference service. The service exists mainly for administration (when a country code does change, there's one place to update it) and as the authoritative source for cache refreshes. Don't keep 12 services connected to a shared DB just for this table, and don't replicate it into 12 separate databases that you'd need to update manually — the cache approach handles both concerns elegantly.

---

## Q4: You're at Step 5 (Separate Physical DBs) and need to decide whether to keep all service databases on PostgreSQL or allow different databases per service. What's your decision framework?

### Key Points (self-grade checklist)
- [ ] Identifies this as the "polyglot persistence" decision — a key benefit of database-per-service
- [ ] Lists criteria for choosing different databases: access pattern fit (document store for flexible schema, graph DB for relationships, time-series for metrics)
- [ ] Balances against operational cost: each unique database technology requires operational expertise
- [ ] Proposes default to homogeneous (Postgres for most) with exceptions only when the workload genuinely demands a different model
- [ ] Notes that this is the point of no return — choosing the right database per domain is high-impact

### Red Flags
- Defaulting to a different database per service for "technology diversity" without workload justification
- Insisting on one database technology for everything regardless of workload differences
- Not considering operational capacity to manage multiple database technologies

### Reference Answer
Physical separation enables polyglot persistence — choosing the best database per domain's access patterns. My framework: default to homogeneous (Postgres for most services) because operational complexity scales with unique technologies. Override only when a workload genuinely demands a different model: full-text search → Elasticsearch, session/cache → Redis, flexible schema with nested documents → MongoDB, relationship-heavy queries → Neo4j, time-series metrics → TimescaleDB. For each exception, the justification must be: "Postgres cannot serve this workload acceptably, AND we have (or will invest in) operational expertise for the alternative." One team with 5 different database technologies and no DBA expertise for any of them is worse than Postgres-for-everything. Polyglot persistence is a privilege earned through operational maturity.

---

## Q5: After splitting your database, the Order service frequently needs to display customer names alongside order data. Previously this was a simple JOIN. What pattern do you use and why?

### Key Points (self-grade checklist)
- [ ] Identifies this as a cross-service data access problem with a clear best-fit pattern
- [ ] Recommends column replication (denormalization): copy `customer_name` into the orders table
- [ ] Explains why this fits: customer name is a tiny, slow-changing field used primarily for display
- [ ] Acknowledges the trade-off: denormalized data can become stale if a customer changes their name
- [ ] Notes this trades normalization for independence — Order service never needs to call Customer service for display

### Red Flags
- Only knowing one solution (always API calls) regardless of the data characteristics
- Suggesting Order service should always call Customer service for a display field (creates runtime coupling)
- Not considering data freshness requirements for the specific field

### Reference Answer
This is a perfect case for column replication (denormalization). Copy `customer_name` into the order record at the time the order is created. Rationale: customer names are tiny (one field), change rarely (maybe once every few years for a given customer), and are used primarily for display purposes where a brief inconsistency (order shows old name for a few hours after a name change) is acceptable. This eliminates the runtime dependency on Customer service for the most common Order read path. The alternative — calling Customer service's API on every order display — adds latency, creates an availability dependency, and the 200+ calls/second would put unnecessary load on Customer service for data that barely changes. Accept denormalization for display fields; reserve API calls for data where freshness is critical.

---

## Q6: Your Product Catalog service publishes price changes, and 8 other services need current pricing data with sub-second freshness. What cross-service data pattern fits?

### Key Points (self-grade checklist)
- [ ] Identifies replicated caching as the best fit for high-read, near-real-time data
- [ ] Describes the pattern: Catalog publishes price change events; each consumer maintains a local read cache
- [ ] Notes why this fits: high call frequency (8 services, potentially thousands of reads/second), eventual consistency is acceptable (sub-second, not zero-millisecond)
- [ ] Contrasts with alternatives: inter-service API calls would overwhelm Catalog; column replication is too slow for frequently-changing prices
- [ ] Discusses the trade-off: consumers may briefly serve stale prices during propagation

### Red Flags
- Suggesting each service call the Catalog API synchronously on every price check (creates a bottleneck)
- Using column replication for data that changes frequently (prices update often)
- Not considering the read volume multiplied by 8 services

### Reference Answer
Replicated caching is the right pattern. Catalog publishes price change events to a topic; each of the 8 services subscribes and maintains a local read-only price cache. This gives sub-second freshness (events propagate in milliseconds) with zero runtime dependency on Catalog service — each consumer reads from local memory. The alternative (8 services each calling Catalog's API synchronously) would overwhelm Catalog with traffic and create a system-wide single point of failure for pricing. Column replication (denormalizing prices into each service's DB) is too slow for data that changes multiple times daily. The trade-off with replicated caching: there's a brief window (typically < 100ms) where some consumers have the old price. For pricing, this is acceptable — no customer will notice a 50ms propagation delay.

---

## Q7: A developer on your team argues for "direct database access" — having the Order service read directly from the Customer service's database to avoid network overhead. Why is this dangerous?

### Key Points (self-grade checklist)
- [ ] Identifies direct access as an anti-pattern that "collapses the quantum"
- [ ] Explains why: bypasses Customer service's business rules and validation
- [ ] Creates invisible coupling: Customer team can't change their schema without breaking Order service
- [ ] Eliminates the abstraction boundary: the database IS the API, making internal changes external breaking changes
- [ ] Notes that the "network overhead" concern is valid but has better solutions (caching, replication, denormalization)

### Red Flags
- Agreeing because "it's just a read, not a write"
- Not understanding why bypassing the service API is architecturally harmful
- Treating performance as the only concern without considering coupling

### Reference Answer
Direct database access is never acceptable in a properly decomposed system — it collapses the service boundary entirely. When Order reads Customer's database directly: (1) Customer team can't change their schema without coordinating with Order team (invisible coupling), (2) Customer's business rules are bypassed (maybe certain customer records should be filtered, transformed, or access-controlled), (3) the database becomes the public API — every internal table structure is now an external contract. The developer's concern about network overhead is valid but has proper solutions: replicated caching for frequently-accessed data, column replication for display fields, or a well-optimized API with response caching. The overhead of a network call is the price you pay for independence — and it's almost always worth it because it preserves the team's ability to change their internals without breaking consumers.

---

## Q8: You're decomposing data for an e-commerce system. The "place order" workflow currently wraps inventory reservation, payment charging, and order creation in a single database transaction. After splitting, these will be in three separate services with three databases. What's your strategy?

### Key Points (self-grade checklist)
- [ ] Acknowledges that ACID transactions cannot span services — this is the fundamental consequence of data decomposition
- [ ] Presents two options: (1) keep all three in one service (accept coarser granularity), or (2) implement a saga with compensating actions
- [ ] If choosing saga: defines the forward steps and compensating actions (reserve → charge → create; on failure: release inventory, refund payment, mark order failed)
- [ ] Emphasizes this decision must be made BEFORE splitting, not discovered after
- [ ] Notes the UI impact: users will see "Order Pending" states during saga execution

### Red Flags
- Saying "just use distributed transactions / 2PC" (doesn't work with modern cloud DBs)
- Not acknowledging the consistency trade-off
- Splitting the data without planning for the transaction boundary

### Reference Answer
You can't have ACID across three services with three databases — this is the single most important consequence of data decomposition, and it must be addressed BEFORE splitting. Two paths: Path 1: keep inventory reservation, payment, and order creation in one service with one database. You sacrifice fine-grained decomposition but preserve atomicity. Path 2: implement a saga. Forward path: Order service creates order in "pending" → publishes event → Inventory reserves stock → Payment charges card → Order moves to "confirmed." Failure path: if Payment fails, compensate by releasing inventory and marking order as failed. This means: the system is temporarily inconsistent during execution, the UI must handle "pending" states gracefully, and you need saga state persistence and monitoring. Make this decision consciously at the design table, not as a surprise during implementation.

---

## Q9: You're at Step 3 (Separate Connections) and have given each domain its own database user. Overnight, the Order service starts throwing permission errors trying to access the `customer_addresses` table. What does this reveal and what do you do?

### Key Points (self-grade checklist)
- [ ] Identifies this as the intended benefit of Step 3: making cross-domain dependencies visible
- [ ] Explains that the permission error reveals a hidden dependency: Order service was silently reading Customer data
- [ ] Notes that Step 3 didn't move any data — it just made boundaries visible through access control
- [ ] Proposes investigating WHY Order accesses customer addresses: is it for display, validation, or shipping?
- [ ] Applies the appropriate cross-service pattern: column replication (copy address at order time), API call, or replicated cache

### Red Flags
- Granting the Order user access to customer_addresses (defeats the purpose)
- Treating this as a bug rather than valuable discovery
- Not investigating the business reason for the cross-boundary access

### Reference Answer
This is exactly what Step 3 is designed to reveal — hidden cross-domain dependencies that were invisible when everyone had full access. The permission error tells us Order service was silently reading customer_addresses, which is a dependency we didn't know about. Don't grant access — that defeats the purpose. Instead, investigate: WHY does Order need addresses? Likely for shipping. Solution: copy the shipping address into the order record at order creation time (column replication). The address at time of order is what matters for shipping — even if the customer later changes their address, the order should ship to where they specified. This is actually the semantically correct design, not just a technical workaround. Step 3 found a hidden coupling AND revealed a domain modeling improvement.

---

## Q10: After completing the full data decomposition, your system has 5 separate databases. A product manager asks for a report that correlates data across all 5 services. "I just want a simple query joining customers, orders, products, payments, and shipments." How do you satisfy this requirement?

### Key Points (self-grade checklist)
- [ ] Acknowledges the legitimate need without compromising service boundaries
- [ ] Proposes CQRS: build a read-side materialized view that aggregates events from all 5 services
- [ ] Alternative for analytical needs: stream all service data to a data warehouse (Snowflake, BigQuery) for cross-domain analytics
- [ ] Explains that this is the "read-side cost" of data decomposition — it requires explicit investment
- [ ] Does NOT suggest reconnecting all services to one database

### Red Flags
- Suggesting a shared database "just for reporting"
- Telling the PM "that's not possible with our architecture" without offering solutions
- Not distinguishing between real-time operational queries and analytical reporting

### Reference Answer
This is the classic cross-domain reporting challenge after data decomposition. Two approaches based on freshness needs: For near-real-time dashboards: implement CQRS — each service publishes domain events, and a dedicated reporting service consumes them all to build denormalized materialized views optimized for the specific queries the PM needs. "Customers with their latest orders, product details, payment status, and shipment tracking" becomes a pre-built view updated in near-real-time. For analytical reporting (daily/weekly reports, ad-hoc exploration): stream events from all 5 services into a data warehouse where analysts can JOIN freely using SQL — Snowflake, BigQuery, or Redshift. Both approaches preserve service independence while satisfying the reporting need. The key: this requires explicit investment in a read-side infrastructure; it doesn't come "for free" like it did with one shared database.

---
