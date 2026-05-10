# Test — Analyzing Architecture Risk

> Source: *Fundamentals of Software Architecture*, Ch. 20 — "Analyzing Architecture Risk"
> Questions: 9 scenario-based

---

## Q1: You're three months into a modernization program. One of your senior engineers (the only person who deeply understands the legacy payment integration) just announced they're leaving in 4 weeks. Nobody has flagged this as a risk. How do you assess and communicate this to leadership?

### Key Points (self-grade checklist)
- [ ] Identifies this as a "key-person dependency" risk in the operational category
- [ ] Scores it: high likelihood (person IS leaving — certainty), high impact (deep legacy knowledge, no redundancy) — risk score near maximum
- [ ] Proposes immediate mitigation: knowledge transfer sessions, documentation sprints, pair programming on the integration
- [ ] Communicates to leadership in business terms: "Payment integration is at risk of becoming unmaintainable, which could delay Phase 2 by N weeks"
- [ ] Connects to the broader principle: key-person dependency should have been identified during initial risk assessment

### Red Flags
- Treating this as a "people problem" rather than an architecture/program risk
- Not quantifying the impact in terms leadership cares about (timeline, cost, business continuity)
- Waiting until the person leaves to address the gap

### Reference Answer
This is a critical, time-bounded risk. Scoring: likelihood = 5 (the departure is certain), impact = 4-5 (sole knowledge holder for a critical integration in an active migration). Risk score: 20-25. This is a "stop what you are doing" situation. Immediate actions: (1) Within this week: schedule daily knowledge transfer sessions — the engineer documents every decision, workaround, and quirk of the payment integration. (2) Assign a "shadow" engineer who pairs on every payment task for the remaining 4 weeks. (3) Record video walkthroughs of the system. Communication to leadership: "Our payment integration has a single-person dependency departing in 4 weeks. Without mitigation, Phase 2 timeline is at risk by 4-6 weeks and our ability to respond to payment production issues drops significantly. Here is our mitigation plan and its cost (engineer's time reallocated from feature work)." The systemic lesson: key-person dependencies should be on every quarterly risk review.

---

## Q2: You're running a risk storming session with 6 architects. During Phase 2 (convergence), one person has marked a component as red (high risk) while everyone else marked it green (low risk). How do you handle this disagreement?

### Key Points (self-grade checklist)
- [ ] Does NOT dismiss the outlier — disagreements are the most valuable output of risk storming
- [ ] Explores the disagreement: the outlier likely has context others lack, or is making different assumptions
- [ ] Asks the outlier to explain their reasoning: what failure scenario do they see that others don't?
- [ ] Uses the discussion to surface hidden assumptions about availability, load, or dependencies
- [ ] Records the disagreement and resolution in the risk register — even if resolved, it documents a blind spot

### Red Flags
- Majority-rules approach (dismissing the red because 5 people said green)
- Not exploring why the disagreement exists
- Moving on without resolution ("let's agree to disagree")

### Reference Answer
This disagreement is the most valuable outcome of the session — it means either the outlier has information others lack, or the group has a blind spot. I would NOT vote or majority-rule this. Instead: "Help us understand — what failure scenario are you seeing that we're not?" Often the answer is context-specific: "I was on-call last month when this component had a 3-hour outage because of X" or "This component has no circuit breaker and directly depends on an unreliable external API." If the concern is validated by evidence, the group updates their assessment. If it is based on an assumption that others can disprove ("actually, we added redundancy last quarter"), the outlier updates. Either way, the discussion surfaces information that was previously trapped in one person's head. Document the disagreement and its resolution — it becomes institutional knowledge.

---

## Q3: You need to present the risk profile of your platform to the CTO. Your team has identified 23 risks across 8 categories. The CTO has a 15-minute slot. How do you structure the communication?

### Key Points (self-grade checklist)
- [ ] Does NOT present all 23 risks — leadership needs a curated, prioritized view
- [ ] Uses the traffic light format: top 5-7 risks organized by Red/Yellow/Green with one-line descriptions
- [ ] Leads with business impact, not technical jargon ("payment failures during peak" not "missing circuit breaker")
- [ ] Shows trend: are risks being reduced over time? Are new ones emerging?
- [ ] Is explicit about what is NOT mitigated and why (resource constraints) — invites leadership to help

