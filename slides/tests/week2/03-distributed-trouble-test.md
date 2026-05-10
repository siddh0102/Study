# Test — The Trouble with Distributed Systems

> Source: *Designing Data-Intensive Applications* (Kleppmann), Ch. 8
> Questions: 10 scenario-based

---

## Q1: Your team is migrating a mainframe CICS application to microservices. A developer says "we can just replace the internal subroutine calls with HTTP calls — same thing." What would you tell them about the fundamental differences, and what design changes are needed?

### Key Points (self-grade checklist)
- [ ] Mainframe subroutine calls are in-process with shared-fate failure — they either succeed or the whole LPAR dies together
- [ ] Network calls have ambiguous failure modes: success, silent failure, partial success, or unbounded delay
- [ ] You cannot distinguish a crashed server from a slow network or a lost response
- [ ] Every network call needs explicit timeouts, retries, idempotency, and fallback behavior
- [ ] The mental model must shift from "calls succeed or throw" to "calls may be in an unknown state permanently"

### Red Flags
- Treating network calls as equivalent to local function calls
- Not mentioning partial failure as the fundamental difference

### Reference Answer
This is the most common mistake in mainframe-to-cloud migrations. A CICS subroutine call is synchronous, nanosecond-latency, and shared-fate — it either returns or the entire LPAR crashes together. An HTTP call can fail in ways that look identical from the caller: the request might be lost, the server might crash after processing, or the response might be dropped. You literally cannot tell which happened. Every network call needs: (1) a timeout so you don't hang forever, (2) retry logic with idempotency keys so retries are safe, (3) circuit breakers so one failing downstream doesn't cascade, and (4) explicit handling of the "unknown" state. This isn't just adding error handling — it's a fundamental redesign of every interaction boundary.

---

## Q2: You receive a page at 2 AM: your service's health checks are flapping — nodes are being declared dead and then coming back every few minutes. No actual crashes are occurring. What are the likely causes and how would you stabilize the system?

### Key Points (self-grade checklist)
- [ ] GC pauses (stop-the-world) can cause nodes to miss heartbeat deadlines, making them appear dead
- [ ] Timeout too aggressive — the health check timeout is shorter than the node's worst-case pause duration
- [ ] Network congestion or packet loss causing intermittent heartbeat delivery failures
- [ ] Fix: increase timeout with safety factor, use adaptive timeouts based on p99 response times
- [ ] Investigate GC logs for long pauses; consider tuning GC or moving to concurrent collectors

### Red Flags
- Assuming the nodes are actually crashing without investigating process pauses
- Not considering that the timeout itself might be misconfigured

### Reference Answer
Flapping without actual crashes strongly suggests process pauses (likely GC stop-the-world events) or network jitter causing missed heartbeats. I'd investigate in this order: (1) check GC logs for pauses exceeding the health check timeout — Java CMS or G1 can pause for seconds under memory pressure; (2) check network metrics for packet loss or latency spikes between the health checker and the nodes; (3) review the timeout configuration — if it's set too aggressively relative to the node's worst-case pause duration, false positives are inevitable. Fix: increase the timeout to accommodate p99.9 response time + a safety factor, implement adaptive timeouts that adjust based on recent network behavior, and consider GC tuning (smaller heap, ZGC/Shenandoah for lower pause times) to reduce the maximum pause duration.

---

## Q3: A senior engineer proposes using wall-clock timestamps (System.currentTimeMillis) to determine the "winning" write in a last-write-wins conflict resolution strategy across multiple datacenters. What's wrong with this approach?

### Key Points (self-grade checklist)
- [ ] Clocks across machines are never perfectly synchronized — NTP achieves at best tens of milliseconds accuracy
- [ ] Two writes within the clock skew window have unreliable ordering — "later" timestamp doesn't mean "happened later"
- [ ] NTP can jump backward (corrections), making a chronologically later event get an earlier timestamp
- [ ] Leap seconds, VM migrations, and clock drift all corrupt wall-clock ordering
- [ ] Alternative: use logical clocks (Lamport timestamps, vector clocks) or a centralized sequencer for ordering

