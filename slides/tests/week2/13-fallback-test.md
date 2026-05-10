# Test — Avoiding Fallback in Distributed Systems

> Source: AWS Builders' Library — *Avoiding fallback in distributed systems*
> Questions: 9 scenario-based

---

## Q1: Your team adds a fallback to a popular product recommendation service: "if the personalization engine is down, show the top-20 best sellers." During a personalization outage affecting 1% of traffic, the fallback fires and the "top-20" query overwhelms the catalog database (which was sized for its normal load). The 1% outage becomes a 100% site outage. Explain what happened and what you'd do differently.

### Key Points (self-grade checklist)
- [ ] The fallback shifted load characteristics: personalized recommendations were pre-computed (cached), but the fallback queries the catalog DB in real-time
- [ ] The catalog DB was never sized for 100% of recommendation traffic — it was sized for its normal query patterns
- [ ] The fallback turned a contained failure (1% of users see generic content) into a catastrophic failure (entire site down)
- [ ] Better approach: pre-compute the top-20 list and serve from cache/CDN — the fallback must not create new load on a different system
- [ ] Or: just fail clearly — show "recommendations unavailable" instead of triggering an untested fallback that hammers another system

### Red Flags
- Not identifying that the fallback shifted load to an undersized system
- Treating fallbacks as inherently safe without analyzing their capacity impact

### Reference Answer
This is the textbook "fallback causes the outage" scenario (similar to Amazon 2001). The personalization engine served recommendations from a pre-computed cache — minimal catalog DB load. The fallback bypassed this cache and hit the catalog DB directly with a "top-20 best sellers" query for every request. The catalog DB, sized for its normal read patterns (product pages, search), received 100% of recommendation traffic — a load it was never designed to handle. It collapsed, taking the site down. The fix: (1) Pre-compute the fallback data and store it statically (S3, CDN, local cache). The fallback should never create real-time load on another system. (2) Or: don't fall back at all. Show an empty recommendations section or "temporarily unavailable" — contained failure, zero blast radius. The principle: a fallback that shifts load to an unsized system is worse than no fallback.

---

## Q2: During a cloud migration, an architect proposes: "if our new cloud service fails, we'll fall back to the mainframe." This gives stakeholders confidence. Why is this almost certainly a bad idea, and what would you recommend instead?

### Key Points (self-grade checklist)
- [ ] The mainframe is not sized for cloud-level traffic spikes — it's sized for its own steady-state workload
- [ ] The fallback path is exercised rarely/never — it will have bugs (expired credentials, changed APIs, stale data)
- [ ] Data divergence: if cloud has been processing writes, falling back to mainframe means serving stale/conflicting data
- [ ] Compounds failure modes: now you're coupling the availability of BOTH systems — either failing affects users
- [ ] Better: make the cloud service reliable on its own (redundancy, multi-AZ, circuit breakers) rather than maintaining a fallback to legacy

### Red Flags
- Accepting "fallback to mainframe" without analyzing the capacity, data, and testing implications
- Not recognizing this as a psychological comfort blanket rather than a real engineering solution

### Reference Answer
This is one of the most common — and most dangerous — migration anti-patterns. Problems: (1) The mainframe is sized for its own load, not the cloud's traffic. If the cloud normally handles 10,000 RPS and you fall back, the mainframe receives a traffic spike it was never provisioned for — you've now crashed two systems. (2) The fallback path is untested under real conditions. After 6 months of the cloud working fine, the mainframe-fallback path has: expired service accounts, API changes, network route updates, and data format drift. When it fires, it fails. (3) Data divergence: the cloud has been processing writes for months. Falling back to the mainframe means serving stale data — potentially dangerous for financial/regulatory contexts. My recommendation: invest the engineering effort that would go into maintaining a fallback path into making the cloud service resilient (multi-AZ, auto-scaling, chaos testing). The mainframe is a migration source, not a hot standby.

---

## Q3: The article claims "the most reliable fallback is no fallback — fast failure with a clear error." A product manager pushes back: "We can't show errors to users! We need SOMETHING." How do you reconcile these positions?