### Red Flags
- Presenting all 23 risks in equal detail (information overload in 15 minutes)
- Using technical jargon without translating to business impact
- Hiding red items to avoid difficult conversations

### Reference Answer
Structure for 15 minutes: (1) One-slide traffic light summary — the top 7 risks scored by likelihood x impact. Two reds, three yellows, two greens. (2) For each red: one sentence of business impact + one sentence of mitigation status. Example: "Payment processing (RED): Single point of failure could cause 100% payment outage during peak hours. Mitigation in progress — circuit breaker implementation targeted for Sprint 14." (3) Trend line: "We had 4 reds last quarter, now 2 — here's what improved and why." (4) Ask: "The remaining reds need engineering investment that competes with feature work. My recommendation is to prioritize payment reliability over Feature X this quarter." Never hide reds. Never present without an action recommendation. The CTO's time is for decisions — give them the information needed to decide, not a data dump they have to interpret.

---

## Q4: Your team is planning a big-bang database cutover from Oracle to PostgreSQL for a core service. The cutover requires 4 hours of downtime on a Saturday. You're asked to do a risk assessment. Walk through the risks and your mitigation recommendations.

### Key Points (self-grade checklist)
- [ ] Identifies multiple risk categories: data integrity (migration correctness), business continuity (4-hour downtime), rollback feasibility (what if it fails?), and technical (performance unknowns)
- [ ] Scores each risk on likelihood x impact and prioritizes
- [ ] Proposes specific mitigations: dry-run migrations, rollback plan with maximum decision time, parallel validation period
- [ ] Challenges the "big-bang" approach itself — is there a lower-risk incremental alternative?
- [ ] Addresses the "what if it takes longer than 4 hours" scenario (this is the most likely failure mode)

### Red Flags
- Accepting the 4-hour window without questioning whether it is sufficient (based on what evidence?)
- Not having a rollback plan with clear decision criteria ("if X by hour 2, we roll back")
- Only assessing technical risks without considering business continuity and organizational risks

### Reference Answer
Risk assessment for the cutover, prioritized by score:

(1) **Migration takes longer than 4 hours** — Likelihood: 3 (if untested), Impact: 5 (extended unplanned outage). Mitigation: run the full migration against production-volume data in staging at least 3 times; measure actual duration; add 50% buffer to the estimate.

(2) **Data inconsistency post-migration** — Likelihood: 3, Impact: 5 (corrupted financial data). Mitigation: automated validation scripts comparing row counts, checksums, and sample data between Oracle and PostgreSQL before declaring success.

(3) **Rollback needed but takes too long** — Likelihood: 2, Impact: 5. Mitigation: keep Oracle running (read-only) during the window; define a "point of no return" (e.g., hour 2) — if not validated by then, roll back immediately while Oracle data is still intact.

(4) **Performance regression on PostgreSQL** — Likelihood: 3, Impact: 3. Mitigation: load test PostgreSQL with production-representative queries; have query optimization plan ready.

I would also challenge the big-bang approach: can we use a dual-write or CDC-based migration that allows incremental cutover with zero downtime? The risk reduction of incremental migration often justifies its higher complexity.

---

## Q5: Six months ago, your risk assessment classified "event broker failure" as low likelihood / high impact (score: 10). Since then, the broker has had two partial outages. The risk profile has clearly changed but the risk register has not been updated. What does this tell you about your risk process?

### Key Points (self-grade checklist)
- [ ] Identifies the failure: risk analysis was treated as a one-time ceremony rather than a continuous activity
- [ ] Points out that the two outages are evidence that likelihood should be re-scored upward (low → medium/high)
- [ ] Proposes a recurring risk review cadence (quarterly minimum) to catch exactly this kind of drift
- [ ] Discusses the broader principle: risk profiles change even when code does not (environment, traffic, dependencies shift)
- [ ] Recommends that production incidents should automatically trigger risk register updates for affected components

### Red Flags
- Blaming the original assessors for "getting it wrong" (the assessment was correct at the time — the failure is in not re-evaluating)
- Not proposing a process fix (just updating the score without addressing the cadence problem)
- Treating risk assessment as static documentation rather than a living process