### Red Flags
- Assuming NTP makes clocks "good enough" for ordering across machines
- Not understanding that clock skew means LWW with wall-clock can silently lose data

### Reference Answer
Wall-clock timestamps cannot reliably order events across machines. Even with NTP, clocks differ by 10-100ms — any two writes within that window have arbitrary ordering. Worse, NTP corrections can move time backward, making a genuinely-later write appear earlier. This means LWW with wall-clock timestamps silently and randomly discards writes — you'll lose data with no indication of which write was "really" last. For cross-datacenter conflict resolution, use logical timestamps (Lamport clocks give total order, vector clocks detect concurrency) or a centralized sequencer. Google solved this with TrueTime (bounded uncertainty + deliberate wait-out), but that requires atomic clocks in every datacenter — not available to most of us. For everyone else: don't use wall-clock time for distributed ordering.

---

## Q4: Your service holds a distributed lock (via Redis) to perform an exclusive operation. During an incident review, you discover that the lock holder experienced a 12-second GC pause, during which another node acquired the lock and performed the same operation. How do you prevent this class of bug?

### Key Points (self-grade checklist)
- [ ] Process pauses mean a lock holder can be "frozen" without knowing time has passed — the lock expires while the node is paused
- [ ] The node resumes after the pause and continues operating as if it still holds the lock
- [ ] Solution: fencing tokens — monotonically increasing IDs issued with each lock acquisition
- [ ] Downstream storage checks the token: if it has seen a higher token, it rejects the stale holder's operations
- [ ] The lock alone is insufficient — the safety guarantee must be enforced at the resource being protected

