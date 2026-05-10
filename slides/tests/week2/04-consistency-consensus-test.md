# Test — Consistency & Consensus

> Source: *Designing Data-Intensive Applications* (Kleppmann), Ch. 9
> Questions: 10 scenario-based

---

## Q1: A product manager asks you to guarantee that when a user updates their profile, every other user sees the update "immediately" — across all regions globally. What consistency model are they asking for, what's the cost, and what would you actually recommend?

### Key Points (self-grade checklist)
- [ ] They're asking for linearizability — "behaves as if there's one copy, all operations atomic and instantly visible"
- [ ] Cost: every write requires consensus across regions (cross-continent round-trips), adding 100-300ms latency to writes
- [ ] CAP theorem: during a partition, a linearizable system must reject requests (sacrifice availability)
- [ ] For user profiles, causal consistency or even eventual consistency is likely sufficient
- [ ] Recommend: eventual consistency with "read your own writes" guarantee — the updating user sees their change immediately, others see it within seconds

### Red Flags
- Agreeing to linearizability for user profiles without discussing the latency and availability costs
- Not offering a weaker consistency model that satisfies the actual user experience requirement

### Reference Answer
They're describing linearizability — the strongest consistency model where every reader globally sees the latest write instantly. This requires cross-region consensus for every update, adding 100-300ms of latency to writes and sacrificing availability during network partitions. For user profiles, this is massive overkill. The real requirement is that the updating user sees their own change immediately, and other users see it "soon." I'd recommend eventual consistency with a "read your own writes" guarantee: the author's subsequent reads are routed to the primary (or a caught-up replica), while other users' reads come from local replicas with sub-second lag. This gives the perceived "immediacy" without the global coordination cost. Save linearizability for things that truly need it: uniqueness constraints, distributed locks, or financial balances.

---

## Q2: Your team is building a distributed lock service for coordinating exclusive access to shared resources. Someone suggests using a system with eventual consistency. Explain why this is fundamentally inadequate and what you'd use instead.

### Key Points (self-grade checklist)
- [ ] A lock requires linearizability: at most one holder at any time, and all nodes must agree on who holds it
- [ ] Eventual consistency means two nodes could simultaneously believe they hold the lock — defeating the purpose entirely
- [ ] The "window of inconsistency" in eventual consistency is exactly the window where two holders can overlap
- [ ] Use a consensus-based system: etcd (Raft), ZooKeeper (Zab), or Consul for distributed locks
- [ ] These systems pay the latency cost of consensus but guarantee the mutual exclusion property

### Red Flags
- Accepting eventually consistent locks as "good enough" for most cases
- Not connecting linearizability to the fundamental requirement of mutual exclusion

### Reference Answer
A distributed lock's entire purpose is mutual exclusion — at most one holder at any time. Eventual consistency explicitly allows a window where replicas disagree about the current state. During that window, two nodes could both believe they hold the lock and proceed with the exclusive operation — exactly the bug locks are supposed to prevent. For locks, you need linearizability: once a lock is acquired, every subsequent attempt to acquire it must see it as taken. This requires consensus — use etcd, ZooKeeper, or Consul, which implement Raft/Zab and provide linearizable primitives. You pay ~5-15ms per lock operation (the cost of consensus), but you get the guarantee that mutual exclusion actually holds. There is no "cheaper alternative" that provides correct locking.

---

## Q3: During a design review, a colleague proposes using Lamport timestamps for conflict resolution in a multi-region database. They say "Lamport timestamps give total order, so we can always determine which write happened last." What's the flaw in their reasoning?

### Key Points (self-grade checklist)
- [ ] Lamport timestamps provide a total order but cannot distinguish between causal relationships and concurrent events
- [ ] Two concurrent writes get ordered by Lamport timestamps, but that ordering is arbitrary — it doesn't reflect which "actually" happened first
- [ ] For conflict resolution, you need to detect concurrency (to know when merging is needed) — Lamport timestamps can't do this
- [ ] Vector clocks can detect concurrency: if two events are concurrent, you know a conflict exists and must be resolved
- [ ] Using Lamport timestamps for LWW is essentially random conflict resolution that silently loses data