### Reference Answer
This is a process failure, not an assessment failure. The original score was reasonable at the time — with no history of outages, low likelihood was defensible. The failure is that the risk register was never revisited after the first outage. Two outages in six months means likelihood should be re-scored from 2 to 4 (risk score jumps from 10 to 20 — suddenly high priority). Process fixes: (1) Implement quarterly risk reviews — even when "nothing changed" — because the environment always changes. (2) Create an automatic trigger: every P1/P2 production incident should prompt a risk register update for the affected component. (3) Connect your incident retrospective process to the risk register — every retro asks "does this incident change any risk scores?" The principle: risk is not static. A component that was low-risk six months ago becomes high-risk when evidence accumulates. Without recurring review, your risk picture is always stale.

---

## Q6: You're leading a modernization program and need to present a risk assessment to the steering committee. They want to know: "What is the probability this program delivers Phase 1 on time without customer-visible incidents?" How do you answer this quantitatively?

### Key Points (self-grade checklist)
- [ ] Identifies the top 10 risks across technical, organizational, data, and business continuity categories
- [ ] Scores each and identifies residual risk after planned mitigations
- [ ] Translates into a confidence percentage: "80% confidence of on-time delivery given current mitigations"
- [ ] Explains what would change the confidence (upside: additional mitigations; downside: resource constraints)
- [ ] Frames the remaining 20% risk: "These are the scenarios that could cause delay — here's our contingency for each"

### Red Flags
- Saying "100% confidence" (unrealistic and signals lack of risk awareness)
- Being unable to quantify confidence in any meaningful way
- Presenting risk without connecting to the specific delivery question asked

### Reference Answer
I would construct the answer bottom-up from specific risks. "We identified 12 risks for Phase 1. After planned mitigations, 3 have residual risk above our threshold: (1) Legacy integration complexity — mitigated by early proof-of-concept, residual: may take 2 extra sprints. (2) Key-person dependency on payment system — mitigated by knowledge transfer, residual: if engineer leaves before transfer completes. (3) Data migration validation — mitigated by automated testing, residual: edge cases discovered late." Based on mitigations in place and confidence in their effectiveness: "80% confidence of Phase 1 on schedule with no customer-visible incidents. The 20% residual risk is primarily concentrated in the data migration — if we discover integrity issues during cutover, we have a rollback plan that adds 2 weeks." I would also state: "Confidence rises to 90% if we get one additional sprint buffer in the timeline" — this gives leadership an actionable lever.

---

## Q7: A junior architect asks: "Why do we spend time on risk analysis when we could be building? Risk analysis feels like it slows us down." How do you explain the value?

