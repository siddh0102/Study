# Test — Architecture Characteristics ("-ilities")

> Source: *Fundamentals of Software Architecture*, Ch. 4-7
> Questions: 10 scenario-based

---

## Q1: A stakeholder says "The system needs to be fast." As an architect, why is this statement insufficient, and how do you turn it into something actionable?

### Key Points (self-grade checklist)
- [ ] "Fast" is not measurable — it fails the fitness function test
- [ ] Must define: which operation, under what load, measured how (p50? p95? p99?), and what threshold
- [ ] "Highest is not a strategy" — need concrete targets tied to business impact
- [ ] Example conversion: "checkout flow must respond in < 200ms at p95 under 10x normal traffic during Black Friday"
- [ ] Discuss how to discover the real target: competitor benchmarks, user tolerance research, business SLA requirements

### Red Flags
- Accepting "fast" as a valid requirement without pushing for specifics
- Defining performance without specifying the measurement conditions (load, percentile)
- Not connecting the performance target to business impact

### Reference Answer
"Fast" is aspirational, not architectural. I'd push back with: "Fast for whom, doing what, under what conditions?" Then define it concretely: "The checkout flow must complete in under 200ms at p95 under peak load (10x normal during promotional events)." This is now measurable, testable via fitness functions, and directly tied to a business outcome (cart abandonment rate). Without this specificity, we can't make structural decisions — the architecture for "200ms p95 under 10x load" is fundamentally different from "2s average under normal load."

---

## Q2: You're designing a new insurance claims processing system. The business hasn't mentioned any non-functional requirements. How do you identify the implicit architecture characteristics this system must have?

### Key Points (self-grade checklist)
- [ ] Use the three sources: domain concerns, explicit requirements, implicit/holistic industry context
- [ ] Insurance domain implies: auditability, compliance, recoverability, data integrity
- [ ] Claims processing implies: availability during business hours, performance for batch processing, security for PII
- [ ] Engage domain experts to surface implicit expectations ("we can't lose a claim," "auditors need full history")
- [ ] Apply the Top 7 rule: prioritize and force-rank rather than listing everything

### Red Flags
- Accepting "no non-functional requirements" at face value
- Not knowing industry-standard characteristics for financial/insurance systems
- Listing 15+ characteristics without prioritizing

### Reference Answer
"No non-functional requirements" means nobody wrote them down, not that they don't exist. For insurance claims: auditability is mandated by regulation, recoverability is critical because claims represent money, security is required for PII/PHI, and availability must be high during business hours. I'd surface these through: (1) domain expert interviews — "What happens if a claim is lost?" reveals recoverability needs; (2) regulatory review — what does the compliance team require?; (3) incident history — what has gone wrong before? Then I'd force-rank to a top 3 (likely auditability, recoverability, security) that drive structural decisions.

---

## Q3: Your team has identified 15 architecture characteristics they want to optimize for. A junior architect asks why you insist on cutting to 3 primary and 4 secondary. Explain the reasoning.

### Key Points (self-grade checklist)
- [ ] Characteristics inherently conflict (performance vs. security, availability vs. cost, configurability vs. simplicity)
- [ ] Optimizing for all simultaneously results in optimizing for none — analysis paralysis
- [ ] Top 3 gives clear decision criteria: when options conflict, the one serving your top 3 wins
- [ ] The "top 7" is the maximum you can meaningfully reason about; beyond that, dilution occurs
- [ ] Force-ranking reveals what you're willing to sacrifice — the cuts are as important as the picks

### Red Flags
- Not being able to articulate why characteristics conflict
- Suggesting you can have "all of them" if you're clever enough
- Not explaining how the ranking is used as a decision-making tool

### Reference Answer
Architecture characteristics fight each other — high security adds latency (hurting performance), high availability requires redundancy (increasing cost), high configurability adds complexity (reducing simplicity). If you optimize for 15 things simultaneously, every decision becomes a debate with no clear winner. By picking 3 primary drivers, you get unambiguous decision criteria: when two options conflict, the one that better serves your top 3 wins. The remaining 4 in your top 7 are "accommodate where possible." Everything else is explicitly deprioritized. The power is in what you cut — it tells you what pain you're willing to accept.

---

## Q4: A system has 99.99% availability as a requirement. The business stakeholder says "everything must be this available." You suspect this is over-specified. How do you challenge it productively?

### Key Points (self-grade checklist)
- [ ] 99.99% = 52 minutes of downtime per year — extremely expensive to achieve (requires redundancy, multi-region, etc.)
- [ ] Ask: "What's the business cost per minute of downtime for each component?" — likely varies dramatically
- [ ] Reference the architecture quantum concept: different parts can have different characteristics
- [ ] Propose tiered availability: checkout at 99.99%, admin reports at 99.5%
- [ ] Quantify the cost difference between 99.9% and 99.99% to make the trade-off visible