### Red Flags
- Confusing total order with causal order
- Not understanding that Lamport timestamps impose an arbitrary order on concurrent events

### Reference Answer
The flaw is that Lamport timestamps create a total order that conflates causality with concurrency. If event A has timestamp 5 and event B has timestamp 7, you know A is ordered before B in the Lamport sequence — but you DON'T know whether A caused B or they were concurrent. If they were concurrent (truly independent writes from different regions), timestamp 7 "winning" is arbitrary — it's not actually "later" in any meaningful sense. For conflict resolution, you need to detect concurrency (two writes happened independently) versus causality (one happened before the other). Vector clocks provide this: they can distinguish "A happened before B" from "A and B are concurrent." When concurrent, you know you have a real conflict requiring merge logic. Lamport timestamps used for LWW just silently and arbitrarily discard one write — which is data loss disguised as resolution.

---

## Q4: Your Kubernetes cluster uses etcd for configuration storage. During a network partition, the minority partition (2 out of 5 etcd nodes) becomes unreachable. Services in the minority partition cannot read configuration. A team member suggests switching to an eventually consistent store to avoid this availability problem. What's your response?

### Key Points (self-grade checklist)
- [ ] etcd uses Raft consensus — minority partitions cannot serve reads/writes to maintain linearizability
- [ ] This is the CAP theorem in action: etcd chooses consistency over availability during partitions
- [ ] Switching to eventual consistency means configuration could diverge across partitions — leading to split-brain in the workloads
- [ ] Configuration storage NEEDS linearizability: two pods must not get conflicting config (e.g., different database endpoints)
- [ ] Better solutions: deploy etcd nodes across AZs so partitions are less likely, use local caching with known-good configs as fallback

### Red Flags
- Accepting eventual consistency for configuration without understanding the downstream impact (split-brain workloads)
- Not articulating why configuration is a use case that genuinely requires consensus

### Reference Answer
I'd push back. etcd deliberately chooses consistency over availability because configuration storage REQUIRES linearizability. If the minority partition could serve stale config, you'd have pods in different partitions getting conflicting configuration — different database endpoints, different feature flags, different routing rules. That's split-brain at the application layer, which is far worse than a brief unavailability. The right fix isn't weakening consistency — it's reducing partition probability: spread etcd nodes across 3 AZs so a single AZ failure doesn't create a minority. For the services in the minority partition, implement graceful degradation: cache the last-known-good config locally and continue operating with it (explicitly stale but known-valid) until the partition heals. This is different from eventual consistency — you're deliberately operating on cached old config, not reading inconsistent state.

---

## Q5: You need to ensure that exactly one instance of a scheduled job runs across a fleet of 20 servers (leader election for job scheduling). Walk through how you'd implement this using a consensus service and what failure modes you'd handle.

### Key Points (self-grade checklist)
- [ ] Use etcd/ZooKeeper to elect a leader: create an ephemeral/lease-based key — first to succeed is the leader
- [ ] Leader maintains a lease (heartbeat); if it fails to renew, the key is automatically deleted and others can claim it
- [ ] Failure mode 1: GC pause causes lease expiry while old leader still runs → use fencing tokens
- [ ] Failure mode 2: Network partition isolates the leader from etcd but not from the job target → leader must validate its lease before acting
- [ ] Failure mode 3: Two leaders briefly during transition → downstream must check fencing tokens

### Red Flags
- Implementing leader election with a simple database flag (not linearizable, race-prone)
- Not addressing what happens when the leader becomes partitioned from the consensus service

### Reference Answer
I'd implement leader election via etcd: each server attempts to create a lease-based key (e.g., `/scheduler/leader`). The first to succeed holds leadership. The leader continuously renews its lease (e.g., every 5 seconds with a 15-second TTL). If it fails to renew (crash, partition), etcd deletes the key after TTL expiry, and another server claims it. Critical failure modes: (1) GC pause — the leader pauses, lease expires, a new leader is elected, then the old one resumes thinking it's still leader. Fix: use fencing tokens — each election increments a token, and the job execution target rejects operations with stale tokens. (2) Network partition from etcd — the leader can't renew but can still reach the job target. The leader must pre-check its lease validity before executing; if it can't confirm the lease, it must step down proactively. (3) Brief dual-leader during transition — downstream idempotency ensures the job running twice is safe.