### Key Points (self-grade checklist)
- [ ] Reframes risk analysis as a time-saver, not a time-waster: finding risks early is cheaper than fixing incidents later
- [ ] Gives a concrete example: identifying a missing circuit breaker in a risk session costs 30 minutes of discussion vs. a 3-hour production outage that costs engineering time + customer trust
- [ ] Connects to the concept of "shifting left" — find problems early when they're cheap to fix
- [ ] Acknowledges that risk analysis can be overdone (ceremony for ceremony's sake) and advocates for right-sizing
- [ ] Mentions that leadership uses risk assessments to prioritize investment — without them, technical concerns compete poorly against features

### Red Flags
- Dismissing the question ("just trust the process")
- Not acknowledging that excessive ceremony IS a valid concern
- Being unable to give a concrete example of risk analysis preventing a costly problem

### Reference Answer
Risk analysis is like pre-flight checks — it feels slow until you realize the alternative is discovering problems at 30,000 feet. Concrete example: last quarter's risk storming identified that our payment service had no fallback path if the third-party gateway was down. Fixing it took 3 days of engineering. Without the risk session, we would have discovered it during Black Friday when the gateway had its annual outage — which would have meant hours of lost revenue plus an emergency patch under pressure. The ROI: 30 minutes of risk discussion + 3 days of planned work prevented an unplanned multi-day incident. That said, right-size the investment: a 30-minute risk review per quarter is not "slowing down." A 2-day risk ceremony with 40-page reports IS overhead. The key is proportionality: spend time on risk analysis proportional to the cost of getting it wrong. For a throwaway prototype, skip it. For a payment system, it is essential.

---

## Q8: Your risk storming session identifies that 4 out of your 12 microservices have no health checks, no circuit breakers, and no fallback behavior. These have been classified as "partially mitigated" because they have basic retry logic. A team lead argues this is sufficient. How do you challenge this classification?

### Key Points (self-grade checklist)
- [ ] Distinguishes between "retry" and "resilience" — retries alone do not prevent cascading failures
- [ ] Explains what "partially mitigated" should mean: some safeguard exists but known gaps remain — which is correct here, but the gaps are severe
- [ ] Challenges by describing the failure scenario: without circuit breakers, retries during an outage amplify load on the failing service (thundering herd)
- [ ] Proposes reclassification: these should be "unmitigated" for the cascading failure risk, even if "partially mitigated" for transient single-request failures
- [ ] Recommends specific actions: health checks (for orchestrator/load balancer), circuit breakers (for cascade prevention), fallbacks (for graceful degradation)

### Red Flags
- Accepting "retries = resilience" (retries without backoff and circuit breakers make outages worse)
- Not describing the specific failure mode that retries alone do not address
- Agreeing with "partially mitigated" without examining what risk remains unaddressed

### Reference Answer
Retry logic addresses transient single-request failures, but does NOT address cascading failures — which is the high-impact risk for services without circuit breakers. Scenario: Service A depends on Service B. Service B becomes slow (not down, just slow). Without a circuit breaker, Service A retries repeatedly, consuming its own thread pool and connection pool while hammering Service B with additional load. Service A becomes slow, and its upstream callers experience the same cascade. Retries actually WORSEN this scenario by amplifying load. I would reclassify: for the specific risk of "cascading failure during downstream degradation," these 4 services are UNMITIGATED (retries make it worse, not better). For "single transient request failure," they are partially mitigated. The risk register should distinguish these scenarios. Action items: circuit breakers (prevent cascade), health checks (enable automated restart), and fallback paths (graceful degradation when dependencies are down). Classify as "mitigated" only when all three are in place.

---

## Q9: You're 6 months into a migration from a mainframe to cloud microservices. The program has been tracking technical risks well, but a new VP arrives and demands a "feature freeze" on the mainframe during migration — no new business features until the migration is complete (estimated 18 months from now). What organizational and business risks does this create, and how would you advise?

### Key Points (self-grade checklist)
- [ ] Identifies multiple organizational/business risks: competitive disadvantage (no new features for 18 months), stakeholder fatigue, developer morale, business opportunity cost
- [ ] Scores these as high-likelihood, high-impact: 18 months without features in a competitive market is almost certain to cause business damage
- [ ] Proposes the alternative: strangler fig pattern with parallel feature delivery — migrate incrementally while continuing to deliver features on whichever platform is appropriate
- [ ] Frames in business terms: "18 months without new features means $X in lost competitive positioning and Y customer churn"
- [ ] Acknowledges the VP's valid concern (dual-platform complexity) but shows the cure is worse than the disease

### Red Flags
- Accepting the feature freeze without questioning the business impact
- Only presenting technical arguments against the freeze
- Not proposing a concrete alternative that addresses the VP's underlying concern (migration speed)

### Reference Answer
An 18-month feature freeze creates existential business risk. Scoring: Competitive disadvantage — likelihood: 5 (competitors will ship features), impact: 5 (customer churn, lost market share). Score: 25 — maximum priority. Additional risks: developer morale (top engineers leave during freeze), stakeholder confidence erosion (leadership loses patience with migration), and sunk-cost pressure (if migration hits problems at month 12, the business has sacrificed 12 months of features with no fallback). My advice: this approach trades a manageable technical risk (dual-platform complexity) for a catastrophic business risk (18 months without competitive features). The alternative: strangler fig with continuous delivery. Migrate one capability at a time. New features for already-migrated domains go on the new platform. Remaining features continue on the mainframe until their domain migrates. Yes, this is operationally complex — but operational complexity is a solvable engineering problem. Losing 18 months of competitive positioning is not recoverable. Frame this for the VP: "Which risk do you prefer to manage — dual-platform engineering complexity, or 18 months without customer-facing improvements?"

---
