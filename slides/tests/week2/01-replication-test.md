# Test — Replication

> Source: *Designing Data-Intensive Applications* (Kleppmann), Ch. 5
> Questions: 10 scenario-based

---

## Q1: Your team is designing a new service that needs to serve users in North America, Europe, and Asia with sub-100ms read latency. Writes are infrequent (a few thousand per day) but reads are in the millions. Which replication topology would you choose and why?

### Key Points (self-grade checklist)
- [ ] Single-leader with read replicas in each region is the right starting point given low write volume
- [ ] Multi-leader is unnecessary because writes are infrequent — no need for local write acceptance
- [ ] Read replicas in each geography satisfy the latency requirement for reads
- [ ] Async replication is acceptable given the read-heavy workload — staleness window is short
- [ ] Acknowledge the replication lag trade-off and mention "read your own writes" mitigation if users write then immediately read

### Red Flags
- Jumping to multi-leader or leaderless without justifying why single-leader is insufficient
- Not considering replication lag implications for the (rare) users who write then read

### Reference Answer
Given infrequent writes and high read volume, I would use single-leader replication with async read replicas deployed in each region. This avoids write conflicts entirely while placing data geographically close to readers. Since writes are rare, the single leader is not a bottleneck. I would implement "read your own writes" routing for the brief window after a user submits data, directing their reads to the leader or a caught-up replica. Multi-leader adds unnecessary complexity here because we don't need fast writes in multiple regions.

---

## Q2: You've been called into an incident where a PostgreSQL primary failed over to a replica, but the application is now showing data inconsistencies — some recently confirmed orders are missing. Walk through what likely happened and how you would prevent this in the future.

### Key Points (self-grade checklist)
- [ ] Async replication means the replica may not have received the most recent writes before failover
- [ ] The old leader acknowledged writes to clients that never reached any follower
- [ ] Explain the gap between "ack to client" and "replicated to follower" in async mode
- [ ] Recommend semi-synchronous replication (at least one sync follower) for critical data
- [ ] Discuss application-level mitigation: idempotency keys to detect and re-submit lost operations

### Red Flags
- Assuming synchronous replication is always the answer without discussing the performance trade-off
- Not understanding why writes were "confirmed" but lost — conflating application ack with durability

### Reference Answer
This is a textbook async replication data-loss scenario. The primary acknowledged writes to clients before replicating them to the follower. When the primary died, those writes existed only on the failed node. To prevent this, I would configure semi-synchronous replication so at least one follower confirms each write before the leader acks the client. For the immediate incident, I would check the old primary's WAL (if recoverable) to identify lost transactions, then replay them. Long-term, critical paths like order confirmation should use synchronous replication to at least one replica, accepting the latency cost for durability.

---

## Q3: Your company runs a collaborative document editing tool. Users in different offices frequently edit the same documents simultaneously. An architect proposes using a standard single-leader PostgreSQL setup. What concerns would you raise, and what would you recommend instead?

### Key Points (self-grade checklist)
- [ ] Single-leader means all writes route to one datacenter — high latency for remote offices
- [ ] Collaborative editing is inherently multi-writer — users expect their local edits to feel instant
- [ ] Multi-leader or leaderless with CRDTs is more appropriate for this use case
- [ ] Discuss conflict resolution strategies: CRDTs for text, OT (Operational Transformation), or custom merge logic
- [ ] Acknowledge the added complexity of conflict resolution as the trade-off for local write acceptance

### Red Flags
- Not identifying that collaborative editing is fundamentally a multi-writer problem
- Proposing multi-leader without addressing how conflicts are resolved

### Reference Answer
A single-leader setup is wrong for collaborative editing because every keystroke would require a round-trip to the leader — creating unacceptable latency for remote offices and a terrible user experience. This is a textbook multi-leader scenario where each user's device acts as a local leader while editing. I would recommend using CRDTs or Operational Transformation for text, which are conflict-free by construction. Each client applies edits locally (instant feedback), then reconciles asynchronously. Google Docs, Figma, and similar tools use this exact model. The trade-off is implementation complexity in the merge algorithm, but it's well-understood territory.

---

## Q4: A junior engineer asks you to explain why their quorum configuration of n=5, w=1, r=1 is causing stale reads in their Cassandra cluster. How would you explain this and what would you recommend?

### Key Points (self-grade checklist)
- [ ] w + r > n is required for quorum guarantee; here w+r=2 which is NOT > 5
- [ ] With w=1, r=1, the read set and write set may not overlap — you might read from a node that didn't receive the write
- [ ] Explain the pigeonhole principle: overlap guarantees at least one node in the read set has the latest write
- [ ] Recommend w=3, r=3 for strong consistency, or w=2, r=4 / w=3, r=3 depending on read/write balance
- [ ] Discuss the availability trade-off: stricter quorums mean more nodes must be available for each operation

