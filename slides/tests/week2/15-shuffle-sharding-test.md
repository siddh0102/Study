# Test — Shuffle-Sharding

> Source: AWS Builders' Library — *Workload isolation using shuffle-sharding*
> Questions: 8 scenario-based

---

## Q1: You run a multi-tenant SaaS platform. One customer accidentally deployed a runaway process that's consuming all available resources on the shared infrastructure, causing degradation for every other customer. Your current architecture has no isolation between tenants. What options do you have, and why would you choose shuffle-sharding over alternatives?

### Key Points (self-grade checklist)
- [ ] Option 1: Dedicated infrastructure per customer — perfect isolation but extremely expensive (N × infrastructure cost)
- [ ] Option 2: Classical sharding (fixed N shards) — better than nothing but blast radius is still 1/N of all customers
- [ ] Option 3: Shuffle-sharding — each customer gets a random subset of workers; blast radius is 1/C(N,k), vastly smaller
- [ ] Shuffle-sharding gives near-dedicated isolation at shared infrastructure cost — the math makes overlap negligible
- [ ] Choose shuffle-sharding when: many tenants, stateless workers, can't afford per-tenant infrastructure

### Red Flags
- Defaulting to per-tenant isolation without considering cost
- Not understanding how combinatorial math makes shuffle-sharding dramatically better than classical sharding

### Reference Answer
I'd implement shuffle-sharding. The options spectrum: (1) Dedicated infrastructure: perfect isolation, but at 1000 customers × full stack each, the cost is prohibitive. (2) Classical 4-shard: divide workers into 4 groups, assign customers to shards. A noisy customer affects 25% of other customers — better than 100% but still terrible. (3) Shuffle-sharding with 8 workers, 2 per customer: C(8,2) = 28 possible shards. A noisy customer taking down their 2 workers only affects customers who share BOTH those specific workers — about 3.6% of others instead of 25% or 100%. With 100 workers and 2 per shard: C(100,2) = 4,950 — each customer is practically isolated. The cost is the same as shared infrastructure (same total workers) but with combinatorially better isolation. Choose this when workers are stateless (any can serve any customer), you have many tenants, and you can't afford per-tenant dedicated resources.

---

## Q2: Your team manages a DNS service with 500 customer domains hosted across 64 name servers. Currently you use 8 fixed shards (8 name servers per shard). A DDoS attack on one customer's domain just took down an entire shard, affecting 62 other customers. Redesign using shuffle-sharding and calculate the improvement.