### Red Flags
- Accepting the requirement without questioning whether every component needs it equally
- Not knowing the cost implications of different availability tiers (9s of availability)
- Challenging the requirement without proposing an alternative approach

### Reference Answer
I'd ask: "If the admin reporting dashboard is down for an hour on Sunday morning, does the business lose revenue?" Almost certainly not. But checkout being down for a minute during peak costs real money. This is where the architecture quantum concept is powerful — each independently deployable unit can have its own availability target. I'd propose: checkout flow at 99.99% (4 nines — expensive but justified by revenue impact), core policy management at 99.9%, and internal reporting at 99.5%. Then I'd show the cost difference: 99.99% might require multi-region active-active deployment, while 99.5% can run on a single instance with a standby. The conversation shifts from "is it available enough?" to "is the investment proportional to the business value?"

---

## Q5: You need to implement a fitness function for "deployability." What would you measure, and how would you implement it as an automated check?

### Key Points (self-grade checklist)
- [ ] Define deployability concretely: lead time from commit to production, deployment frequency, rollback rate, deployment duration
- [ ] Implement as CI/CD pipeline metrics: track deploy duration, measure time from merge to production
- [ ] Set thresholds as fitness functions: "deployment must complete in < 15 minutes" fails the build if exceeded
- [ ] Include rollback rate: "< 1% of deployments require rollback within 1 hour"
- [ ] Distinguish atomic (single-metric) vs. holistic (composite) fitness functions

### Red Flags
- Defining deployability vaguely without concrete metrics
- Not understanding how a fitness function differs from a regular test
- Suggesting manual checks rather than automated, continuous verification

### Reference Answer
Deployability fitness functions would include: (1) Atomic: deployment duration must be < 15 minutes — measured by timing the CI/CD pipeline and failing if exceeded. (2) Atomic: zero-downtime deployment verification — an integration test that confirms the service remains responsive during deploy. (3) Holistic: rollback rate < 1% over rolling 30-day window — tracked via deployment metadata, alerting when approaching threshold. (4) Lead time from commit to production < 4 hours — measured via git commit timestamp vs. production deploy timestamp. Each runs automatically: the first two in CI, the latter two as scheduled checks against deployment metrics. The key is that they run continuously, not just during audits.

---

## Q6: A monolithic insurance application handles both real-time policy quotes (needs low latency) and batch regulatory reporting (needs high throughput). The team says "we can't have both." What architectural concept explains their dilemma, and what's the solution?

### Key Points (self-grade checklist)
- [ ] This is the architecture quantum problem: a monolith forces all components to share the same characteristics
- [ ] Performance (low latency) and throughput (batch processing) are different and can conflict in resource allocation
- [ ] Solution: separate into different quanta — each with its own characteristics
- [ ] The monolith is one quantum; splitting into at least two services (quotes + reporting) gives each its own profile
- [ ] This is a primary justification for distributed architecture — not "microservices for the sake of it" but "different characteristics demand different quanta"

### Red Flags
- Not connecting this to the architecture quantum concept
- Suggesting you can tune a single monolith to serve both needs equally
- Proposing microservices without articulating the specific characteristic conflict driving the split

### Reference Answer
The team is experiencing the monolith's fundamental constraint: it's a single architecture quantum, so every characteristic applies uniformly. Low-latency quoting and high-throughput batch reporting have conflicting resource needs — the quote engine wants fast response times and small payloads, while reporting wants to process millions of records and maximize throughput. The solution is splitting into separate quanta: a Quote service optimized for p99 < 100ms (lightweight, auto-scaling, cached), and a Reporting service optimized for throughput (batch-processing, large memory, runs during off-hours). Each gets its own scaling profile, hardware allocation, and SLA. This is the legitimate case for service decomposition — not organizational convenience, but genuinely conflicting characteristics.

---

## Q7: Your team is building a system where security and usability are both "top priority." A designer proposes single-click purchasing; the security team demands multi-factor authentication for every transaction. How do you resolve this as an architect?

### Key Points (self-grade checklist)
- [ ] Recognize that security and usability inherently conflict — optimizing one degrades the other
- [ ] This is why force-ranking matters: you can't maximize both simultaneously
- [ ] Look for architectural patterns that mitigate the conflict: risk-based authentication (MFA only for high-value transactions)
- [ ] Quantify the trade-off: what's the cost of fraud vs. the cost of cart abandonment from friction?
- [ ] The architect's role is making the trade-off visible and helping stakeholders make an informed decision

### Red Flags
- Claiming you can fully satisfy both without trade-off
- Siding with one team without analyzing the business impact of both positions
- Not proposing creative architectural solutions that partially satisfy both