### Red Flags
- Not being able to articulate the w + r > n rule and why it matters
- Recommending w=5, r=5 without discussing the availability/performance impact

### Reference Answer
Your configuration violates the quorum equation: w + r must be greater than n for reads to guarantee seeing the latest write. With w=1 and r=1, both equal 2, which is less than n=5. This means a read might hit a node that never received the latest write. I'd recommend at minimum w=3, r=3 (strict quorum) for strong consistency. If you need faster writes, try w=2, r=4. The trade-off: stricter quorums reduce availability (more nodes must respond) and increase latency (you wait for more responses). Choose based on whether your workload prioritizes write speed, read speed, or consistency.

---

## Q5: You're migrating a mainframe application's data to a cloud PostgreSQL database. During the transition, both systems need to stay in sync. How would you design the replication strategy, and what are the key risks?

### Key Points (self-grade checklist)
- [ ] Use Change Data Capture (CDC) from the mainframe transaction log to stream changes to cloud DB
- [ ] CDC is non-invasive — doesn't require mainframe code changes
- [ ] Logical/row-based replication works across heterogeneous systems (mainframe DB to PostgreSQL)
- [ ] Key risk: bidirectional sync creates write conflicts if both systems accept writes simultaneously
- [ ] Phase the migration: reads first (verify), then writes, then retire mainframe — not all at once

### Red Flags
- Proposing dual-writes from the application layer without acknowledging the consistency risks
- Not mentioning CDC as the industry-standard approach for heterogeneous replication

### Reference Answer
I would use CDC from the mainframe's transaction log (DB2 journal or VSAM change log) to Kafka, then consume from Kafka into PostgreSQL. This is non-invasive — no mainframe code changes needed. The key risk is the transition period where both systems must stay consistent. I'd phase it: first replicate mainframe-to-cloud via CDC and shift reads to verify correctness. Then gradually shift writes to the cloud system while maintaining reverse sync for rollback capability. Never dual-write from the application — it creates irreconcilable conflicts. The CDC approach leverages the same principles as logical replication but across heterogeneous platforms.

---

## Q6: A monitoring alert fires: users report that after posting a comment, they refresh the page and their comment is gone. But if they wait 30 seconds, it appears. What replication anomaly is this, and how would you fix it without routing all reads to the leader?

### Key Points (self-grade checklist)
- [ ] This is the "reading your own writes" anomaly — write goes to leader, read hits stale follower
- [ ] The user's write hasn't propagated to the follower they're reading from within the refresh window
- [ ] Fix 1: Track timestamp of own writes; route reads to a replica caught up past that timestamp
- [ ] Fix 2: Sticky sessions — bind user to the same replica so they see monotonic progress
- [ ] Fix 3: For a short window after writing (e.g., 60 seconds), route that user's reads from the leader

### Red Flags
- Confusing this with eventual consistency being "broken" rather than an expected replication lag scenario
- Proposing to make all replication synchronous as the only solution

### Reference Answer
This is the classic "read your own writes" anomaly. The user's comment goes to the leader, but their subsequent GET hits a follower that hasn't yet received the replication update. Without routing all reads to the leader, I'd implement a short read-from-leader window: after any write, the user's session is flagged with a timestamp, and for the next 30-60 seconds, their reads are routed to the leader or a follower guaranteed to be caught up past that timestamp. Alternatively, sticky sessions binding the user to one replica ensures monotonic progress. The root cause isn't a bug — it's the inherent cost of async replication that we must design around.

---

## Q7: Your team is debating between last-write-wins (LWW) and CRDTs for conflict resolution in a multi-leader shopping cart service. What trade-offs would you present to help them decide?

### Key Points (self-grade checklist)
- [ ] LWW silently drops data — if two users add items "simultaneously," one add disappears
- [ ] For a shopping cart, data loss is unacceptable — users expect their additions to be preserved
- [ ] CRDTs (specifically add-wins sets or OR-sets) merge automatically without data loss
- [ ] LWW is simpler to implement and fine when "latest value" semantics are acceptable (e.g., user profile updates)
- [ ] CRDTs are more complex but fit data models that accumulate (counters, sets, lists)

### Red Flags
- Recommending LWW for a shopping cart without acknowledging that items will silently vanish
- Not understanding that CRDTs are limited to specific data structures (not a universal solution)