### Key Points (self-grade checklist)
- [ ] Current: 8 shards of 8 servers each. Attack takes down 1 shard = 1/8 (12.5%) of all customers affected
- [ ] Shuffle-shard: assign each customer 4 name servers from the pool of 64. C(64,4) = 635,376 possible shards
- [ ] Attack takes down 4 servers (one customer's shard). Only customers sharing ALL 4 same servers are affected
- [ ] Probability of two customers sharing all 4: C(4,4)/C(64,4) = 1/635,376 — essentially zero
- [ ] Route 53 does this with 2048 virtual name servers and k=4 — ~730 billion possible shards

### Red Flags
- Not being able to calculate C(N,k) or explain why it matters
- Suggesting per-customer dedicated name servers (expensive at 500 customers)

### Reference Answer
Redesign: assign each customer domain 4 name servers selected randomly from the 64 available (shuffle-shard with N=64, k=4). The math: C(64,4) = 635,376 possible shuffle shards. When a DDoS attack targets one customer and overwhelms their 4 name servers, only customers who share ALL 4 of those same servers are affected. The probability of another customer having the exact same 4 servers: 1/635,376 — effectively zero. Compare to the current design: 1 shard down = 12.5% of customers affected. With shuffle-sharding: 1 customer's servers down = ~0.0002% of customers affected. The improvement is from 1/8 blast radius to 1/635,376 — over 79,000x better isolation for the same number of servers. This is exactly what Route 53 does at scale (2048 virtual NS, k=4, ~730 billion possible shards). The DDoS attack is surgically contained to the targeted customer.

---

## Q3: An architect proposes shuffle-sharding for your stateful database cluster where each node owns a specific data partition. Explain why shuffle-sharding doesn't apply here and what isolation mechanism would work instead.

### Key Points (self-grade checklist)
- [ ] Shuffle-sharding requires that ANY worker can serve ANY customer's request (stateless, interchangeable workers)
- [ ] A stateful database with partitioned data means requests MUST go to the node that owns the relevant data — you can't randomly assign customers to nodes
- [ ] Shuffle-sharding is a routing pattern, not a data partitioning pattern
- [ ] For stateful systems: use resource quotas (CPU/memory limits per tenant), rate limiting, or actual data-level sharding by tenant
- [ ] Alternative isolation: noisy-tenant detection + throttling, dedicated read replicas for large tenants, or tenant-aware query prioritization

### Red Flags
- Applying shuffle-sharding to stateful systems without understanding the statefulness constraint
- Not offering alternative isolation mechanisms for stateful workloads

### Reference Answer
Shuffle-sharding won't work here because it requires interchangeable, stateless workers — any worker must be able to serve any customer's request. In a partitioned database, data affinity makes workers non-interchangeable: customer A's data lives on node 3, and requests for that data MUST go to node 3 regardless of any routing policy. You can't randomly assign customer A to nodes [2, 5] because those nodes don't have the data. For stateful database isolation, use different mechanisms: (1) Resource quotas: per-tenant CPU and memory limits enforced by the database engine (PostgreSQL resource groups, DynamoDB provisioned capacity per table). (2) Rate limiting: per-tenant query rate caps at the application layer. (3) Dedicated capacity for large tenants: give high-risk or high-value tenants their own database cluster (essentially per-tenant sharding for those who need it). (4) Noisy-tenant detection: monitor per-tenant resource consumption and throttle offenders automatically. Shuffle-sharding solves the routing problem for stateless workers; stateful isolation needs resource management at the data layer.

---

## Q4: You have 20 workers and assign 2 per customer (shuffle-shard). A customer's peak traffic legitimately requires 4 workers to serve their load. They're degraded during peak hours because their 2-worker shard can't handle it. How do you balance isolation vs per-customer capacity?

### Key Points (self-grade checklist)
- [ ] Increasing shard size (k) from 2 to 4 gives more per-customer capacity but increases overlap probability
- [ ] With k=4, N=20: C(20,4) = 4,845 possible shards (still good isolation) — much better than C(20,2) = 190 at the cost of more overlap
- [ ] Trade-off: larger k = more capacity per customer but higher probability of two customers sharing workers
- [ ] Pick k = minimum shard size that handles peak load with headroom — anything larger wastes isolation
- [ ] Alternative: auto-scale the fleet (add more workers) so that k=2 has sufficient capacity even at peak

### Red Flags
- Reducing shard size to improve isolation when the customer can't be served (capacity must come first)
- Increasing shard size far beyond what's needed (unnecessarily sacrificing isolation)

### Reference Answer
The shard size (k) is the balance point between per-customer capacity and inter-customer isolation. If 2 workers can't handle peak traffic, increase k to 4. The isolation trade-off: C(20,2)=190 possible shards vs C(20,4)=4,845 — you actually get MORE unique shards with k=4 because the combinatorial math favors larger N relative to k. The isolation is still excellent. However, with k=4 the probability of two customers sharing ALL 4 workers is 1/4,845 — still negligible. My recommendation: set k = the minimum number of workers needed to handle peak customer load with 50% headroom. Don't over-provision k "for safety" — that only weakens isolation without capacity benefit. If peak genuinely requires 4 workers, set k=4. If the fleet can't provide enough unique shards at that k, scale the fleet (add more workers to increase N, which exponentially increases C(N,k)).

---

## Q5: Your platform has only 12 customers — all enterprise clients. A colleague suggests shuffle-sharding for noisy-neighbor protection. With 8 workers and 2 per shard: C(8,2) = 28 possible shards. Is shuffle-sharding effective here? What's the probability that two specific customers share a shard?

### Key Points (self-grade checklist)
- [ ] With 12 customers and 28 possible shards, some customers WILL share workers — the customer-to-shard ratio is too small
- [ ] Probability two specific customers share BOTH workers: 1/C(8,2) = 1/28 ≈ 3.6% — not negligible
- [ ] With 12 customers, by birthday paradox logic, the probability that ANY two customers share a full shard is much higher
- [ ] For a small number of high-value customers: dedicated capacity (per-customer workers) is more appropriate and affordable
- [ ] Shuffle-sharding shines at scale (thousands of customers) where combinatorial math overwhelms collision probability

### Red Flags
- Applying shuffle-sharding to a small customer base without calculating actual collision probability
- Not recognizing that 12 enterprise customers can probably justify dedicated resources

### Reference Answer
Shuffle-sharding is weak with only 12 customers. With C(8,2)=28 possible shards and 12 customers assigned randomly, the probability that any two specific customers share the exact same shard is 1/28 ≈ 3.6%. That seems low, but with 12 customers there are C(12,2)=66 pairs — the probability that at LEAST one pair of customers shares a shard is much higher (approaching certainty by birthday paradox reasoning). At 12 enterprise customers, you CAN afford dedicated resources — give each customer 2 dedicated workers (24 workers total, or use 16 with some sharing). Enterprise clients expect isolation guarantees, and the cost of 12 × 2 dedicated workers is manageable. Shuffle-sharding excels at 1000+ customers with 100+ workers: C(100,2)=4,950 shards makes collision probability negligible. For 12 high-value enterprise clients, explicit per-customer allocation is simpler, deterministic, and provides guaranteed isolation.

---

## Q6: You're implementing shuffle-sharding for an API gateway that routes requests to a worker fleet. How do you ensure the customer-to-worker mapping is stable (same customer always gets the same workers) without storing the assignment in a database?

### Key Points (self-grade checklist)
- [ ] Use a deterministic hash of the customer ID as a seed for random worker selection
- [ ] Hash produces the same output for the same input — no state needed, same customer always maps to same workers
- [ ] Implementation: `seed = hash(customer_id)`, then `rng = Random(seed)`, then `shard = rng.sample(workers, k)`
- [ ] Stability means caching, routing, and operational reasoning all work (you can predict which workers serve which customer)
- [ ] Adding/removing workers changes SOME assignments — use consistent hashing or virtual nodes to minimize reassignment

### Red Flags
- Storing assignments in a database (adds a dependency and coordination point)
- Using non-deterministic random selection (customer gets different workers on each request — breaks caching and routing)

### Reference Answer
Use a deterministic hash-based approach: hash the customer ID to produce a stable seed, then use that seed to drive a pseudorandom selection of k workers from the pool. Implementation: `seed = SHA256(customer_id)`, `rng = Random(seed)`, `workers = rng.sample(range(N), k)`. This produces the same k workers for the same customer every time — no database lookup needed. Properties: (1) Stable: same customer always maps to same workers (caching, sticky behavior, and debugging all work). (2) Stateless: any router can compute the mapping independently. (3) Uncorrelated: different customer IDs produce statistically independent selections (the hash distributes uniformly). Challenge: when you add or remove workers, the pool changes and SOME customer assignments shift. Mitigate with consistent-hashing approaches: divide the hash space into virtual nodes, each mapped to a physical worker — adding a worker only reassigns ~1/N of customers.

---

## Q7: A platform architect proposes "recursive shuffle-sharding" for your SaaS hosting platform. Your customers are themselves SaaS companies who have end-customers. Explain what this means and why it's useful.

### Key Points (self-grade checklist)
- [ ] First level: your platform shuffle-shards your SaaS customers across your infrastructure (customer A → workers [2,5], customer B → workers [1,7])
- [ ] Second level: within each SaaS customer's allocated workers, their end-customers are also shuffle-sharded
- [ ] This provides nested isolation: end-customer noise is contained within their SaaS provider's allocation AND doesn't affect other SaaS providers
- [ ] Without recursion: a noisy end-customer could affect all end-customers of their SaaS provider, and potentially other SaaS providers too
- [ ] Recursive shuffle-sharding provides isolation at every level of the multi-tenancy hierarchy

### Red Flags
- Not understanding that multi-level tenancy requires multi-level isolation
- Applying shuffle-sharding only at the top level (SaaS customers) and ignoring end-customer isolation

### Reference Answer
Recursive shuffle-sharding applies isolation at every level of a multi-tenant hierarchy. Level 1: your platform assigns each SaaS customer a shuffle-shard of workers (e.g., Customer A gets workers [2,5,8,11] from your 50-worker fleet). Level 2: within Customer A's 4 workers, their end-customers are further shuffle-sharded (end-customer X gets workers [2,8], end-customer Y gets workers [5,11]). Benefits: (1) A noisy end-customer of Company A only affects their specific shard within Company A's allocation — other end-customers of Company A (on different workers) are fine. (2) Company A's total allocation is bounded — even if all their end-customers are noisy simultaneously, only Company A's 4 workers are affected; Company B's workers are untouched. (3) Isolation compounds: problems are contained at the most specific level possible. Without recursion: end-customer noise in Company A could saturate all of Company A's workers, which in classical sharding would affect other companies sharing those workers.

---

## Q8: After implementing shuffle-sharding, your operations team asks: "How do we know which customers are affected when worker 7 goes down?" Design the observability and incident response tooling needed.

### Key Points (self-grade checklist)
- [ ] Maintain a precomputed mapping of worker → list of customers using that worker (reverse lookup table)
- [ ] When a worker goes down: instantly query which customers include that worker in their shard
- [ ] Not all those customers are fully impacted — only those whose ENTIRE shard is down (all k workers dead)
- [ ] Customer impact assessment: for each customer using worker 7, check if their OTHER workers are healthy — if yes, they're fine (degraded but operational)
- [ ] Dashboard: show per-customer health as a function of how many of their k workers are alive

### Red Flags
- Not having a reverse mapping (worker → customers) for incident response
- Assuming a single worker failure fully impacts all customers assigned to it (it doesn't — they have other workers)

### Reference Answer
Observability for shuffle-sharding requires a reverse-lookup capability and per-customer health assessment. I'd build: (1) Reverse mapping table: for each worker, list all customers whose shard includes it. This is precomputed from the deterministic hash-based assignment — compute at deploy time and store in a lookup service. (2) Impact assessment during incidents: when worker 7 goes down, query the reverse map for all customers using worker 7. For each, check their remaining workers: if a customer's shard is [3, 7] and only worker 7 is down, they're degraded (50% capacity) but not dead. If BOTH workers are down, they're fully impacted. (3) Dashboard: real-time view showing per-customer health (fraction of shard workers alive). (4) Alerting: page on "any customer has 0 healthy workers in their shard" or "customer X has <50% capacity." (5) Incident response runbook: "worker 7 down → these 15 customers are affected → 14 have other healthy workers (degraded) → 1 customer shares another dead worker (fully impacted, escalate)."

---