### Key Points (self-grade checklist)
- [ ] The article's point: an untested fallback that fires under stress is likely to make things worse
- [ ] The PM's point is valid: users need a usable experience, not HTTP 500 pages
- [ ] Reconciliation: "fast failure" doesn't mean raw error pages — it means graceful degradation designed as part of the normal UX
- [ ] Design degraded modes INTO the primary path (cached data, simplified UI) rather than as emergency fallback code
- [ ] If you must have an alternative path, exercise it continuously in production (10% traffic) so it's always tested

### Red Flags
- Taking either extreme: "always show errors" or "always have a fallback"
- Not distinguishing between "coded fallback to a different system" (dangerous) and "graceful UX degradation" (good)

### Reference Answer
Both are right — they're just defining "fallback" differently. The article argues against coded fallback to a different system path that only fires during emergencies (untested, likely broken). The PM wants usable degradation — which is achievable without the dangerous kind of fallback. Reconciliation: (1) Design graceful degradation INTO the primary path, not as separate emergency code. Example: the recommendation component shows "Popular items" from a static cache when personalization data isn't available — but this cache is refreshed daily and served continuously (it's always warm, always tested). (2) Client-side graceful failure: the UI renders without the recommendations section entirely — no broken layout, just a simpler page. (3) If you must have an alternative code path, run 10% of traffic through it continuously so it's never "emergency-only untested code." The principle: degraded modes should be always-live variants of the normal path, not dormant emergency code.

---

## Q4: Your service has a "retry with fallback" pattern: if the primary call fails after 3 retries, fall back to a secondary service. The retries themselves are effectively hidden fallback behavior. Explain why this is dangerous and how you'd make it visible.

### Key Points (self-grade checklist)
- [ ] Hidden retries are undocumented fallback — the system silently operates in degraded mode without anyone noticing
- [ ] A spike in retry rate means the primary path is failing, but because retries succeed, no alerts fire — problems go undetected
- [ ] The retry budget masks degradation: the primary could be failing 50% of the time and nobody notices until the retry budget is exhausted
- [ ] Make retries visible: monitor retry rate as a first-class SLI, alert when it exceeds baseline
- [ ] The combination (retries + fallback) compounds: retries add load to a struggling primary, THEN the fallback shifts load to a secondary

### Red Flags
- Treating successful retries as "everything is fine" in monitoring
- Not monitoring retry rate as an independent health signal

### Reference Answer
Hidden retries are fallbacks in disguise — they mask degradation until it's catastrophic. If your primary call succeeds 95% of the time but retries handle the other 5%, your dashboards show 100% success rate. Nobody investigates the primary's degradation until the retry budget is exhausted and errors suddenly spike from 0% to 5% (or worse, 50% if the primary deteriorated further while masked). The danger: you don't know your system is operating in "degraded mode" (relying on retries) until the degradation overwhelms the retry mechanism. Fix: (1) Monitor retry rate as a top-level SLI — distinct from success rate. Alert when retry rate exceeds baseline (e.g., >1% triggers investigation). (2) Separate retry-assisted success from first-attempt success in dashboards. (3) If the retry rate creeps up over weeks, investigate the primary — it's degrading. Treat elevated retries as an early warning, not a successful mitigation.

---

## Q5: An engineer proposes a fallback strategy where the service maintains two database connections: primary (cloud PostgreSQL) and fallback (local SQLite with recent data). If primary fails, reads serve from SQLite. Evaluate this design.

### Key Points (self-grade checklist)
- [ ] This is a local cache masquerading as a fallback — the SQLite copy is stale by definition
- [ ] If positioned as "push data proactively" (pre-populate SQLite from CDC): this is the article's recommended "push-based" alternative — acceptable
- [ ] If the SQLite is populated by opportunistic caching (not systematically): data will be incomplete and unpredictably stale
- [ ] Critical question: what consistency guarantees does the application need? Financial data from stale SQLite is dangerous
- [ ] If the fallback is always-warm and continuously fed: it's not really a "fallback" — it's a local read replica (always-live path)

### Red Flags
- Accepting stale database fallbacks for use cases requiring strong consistency
- Not questioning how the SQLite data stays current and what happens when it's stale

### Reference Answer
This depends entirely on how the SQLite data is maintained and what consistency the application requires. If it's systematically fed (CDC pipeline pushes every committed change to SQLite within seconds): this is the article's "push data proactively" pattern — one of the recommended alternatives. The SQLite is always warm, always current, and the "fallback" is actually a local read path exercised (or at least validated) continuously. This is acceptable. If it's opportunistically cached (only populated when reads happen to succeed): the data is unpredictably stale and incomplete — you might serve a customer their balance from 3 hours ago during a critical financial operation. Dangerous. Key evaluation: (1) Is the SQLite path tested continuously? (2) How stale can data be before it's harmful? (3) Does the application clearly indicate "serving cached data" to users? For reference data (product catalog, config): fine. For transactional data (balances, orders): risky without clear staleness indication.

---

## Q6: Your service has zero fallback — when the downstream is unavailable, it returns a clear 503 with a Retry-After header. A stakeholder argues this is "poor reliability." How do you defend this design choice?

### Key Points (self-grade checklist)
- [ ] A clear error is actually MORE reliable than a fallback that might produce wrong data or cascade failures
- [ ] The caller knows exactly what happened and can make an informed decision (retry, queue, show error)
- [ ] Fallbacks that produce wrong results under stress are LESS reliable — they fail silently with data corruption
- [ ] The Retry-After header tells the caller exactly when to try again — cooperative back-pressure
- [ ] "Reliability" should be measured by "correct behavior under all conditions," not "never shows an error"

### Red Flags
- Equating "never shows errors" with "reliable" (a system can show errors and still be correctly reliable)
- Not being able to articulate why clear failure is sometimes better than degraded success

### Reference Answer
I'd reframe: reliability isn't "never shows errors" — it's "always behaves correctly." A 503 with Retry-After is correct, predictable behavior that the caller can handle. Compare to a fallback that returns stale data during an outage: the caller THINKS it got a valid response but makes decisions on wrong data — that's a silent correctness failure, which is far worse than an explicit error. My design is reliable in the deepest sense: (1) The service never lies about its state. (2) The caller gets clear signal (retry logic, queue for later, or show "temporarily unavailable"). (3) The failing downstream isn't hammered by fallback logic that shifts load elsewhere. (4) The blast radius is contained to the specific operation that needs the downstream. What the stakeholder likely wants is graceful degradation — which I'd provide through the UI layer (show cached content, hide the affected section) rather than through a backend fallback path that fires under conditions we can't test.

---

## Q7: The article recommends "convert fallback to primary — exercise both paths continuously." Design how you'd implement this for a recommendation engine that currently has a "personalized → generic" fallback.

### Key Points (self-grade checklist)
- [ ] Run both paths in production continuously: 90% personalized, 10% generic (not just as emergency fallback)
- [ ] Monitor both paths' latency, error rate, and resource usage continuously — both are "known quantities"
- [ ] When the personalized path fails: shift to the generic path which is already warm, tested, and capacity-planned
- [ ] This isn't really "fallback" anymore — it's traffic shifting between two live paths
- [ ] Bonus: A/B testing the 10% generic traffic validates that the generic experience is acceptable before relying on it

### Red Flags
- Keeping the generic path as dormant code that only fires during emergencies
- Not monitoring and capacity-planning the generic path since it's "just a fallback"

### Reference Answer
I'd redesign so both paths run continuously: (1) Route 90% of traffic through the personalized engine and 10% through the generic ("top sellers") path. Both are live, monitored, and capacity-planned. (2) The generic path serves its 10% from pre-computed data in Redis (refreshed hourly) — it's always warm and its capacity characteristics are well-understood. (3) When the personalized engine fails: shift the routing from 90/10 to 0/100 — all traffic goes to the generic path, which is already handling 10% and is known to support at least 10x that capacity (tested via periodic load tests against it). (4) This isn't a "fallback" anymore — it's a traffic shift between two always-live paths. You know it works because you've been running it every day. (5) Monitor both paths independently: if the generic path degrades, you know immediately (not 6 months later when it fires for the first time).

---

## Q8: During an architecture review, you find that a critical payment validation step has a fallback: "if the fraud detection service is down, approve all transactions." The team says this was a business decision to prioritize availability. How do you challenge this?

### Key Points (self-grade checklist)
- [ ] This fallback has catastrophic risk: during a fraud service outage, ALL fraudulent transactions are automatically approved
- [ ] The "availability" gained is an open door for attackers — a deliberate fraud service DDoS enables unlimited fraud
- [ ] The fallback has never been tested under real fraud-service-outage conditions — the business may not understand the exposure
- [ ] Better alternatives: queue transactions for later validation, approve only low-risk/low-value transactions, rate-limit approvals during fallback
- [ ] Present the risk quantitatively: "If the fraud service is down for 10 minutes and attack traffic hits, exposure is $X million"

### Red Flags
- Accepting "approve all" as a reasonable availability trade-off without quantifying the fraud exposure
- Not recognizing that this creates a perverse incentive for attackers (DDoS the fraud service to enable fraud)

### Reference Answer
This fallback creates a perverse incentive: an attacker can DDoS the fraud service specifically to make the system approve all transactions — it's essentially a designed-in bypass. I'd challenge with quantified risk: "During a 10-minute fraud service outage with attack traffic, our exposure is potentially $X million in fraudulent charges." Better alternatives that preserve availability without open-door fraud: (1) Queue-and-hold: accept the transaction but delay settlement pending fraud review when the service recovers (within SLA). (2) Tiered approval: during fallback, automatically approve transactions under $50 (low risk) but hold transactions over $50 for review. (3) Cached model: run a simplified fraud model locally (rules-based, last-updated weights) as the "fallback" — less accurate but not zero protection. (4) Rate limit: during fallback, limit approval volume to baseline (anything above normal volume is likely attack traffic). None of these are perfect, but all are better than "approve everything."

---

## Q9: You're designing a new service and want to follow the "no fallback" philosophy. How do you communicate this to stakeholders who expect "Plan B for everything," and what's your alternative strategy for resilience?

### Key Points (self-grade checklist)
- [ ] Reframe: "no fallback" doesn't mean "no resilience" — it means investing resilience budget into the primary path instead of building untested emergency code
- [ ] Strategy: redundancy (multi-AZ), circuit breakers (fail fast), graceful degradation (serve what you can), and fast recovery (auto-scaling, auto-healing)
- [ ] The alternative to Plan B is making Plan A so robust it rarely fails, and when it does, it fails clearly and recovers quickly
- [ ] Provide data: most fallback-caused outages happened because the fallback was the LEAST tested code that ran under the WORST conditions
- [ ] Offer compromise: if stakeholders insist on a fallback, it must be exercised in production continuously (not dormant)

### Red Flags
- Telling stakeholders "we just won't have a Plan B" without explaining the resilience strategy
- Not acknowledging that stakeholder concern is valid (they want confidence the system handles failures)

### Reference Answer
I'd frame it positively: "Instead of building a Plan B that we'll never test and that might cause an outage when it fires, we're investing that engineering effort into making Plan A bulletproof and failure-tolerant." Concrete strategy: (1) Redundancy: multi-AZ deployment, auto-scaling, health-check-based failover — the infrastructure handles node failures automatically. (2) Graceful degradation as a DESIGNED mode: if recommendations are unavailable, the UI renders without them (no backend fallback, just a simpler page). (3) Circuit breakers: detect failures fast and shed load rather than cascading. (4) Fast recovery: auto-healing, rolling restarts, and sub-minute incident detection. (5) Chaos engineering: regularly inject failures to validate that the primary path handles them. For stakeholders who insist on fallback: "We can build one, but the requirement is that it runs 10% of production traffic continuously. If it can't handle that, it won't handle an emergency." This usually clarifies whether they truly need it or just want psychological comfort.

---