### Red Flags
- Suggesting longer lock TTLs as the primary fix (doesn't solve unbounded pauses)
- Not understanding that the lock holder cannot detect its own pause

### Reference Answer
This is the classic "paused lock holder" problem. The node holding the lock paused for GC — during which it had no awareness of time passing. The lock expired, another node legitimately acquired it, and then the original node resumed and continued operating as if it still held the lock. Longer TTLs don't fix this because pauses can be arbitrarily long. The solution is fencing tokens: each lock acquisition gets a monotonically increasing token number. The lock holder includes this token with every operation it performs. The downstream resource (database, file system, API) tracks the highest token it has seen and rejects any operation with a lower token. This way, even if a stale holder sends commands after resuming from a pause, the resource rejects them because it has already accepted commands from the new holder's higher-numbered token.

---

## Q5: Your distributed system operates across three availability zones. Network monitoring shows that Zone A can communicate with Zone B, and Zone B can communicate with Zone C, but Zone A cannot reach Zone C directly. How does this partial partition affect your system, and what design decisions does it force?

### Key Points (self-grade checklist)
- [ ] This is an asymmetric/partial network partition — not a clean split but a complex topology
- [ ] Nodes in Zone A and Zone C may disagree about cluster membership and leadership
- [ ] Quorum-based systems: if the majority is in any two zones that can communicate, they can make progress
- [ ] Zone A and Zone C might each think the other is "down" and attempt independent leadership elections
- [ ] Design: ensure quorum decisions require a true majority (not just "can I reach some nodes?")

### Red Flags
- Assuming network partitions are always clean binary splits
- Not considering that asymmetric partitions create more complex failure modes than total splits

### Reference Answer
This asymmetric partition is more dangerous than a clean split because the transitive communication path (A-B-C) exists but direct communication doesn't. If you have 5 nodes (2 in A, 1 in B, 2 in C), both A and C can form a majority with B, potentially electing competing leaders. The design must ensure: (1) consensus algorithms (Raft/Paxos) see this correctly because they require direct communication for votes — A cannot count C's vote if received via B relay; (2) leader election requires direct heartbeats, not transitive reachability; (3) the system is tested with asymmetric partition injection, not just "kill a zone" tests. In practice, Zone B becomes the kingmaker — whichever zone maintains direct communication with B can form a quorum. Monitor for split-brain indicators (multiple leaders claiming authority) as a critical alert.

---

## Q6: A team proposes adding Byzantine fault tolerance to your internal microservices architecture because "we need to handle any possible failure." How do you evaluate this proposal?

### Key Points (self-grade checklist)
- [ ] BFT protects against nodes that lie or behave maliciously — relevant for blockchain, aerospace, multi-party adversarial systems
- [ ] Internal services trust each other — you control all the code, there's no adversarial component
- [ ] BFT requires 3f+1 nodes to tolerate f Byzantine faults — massive infrastructure overhead
- [ ] The correct boundary for untrusted input is at the edge (user input validation, third-party API validation)
- [ ] For internal services, crash-fault tolerance (Raft, Paxos) is sufficient and much cheaper

### Red Flags
- Accepting BFT for internal services without questioning whether the threat model justifies it
- Not understanding the difference between crash faults (node stops) and Byzantine faults (node lies)

### Reference Answer
I would reject this proposal. Byzantine fault tolerance protects against nodes that send deliberately wrong or contradictory messages — appropriate for blockchains (mutually distrusting parties) or aerospace (radiation-induced bit flips). In our internal microservices, we control all the code and infrastructure — our threat model is crash faults (nodes stop responding), not Byzantine faults (nodes actively lying). BFT requires 3f+1 nodes to tolerate f faults, tripling our infrastructure costs. Instead, we should use crash-fault-tolerant consensus (Raft) for coordination, validate untrusted input at the API boundary (user requests, partner data), and invest in monitoring/observability to detect software bugs quickly. The right security boundary is at the edge of our system, not between internal services.

---

## Q7: Your team is choosing a timeout strategy for a service that calls a downstream dependency. The downstream has a p50 latency of 20ms, p99 of 200ms, and p99.9 of 2 seconds. What timeout would you set and why? What happens if you get it wrong in either direction?

### Key Points (self-grade checklist)
- [ ] Timeout should be slightly above p99.9 (e.g., 2.5-3 seconds) to accommodate tail latency without excessive false positives
- [ ] Too short (e.g., 250ms): 1% of legitimate calls timeout, triggering unnecessary retries that increase downstream load
- [ ] Too long (e.g., 30 seconds): real failures hold threads/connections for 30s, exhausting pools and cascading
- [ ] Consider adaptive timeouts that track rolling p99.9 and adjust automatically
- [ ] The 2-second p99.9 tail suggests potential GC pauses or resource contention — worth investigating as a separate concern

### Red Flags
- Setting timeout at p50 or p99 without considering tail latency
- Using a static timeout without monitoring false-positive rates

### Reference Answer
I would set the timeout at approximately 2.5-3 seconds — slightly above the p99.9 of 2 seconds with a safety buffer. This means 99.9% of legitimate calls complete within the timeout, and we false-timeout on only 0.1% of calls. If we set it too short (say 250ms near the p99), 1% of legitimate requests timeout, generating retry load on an already-slow downstream — exactly when it needs less traffic. If too long (30 seconds), when the downstream is genuinely hung, each caller holds a thread for 30 seconds; with 100 concurrent calls, the thread pool exhausts in seconds, cascading the failure to OUR callers. I'd also implement adaptive timeouts — tracking rolling p99.9 and adjusting automatically — because the downstream's latency profile changes under load. And I'd investigate why p99.9 is 10x the p99 — that 2-second tail likely indicates GC pauses or lock contention worth fixing at the source.

---

## Q8: After a deployment, your service starts receiving sporadic "connection reset" errors from a downstream service, but only from certain pods. The downstream service team says everything looks fine on their end. How would you systematically diagnose this?

### Key Points (self-grade checklist)
- [ ] Network issues in distributed systems are often partial and asymmetric — some pods affected, others fine
- [ ] Check if affected pods are on the same host/rack/AZ — could be a localized network issue
- [ ] Connection resets can indicate: TCP keepalive mismatch, load balancer idle timeout, firewall rule, or intermediate proxy dropping connections
- [ ] The deployment may have changed connection pool settings, timeout configurations, or introduced longer-lived connections
- [ ] Use distributed tracing and network-level metrics to correlate affected pods with network topology

### Red Flags
- Blaming the downstream service without investigating the network path
- Not considering infrastructure-level causes (load balancers, firewalls, connection pool settings)

### Reference Answer
I'd approach this systematically: (1) Correlate affected pods with infrastructure topology — are they on the same node, rack, or AZ? Localized resets suggest a network switch or firewall issue specific to that path. (2) Check whether the deployment changed connection pool settings — longer idle times might exceed a load balancer's idle timeout, causing it to silently drop connections that the pod still thinks are alive. (3) Examine connection lifecycle — if the new code holds connections longer, intermediate proxies or NAT gateways may be timing them out. (4) Use tcpdump/packet capture on affected pods to see who is sending the RST (the downstream, a load balancer, or a firewall). (5) Check if the downstream recently deployed too — their load balancer might have new routing rules. The key insight: "connection reset" tells you WHO sent the RST but not WHY — the answer is usually in the infrastructure between the two services, not in either service's code.

---

## Q9: A junior engineer asks: "If we can't trust any single node's view of the cluster, how does anything ever get decided in a distributed system?" How would you explain the concept of truth-by-majority?

### Key Points (self-grade checklist)
- [ ] No single node has complete information — it can't even trust its own judgment about cluster state
- [ ] Truth is defined by what a majority (quorum) of nodes agree on — this is the foundation of consensus
- [ ] A node that's partitioned away from the majority must step down — it literally cannot know what's true
- [ ] This is why consensus algorithms require a majority (e.g., 3/5 nodes) — minority partitions cannot make decisions
- [ ] Practical example: leader election — a node is only the leader if a majority acknowledges it

### Red Flags
- Suggesting that any single node can unilaterally determine cluster state
- Not connecting this to why consensus algorithms require majorities

### Reference Answer
In a distributed system, a single node's perspective is unreliable — it might be network-partitioned, experiencing a pause, or receiving stale information. The only reliable notion of truth is what a MAJORITY of nodes agree on. This is why consensus algorithms like Raft require 3 out of 5 nodes to agree before any decision is final — a majority by definition includes at least one node from any possible partition. A node that can only reach 2 out of 5 peers must step down from any leadership role because it cannot determine whether the other 3 are dead or whether it's the one that's partitioned. This isn't a limitation — it's the foundational insight that makes distributed systems safe. Leader election, lock acquisition, configuration changes — all require majority agreement. A minority can never safely make decisions.

---

## Q10: Your system uses correlation IDs for distributed tracing across 15 microservices. During an incident, the trace shows a request entering Service A but no corresponding trace in Service B, even though Service A logs show it sent the request. What are the possible explanations and how would you design better observability?

### Key Points (self-grade checklist)
- [ ] The request may have been lost by the network (packet drop), rejected by a load balancer, or queued in a buffer
- [ ] Service B may have received it but crashed before logging (or the log was lost during crash)
- [ ] A network device between them (proxy, service mesh sidecar) may have intercepted and dropped it
- [ ] Improve: add tracing at the network layer (mesh-level spans), not just application-level; add send/receive confirmation at both ends
- [ ] Consider that "Service A sent it" means A's code executed the send call — not that the bytes reached B

### Red Flags
- Assuming "A sent it" guarantees "B received it" — this conflates intention with delivery
- Not considering the infrastructure between the two services as a source of message loss

### Reference Answer
"Service A sent it" only means A's application code executed the network send call — the bytes may never have reached B. Possible explanations: (1) the packet was dropped by the network; (2) a load balancer or service mesh proxy between A and B rejected it (rate limiting, circuit breaker, connection pool full); (3) Service B received it but crashed before logging the trace; (4) the trace infrastructure itself dropped the span (sampling, buffer overflow). To improve: add tracing at the infrastructure layer — mesh proxies (Envoy) can log every request they forward or reject, creating spans at the network level independent of application code. Add explicit send/receive acknowledgment pairs in the trace. And instrument the gaps: load balancers, queues, and proxies should all emit their own spans so you can see exactly where a request disappeared in transit.

---