---

## Q6: Your team is debating between 2PC (two-phase commit) and the saga pattern for a cross-service operation that must update a payment service and an inventory service atomically. What are the arguments for each, and which would you recommend for a cloud-native architecture?

### Key Points (self-grade checklist)
- [ ] 2PC provides true atomicity but has a single point of failure (coordinator) and blocks participants holding locks
- [ ] If the coordinator crashes between prepare and commit, participants are stuck holding locks indefinitely
- [ ] Most cloud databases (DynamoDB, Aurora, managed Redis) don't support XA/2PC
- [ ] Sagas provide eventual consistency via compensating transactions — no cross-service locks
- [ ] Recommend sagas for cloud-native: better availability, no distributed locks, works with any database

### Red Flags
- Recommending 2PC for cloud-native microservices without acknowledging that most cloud DBs don't support it
- Not mentioning the coordinator as a single point of failure

### Reference Answer
For cloud-native architecture, I'd strongly recommend the saga pattern. 2PC provides true atomicity but has fatal drawbacks in a microservices context: (1) the coordinator is a single point of failure — if it crashes between prepare and commit, all participants sit blocked holding locks indefinitely; (2) it doesn't scale — each additional participant increases failure probability and lock duration; (3) most cloud-managed databases don't support XA transactions. Sagas break the operation into local transactions with compensating actions: reserve inventory, then charge payment; if payment fails, release inventory. You lose ACID atomicity but gain availability, independent scaling, and compatibility with any database. The trade-off: you must write explicit compensation logic and handle the isolation anomalies that sagas introduce. For payment + inventory, this is well-understood territory with clear compensation semantics.

---

## Q7: A developer on your team says "we should use Consul for everything — service discovery, configuration, leader election, and as our primary key-value store for user data." What concerns would you raise?

### Key Points (self-grade checklist)
- [ ] Consensus-based stores (Consul/etcd/ZK) are designed for small, critical coordination data — not general-purpose storage
- [ ] Consensus requires cross-node agreement for every write — much slower than a regular database
- [ ] These systems are sized for hundreds to thousands of keys, not millions of user records
- [ ] User data doesn't need consensus — eventual consistency or single-leader replication is sufficient and faster
- [ ] Use Consul for what it's designed for: service discovery, leader election, config, locks — use a proper database for user data