### Reference Answer
For a shopping cart, I would strongly recommend CRDTs over LWW. A shopping cart is an additive data structure — users add items, and both additions should be preserved. LWW would silently discard one user's item if two adds happen concurrently with close timestamps, which is unacceptable for e-commerce. An OR-Set (observed-remove set) CRDT handles this naturally: concurrent adds are merged, and removes only affect items the remover has observed. The trade-off is implementation complexity — CRDTs require specific data modeling — but for cart-like structures, it's well-understood. LWW is appropriate for simpler cases like "last profile photo update wins" where overwriting is the desired semantic.

---

## Q8: You observe that a read replica is consistently 5 minutes behind the leader during peak hours but catches up during off-hours. Your SLA requires reads to be no more than 10 seconds stale. What are your options?

### Key Points (self-grade checklist)
- [ ] The replica is I/O or CPU bound during peak hours — cannot apply the replication log fast enough
- [ ] Option 1: Scale up the replica hardware to handle the apply rate
- [ ] Option 2: Add more replicas to distribute the read load (reducing per-replica query load frees resources for replication)
- [ ] Option 3: Route reads to replicas only when their lag is within SLA, falling back to leader otherwise
- [ ] Option 4: Implement monitoring that alerts or sheds load when replication lag exceeds threshold

### Red Flags
- Proposing synchronous replication without understanding it would slow writes to the pace of the slowest replica
- Not diagnosing why the replica falls behind (likely query load competing with replication apply)

### Reference Answer
A 5-minute lag during peak hours suggests the replica can't apply the replication log fast enough while also serving read queries. I'd first instrument whether it's CPU, I/O, or network bound. Then I'd consider: (1) scaling the replica vertically so it can both serve reads and apply changes, (2) adding more read replicas to distribute query load so each individual replica has more headroom for replication, (3) implementing lag-aware routing that only directs reads to replicas within the 10-second SLA threshold and falls back to the leader when all replicas are too stale. Monitoring replication lag as a key SLI with alerts at 5 seconds would give early warning before the SLA is breached.

---

## Q9: A third-party vendor proposes using sloppy quorums for your payment processing system to ensure "high availability." What would your response be?

### Key Points (self-grade checklist)
- [ ] Sloppy quorums trade consistency for availability — writes can go to "wrong" nodes when correct ones are unavailable
- [ ] This breaks the quorum guarantee: reads might not see the latest write even with w+r>n
- [ ] Payment processing requires strong consistency — you cannot risk reading stale balances or double-processing
- [ ] Sloppy quorums + hinted handoff are appropriate for eventually-consistent use cases, not financial transactions
- [ ] Recommend strict quorums or single-leader with synchronous replication for payment paths

### Red Flags
- Accepting sloppy quorums for financial data without questioning the consistency implications
- Not understanding the difference between sloppy and strict quorums

### Reference Answer
I would push back strongly. Sloppy quorums allow writes to succeed on nodes outside the designated set when the "correct" nodes are unavailable. This means a subsequent read (even with w+r>n) might miss the latest write — the quorum intersection guarantee is voided. For payment processing, this is unacceptable: you could read a stale balance and approve a transaction that should be declined, or miss a pending charge. Payments need strict quorums or, better, single-leader with synchronous replication to at least one follower. Sloppy quorums are designed for use cases where availability trumps consistency (shopping carts, session data) — not financial transactions where correctness is non-negotiable.

---

## Q10: During a leader failover in your database cluster, the old leader comes back online after 30 seconds. Your ops team asks how to safely reintegrate it. What's your procedure, and what's the worst-case scenario if you get it wrong?

### Key Points (self-grade checklist)
- [ ] Worst case: split-brain — old leader accepts writes while new leader is also active, creating divergent histories
- [ ] The returning node must be forced to join as a follower of the new leader, not resume as leader
- [ ] Any writes the old leader accepted after the failover (during the 30s window) may conflict with the new leader's writes
- [ ] Procedure: fence the old leader (reject its writes), discard or reconcile its divergent WAL, then re-add as follower
- [ ] Fencing tokens or epoch numbers ensure downstream systems reject stale-leader writes

### Red Flags
- Not mentioning split-brain as the primary risk
- Allowing the old leader to simply resume leadership without considering what happened during its absence

### Reference Answer
The primary risk is split-brain: if the old leader doesn't know it's been replaced, it might still accept writes, creating divergent transaction histories that are extremely painful to reconcile. My procedure: (1) fence the old leader immediately using STONITH or by revoking its write access, (2) compare its WAL position against the new leader to identify any divergent writes, (3) if divergent writes exist, manually reconcile or discard them (depending on whether clients received acks), (4) reconfigure the old node as a follower of the new leader and let it catch up. Going forward, I'd implement epoch-based fencing tokens so that even if a stale leader issues writes, downstream storage rejects them because it has already seen a higher epoch from the new leader.

---