### Reference Answer
This is a classic characteristic conflict — security and usability are inherently in tension. My role is to make the trade-off visible and propose architectural patterns that mitigate it. I'd propose risk-based authentication: low-value purchases get single-click (optimizing usability), high-value purchases trigger MFA (optimizing security). The threshold is a business decision based on fraud cost vs. abandonment cost. Architecturally, this means a risk-scoring component that evaluates each transaction and dynamically selects the auth flow. Neither team gets everything they want, but both get what matters most: security where the risk is high, usability where the friction costs revenue.

---

## Q8: How would you explain the difference between an "architecture characteristic" and a "feature" to a product manager who keeps saying "availability isn't a feature — our users don't ask for it"?

### Key Points (self-grade checklist)
- [ ] Features describe what the system does for users; characteristics describe how well it does it under various conditions
- [ ] Users don't ask for availability — they assume it. They notice its absence (as outage complaints)
- [ ] Characteristics influence structural decisions (redundancy, failover) that features don't
- [ ] The three criteria: non-domain, influences structure, critical to success
- [ ] Use an analogy: features are the rooms in a house; characteristics are the foundation, plumbing, and electrical

### Red Flags
- Being unable to clearly distinguish features from characteristics in business terms
- Using only technical jargon to explain
- Agreeing with the PM that characteristics don't need architectural attention

### Reference Answer
I'd say: "Your users don't request availability — they demand it by their behavior. The moment the system is down, they leave and don't come back. Availability isn't a feature you ship; it's a property your architecture must guarantee." Features describe what the system does (process claims, send quotes). Characteristics describe the conditions under which it does them reliably (available 99.9% of the time, responds in < 200ms, survives a server failure). Characteristics require structural investment (redundancy, failover, caching) that features don't automatically provide. Ignoring them means building features on sand — they work in demos but fail in production.

---

## Q9: You're reviewing an architecture proposal that claims to achieve high performance, high security, high availability, high configurability, and high simplicity simultaneously. What's your reaction?

### Key Points (self-grade checklist)
- [ ] Immediate skepticism: these characteristics conflict (performance vs. security, configurability vs. simplicity, availability vs. cost)
- [ ] The proposal likely hasn't confronted real trade-offs — it's aspirational, not architectural
- [ ] Ask: "Where are the cuts? What are you willing to sacrifice?"
- [ ] A credible architecture proposal acknowledges its weaknesses as explicitly as its strengths
- [ ] Reference the conflict table: performance vs. security, availability vs. cost, configurability vs. simplicity

### Red Flags
- Accepting the proposal without questioning the feasibility of maximizing conflicting characteristics
- Not being able to articulate specific conflicts between the listed characteristics
- Treating the proposal as credible because it sounds impressive

### Reference Answer
I'd be immediately skeptical. Performance and security conflict (encryption adds latency). Configurability and simplicity conflict (abstraction layers add complexity). High availability and everything else conflicts (redundancy adds cost and operational complexity). A proposal that claims all five without acknowledging trade-offs hasn't done real architecture — it's written a wish list. I'd ask: "Show me where you've made hard choices. What's your priority order? What degrades gracefully when you can't have all five?" A credible proposal says "we prioritize availability and security, accepting that configurability will be limited and simplicity will suffer in the security layer."

---

## Q10: You're migrating a monolith to services. The monolith needs 99.99% availability because the payment processing module demands it. But the user profile module only needs 99.5%. How does the concept of architecture quantum inform your decomposition strategy?

### Key Points (self-grade checklist)
- [ ] The monolith is one quantum — the strictest characteristic (99.99%) applies to everything
- [ ] This means you're paying for 99.99% on user profiles that only need 99.5% — waste of money and complexity
- [ ] Decomposition into separate quanta (Payment service, Profile service) lets each have independent characteristics
- [ ] Each quantum must be independently deployable, scalable, and fail-able — verify this with the litmus test
- [ ] Ensure the separation is real: if they share a synchronous database, they're still one quantum regardless of the diagram

### Red Flags
- Not connecting availability requirements to decomposition decisions
- Proposing to split without verifying true independence (shared DB = same quantum)
- Not quantifying the cost benefit of differentiated availability tiers

### Reference Answer
The monolith forces the most demanding characteristic onto everything — you're buying 99.99% availability for user profiles that would be fine at 99.5%. The architecture quantum concept says: split them into separate quanta so each gets its own availability target, scaling profile, and cost allocation. The Payment quantum gets multi-region active-active, automated failover, the expensive infrastructure. The Profile quantum gets simpler, cheaper hosting. But critically: verify they're truly separate quanta. If the Payment service synchronously queries the Profile database, Profile's downtime kills Payment — making them one quantum in practice. The split must include data independence.

---