### Red Flags
- Not distinguishing between coordination data (needs consensus) and application data (doesn't)
- Treating consensus stores as general-purpose databases

### Reference Answer
Consul is a consensus-based coordination service — every write requires Raft agreement across nodes, adding latency and limiting throughput. It's designed for small, critical metadata: service discovery records, leader election, config values, distributed locks. Storing user data in Consul would be like using a safe-deposit box as a filing cabinet — technically possible but wildly inappropriate. User data doesn't need consensus guarantees (you don't need every read to be linearizable), and Consul isn't optimized for the access patterns, query capabilities, or data volumes that user data requires. Use Consul for the 1,000 keys that truly need consensus (service endpoints, feature flags, leader markers) and PostgreSQL/DynamoDB for the millions of user records that need fast, scalable, eventually-consistent access.

---

## Q8: Your system processes financial transactions and must guarantee that transaction A (which causally precedes transaction B) is always visible before B across all components. Full linearizability is too expensive. What consistency model would you use, and how would you implement it?

### Key Points (self-grade checklist)
- [ ] Causal consistency: operations with a happens-before relationship are seen in that order; concurrent operations may be reordered
- [ ] Strictly weaker than linearizable but stronger than eventual — achievable without consensus
- [ ] Implement with vector clocks or explicitly tracking causal dependencies between events
- [ ] Partition by causal chain (e.g., per-account) so causally-related events stay on the same partition and maintain order
- [ ] This is the practical sweet spot: sensible ordering without the latency of consensus

### Red Flags
- Confusing causal consistency with total ordering (causal only orders causally-related events)
- Not providing a concrete implementation mechanism (vector clocks, per-partition ordering)

### Reference Answer
Causal consistency is the right model here — it guarantees that causally-related events (A happened before B, B depends on A) are seen in that order by all observers, while allowing truly concurrent events to be reordered. Unlike linearizability, it doesn't require consensus — achievable with much lower latency. Implementation: (1) track causal dependencies explicitly — when transaction B is created in response to A, B carries A's identifier as a dependency; (2) consumers must process A before B (buffer B until A is processed); (3) partition by account/entity so causally-related transactions for the same account always flow through the same partition (maintaining order naturally via Kafka partition ordering). For cross-account causal relationships (transfers), use vector clocks or explicit dependency tracking. This gives you the ordering guarantee where it matters without the global coordination cost of linearizability.

---

## Q9: An architect proposes building a custom Paxos implementation for your team's distributed coordination needs. They say "Raft is just simplified Paxos — we should use the real thing for maximum flexibility." How do you evaluate this proposal?

### Key Points (self-grade checklist)
- [ ] Implementing consensus algorithms correctly is notoriously difficult — even academics get it wrong
- [ ] Paxos is known for being extremely hard to understand and implement (Lamport's own writings acknowledge this)
- [ ] Raft was explicitly designed to be understandable and implementable — same guarantees, clearer structure
- [ ] Neither should be implemented from scratch — use existing battle-tested implementations (etcd, Consul, ZooKeeper)
- [ ] Custom implementations lack years of production hardening, edge-case fixes, and operational tooling

### Red Flags
- Agreeing to build a custom consensus implementation without extremely strong justification
- Not recommending an existing implementation (etcd, ZK, Consul) as the default choice

### Reference Answer
I would strongly advise against this. Implementing consensus algorithms correctly is one of the hardest problems in distributed systems — even research groups have found bugs in published Paxos implementations years after publication. The "flexibility" of Paxos doesn't justify the risk: Raft provides equivalent safety and liveness guarantees with a significantly more understandable design, which means easier code review, debugging, and maintenance. More importantly: neither should be implemented from scratch. Use etcd (Raft), ZooKeeper (Zab), or Consul (Raft) — these have years of production hardening, edge-case fixes, performance optimization, and operational tooling that a custom implementation would take years to achieve. Build on top of these services; don't rebuild them. The only valid reason for a custom implementation is if you're operating at Google/AWS scale with requirements that existing solutions genuinely can't meet.

---

## Q10: You're designing a globally distributed e-commerce system. For each of the following operations, what consistency model would you choose and why: (a) checking inventory for display, (b) username registration, (c) placing an order, (d) viewing order history?

### Key Points (self-grade checklist)
- [ ] (a) Inventory display: eventual consistency — showing slightly stale stock counts is acceptable for browsing
- [ ] (b) Username registration: linearizable — uniqueness constraint requires all nodes agree exactly one user gets each name
- [ ] (c) Placing an order: conditional update + saga — reserve inventory with compare-and-set, then coordinate payment/shipping via saga
- [ ] (d) Order history: causal consistency — orders should appear in the order they were placed (per user)
- [ ] Demonstrate understanding that different operations within the SAME system can use different consistency models

### Red Flags
- Applying the same consistency model to everything
- Using linearizability for operations that don't require it (browsing, history display)

### Reference Answer
Different operations have different consistency needs — this is why you choose per-operation, not per-system: (a) Inventory display: eventual consistency. Showing "3 in stock" when the true count is 2 is acceptable for browsing — the check-at-checkout catches the discrepancy. Saves enormous coordination cost. (b) Username registration: linearizable. Two users must not both get the same username. This requires consensus — use a linearizable uniqueness check (or just a database unique constraint on the authoritative shard). (c) Placing an order: conditional update (compare-and-set on inventory) + saga for cross-service coordination. Strong consistency only on the inventory decrement; eventual consistency for the notification/shipping steps. (d) Order history: causal consistency per user. A user's orders should appear in placement order (causal chain), but different users' orders don't need global ordering. Partition by user ID and maintain per-partition order.

---
