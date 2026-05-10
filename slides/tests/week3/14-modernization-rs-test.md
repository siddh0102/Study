# Test — The Modernization Rs (7Rs of Migration)

> Sources: AWS Migration & Modernization Blog; Gartner, *5 Rs of Rationalization*
> Questions: 10 scenario-based

---

## Q1: You are leading a portfolio assessment for a company with 300 applications. An eager architect proposes refactoring ALL applications to cloud-native microservices. How do you push back, and what portfolio distribution do you expect?

### Key Points (self-grade checklist)
- [ ] Only 10-15% of applications (core domain) justify the cost and risk of refactoring
- [ ] Typical distribution: ~30% rehost, ~15% retire, ~15% repurchase, ~15% replatform, ~10% refactor, ~10% retain, ~5% relocate
- [ ] Refactoring everything is the most expensive path with diminishing returns for non-core applications
- [ ] Each application gets its own R based on business value, technical debt, and strategic importance
- [ ] Uses subdomain classification: Core → refactor, Generic → repurchase, Supporting → rehost/replatform

### Red Flags
- Agreeing to refactor everything
- Not connecting Rs to subdomain classification
- Not knowing that most applications get rehosted or retired

### Reference Answer
Refactoring 300 applications is economically irrational and would take a decade. The reality: most applications are NOT competitive differentiators — they do not justify deep architectural investment. Typical portfolio distribution: ~15% retire (no users, redundant), ~30% rehost (quick cloud entry, optimize later), ~15% repurchase (replace with SaaS), ~15% replatform (minor optimizations like managed DB), and only ~10% refactor (core domain where cloud-native patterns deliver real competitive advantage). I would classify each application by subdomain type: Generic subdomains get repurchased (Salesforce, Okta), Supporting gets rehosted or replatformed (adequate is fine), and only Core domain applications justify the cost and risk of refactoring. The portfolio strategy is a mix driven by business value, not a single R applied uniformly.

---

## Q2: Your company has a data center lease expiring in 14 months. The CFO demands all applications be migrated to cloud before the lease ends. You have 200 applications. What is your migration strategy and wave plan?

### Key Points (self-grade checklist)
- [ ] The deadline forces speed — rehost is the primary strategy for the majority (fastest path)
- [ ] Wave 1 (months 1-3): Retire the 10-20% that have no users (immediate footprint reduction)
- [ ] Wave 2 (months 2-8): Mass rehost using automation tools (AWS MGN, Azure Migrate) — 60-70% of apps
- [ ] Wave 3 (months 4-12): Repurchase generic capabilities with SaaS
- [ ] Wave 4 (ongoing after move): Replatform and refactor once safely off premises

### Red Flags
- Proposing a refactoring program within a 14-month hard deadline
- Not starting with retire (the quickest footprint reduction)
- Not using automation tools for mass rehosting

### Reference Answer
With a 14-month deadline, speed takes priority over optimization. Strategy: get everything OFF premises first, then optimize in-cloud. Wave 1 (months 1-3): Discovery + immediate retirements. Identify the 10-20% of applications with no users or that are redundant — decommission immediately. This reduces the migration scope by 30-40 applications. Wave 2 (months 2-8): Mass rehost using automation (AWS MGN replicates running VMs to EC2 with minimal downtime). Target 60% of applications. No code changes — lift-and-shift to cloud VMs. Wave 3 (months 4-12): Repurchase where obvious (custom CRM → Salesforce, custom email → M365). Wave 4 (months 12-14): Remaining stragglers — rehost any remaining. Post-move: now safely in cloud, begin replatforming (managed DB, auto-scaling) and refactoring (core domain services) at your own pace.

---

## Q3: An application owner says their custom-built HR system should be "retained" because "it works fine and we just upgraded it last year." Six months later, it is the only thing keeping the data center lease alive (preventing full exit). How should you have handled this during assessment?

### Key Points (self-grade checklist)
- [ ] "Retain" is a "not yet" decision, not a "never" decision — it should have a revisit date
- [ ] During assessment: identify applications that would block full data center exit and flag them
- [ ] This HR system is likely a Generic subdomain — should it be Repurchased (Workday, BambooHR)?
- [ ] The recent upgrade makes immediate migration painful, but "works fine" is not a reason to retain if it blocks strategic outcomes
- [ ] Assessment should account for downstream impact: retaining one app means retaining infrastructure for all

### Red Flags
- Accepting "retain" without considering data center exit implications
- Not having a timeline attached to retain decisions
- Not evaluating whether "repurchase" is the better long-term play

### Reference Answer
This is a planning failure — "retain" should never be an unconditional decision. During assessment, every "retain" classification should include: (1) Why retain? (recent upgrade, regulatory constraint, end-of-life planned). (2) What is the data center impact? If this is the last application keeping the lease alive, that cost must be factored in. (3) What is the revisit timeline? 6-12 months maximum. For this HR system: it is almost certainly a Generic subdomain (HR is not their competitive advantage). The correct conversation during assessment: "Retaining this application means paying $X/month for data center infrastructure just for one system. Would Workday at $Y/month replace it AND eliminate the lease?" The recent upgrade is a sunk cost — it does not change the forward-looking economics.

---

## Q4: A product team argues their application should be "replatformed" (move to managed database, add auto-scaling) rather than "refactored." You believe it is a Core domain application that would benefit from event-driven architecture and microservices. How do you make the case for refactoring?

### Key Points (self-grade checklist)
- [ ] Connects to subdomain classification: if Core domain, it deserves deeper investment (refactor)
- [ ] Replatform gives operational improvement but not architectural flexibility for competitive advantage
- [ ] Refactoring enables: independent team velocity, event-driven responsiveness, feature experimentation at service level
- [ ] Acknowledges refactoring is higher effort/risk — justifies it with competitive advantage argument
- [ ] Proposes: replatform as a stepping stone NOW (quick win), refactor progressively using strangler fig AFTER

### Red Flags
- Not justifying why this specific application is Core (competitive differentiator)
- Forcing refactoring without acknowledging the higher cost and risk
- Not considering a phased approach (replatform now, refactor later)

### Reference Answer
The question is: does this application contain competitive advantage that architectural flexibility would amplify? If it is Core domain — say, the pricing engine that differentiates you from competitors — then replatforming gives you operational hygiene (managed DB, auto-scaling) but does NOT give you the ability to evolve features independently, experiment with pricing algorithms in isolation, or scale hot paths independently. Refactoring (microservices, event-driven) gives you that competitive agility. My proposal: replatform NOW (move to RDS, add auto-scaling — 4 weeks, low risk, immediate operational benefit). Then refactor progressively using strangler fig over 6-12 months to decompose into services that enable independent team velocity. The two Rs are not mutually exclusive — they are a sequence. Replatform is the stepping stone that de-risks the refactor.

---

## Q5: You are presenting the migration portfolio strategy to three audiences: the executive team, the architecture group, and the operations team. Each needs a different message. What do you tell each group?

### Key Points (self-grade checklist)
- [ ] Executives: business outcomes + timeline + cost savings ("70% of apps moved in 12 months, 40% infra cost reduction")
- [ ] Architecture: strategic design + patterns ("Core domain apps refactored over 18 months using strangler fig + ACL")
- [ ] Operations: tactical execution + tooling ("Wave 1 is 50 rehost apps with automation; your runbooks adapt incrementally")
- [ ] Each message is true but framed for what that audience cares about
- [ ] Prevents common failure: execs think you are refactoring everything (scary cost), or ops thinks you are just lifting (boring)

### Red Flags
- Giving the same message to all three audiences
- Using technical jargon with executives
- Not giving operations a clear, actionable scope for their planning

### Reference Answer
**Executives:** "We will move 70% of applications to cloud within 12 months through rehosting and retirements, achieving 40% infrastructure cost reduction. The remaining 30% migrates in year 2 with deeper modernization of our core competitive systems." They care about timeline, cost, and risk. **Architecture:** "Our 30 core domain applications get refactored over 18 months using strangler fig and ACL patterns, enabling independent team deployment. Generic capabilities (auth, email, CRM) are replaced with SaaS." They care about strategic soundness. **Operations:** "Wave 1 is 50 applications, rehosted using automation tooling — here is the schedule. Your existing runbooks adapt incrementally; we are adding auto-scaling, not changing application architecture." They care about what lands on their plate and when.

---

## Q6: During portfolio inventory, you discover 45 applications that nobody uses — but they are still running, licensed, and monitored. A VP says: "Can't we just turn them off?" What is your process for safe retirement?

### Key Points (self-grade checklist)
- [ ] Retirement is often 10-20% of a portfolio — significant immediate savings
- [ ] Cannot just "turn off" without verification: check monitoring for inbound traffic, network connections, downstream dependencies
- [ ] Confirm with business stakeholders that the application is truly unused
- [ ] Graceful retirement: stop routing traffic, monitor for failures in other systems for 2-4 weeks, then decommission
- [ ] Reduce attack surface, licensing costs, and operational burden simultaneously

### Red Flags
- Turning off applications without dependency verification
- Keeping unused applications running because "it is not hurting anything" (it costs money)
- Not involving business stakeholders in the decision

### Reference Answer
We cannot blindly kill them, but this is likely a 15% portfolio reduction and immediate cost savings. Process: (1) For each candidate, check monitoring: any inbound traffic in the last 90 days? Any network connections from other systems? Any batch jobs that reference it? (2) Confirm with business stakeholders: "Does anyone use the Order Status Dashboard v2?" Often the answer is "we did not know it was still running." (3) Soft decommission: stop the application but keep the infrastructure for 30 days. Monitor for any system that breaks or raises alerts because it cannot reach the retired app. (4) Hard decommission: remove infrastructure, cancel licenses, archive data per retention policy. The 45 unused applications likely cost $X/month in licensing, compute, monitoring, and patching effort. Retirement is the highest-ROI R — immediate savings with near-zero risk.

---

## Q7: A team rehosted their application (lift-and-shift to EC2) six months ago. It runs fine but costs 3x more than on-premises because it uses oversized instances 24/7. The CFO complains. What is the next step and which R applies?

### Key Points (self-grade checklist)
- [ ] This is the expected pattern: rehost first (fast), then optimize (the "Optimize" step in the assessment workflow)
- [ ] Immediate: right-size instances based on actual utilization metrics
- [ ] Next R to apply: Replatform — add auto-scaling, move to managed services (RDS instead of self-managed DB)
- [ ] Notes that rehost intentionally defers optimization for speed — the cost optimization comes after
- [ ] Cloud cost optimization typically yields 20-40% savings post-migration

### Red Flags
- Suggesting the rehost was a mistake
- Proposing to move it back on-premises
- Not knowing that post-migration optimization is a standard phase

### Reference Answer
This is exactly the expected lifecycle: rehost fast (get off premises), then optimize. Rehosting intentionally defers cost optimization for speed — it is the tradeoff of lift-and-shift. The next step is Replatform: right-size instances based on 6 months of utilization data (probably 40-60% oversized), add auto-scaling (scale down at night when nobody uses it), swap self-managed database for RDS (reduce DBA time). These changes take 2-4 weeks and typically cut cost by 40-60% without touching application code. This is NOT a failure of the rehost strategy — it is the planned second step. The 5-step workflow is: Inventory → Classify → Prioritize → Execute → **Optimize**. We are now in the Optimize phase.

---

## Q8: Your organization uses a custom-built CRM (15 years old, 200K lines of Java). Maintaining it consumes 4 full-time engineers. A vendor evaluation shows Salesforce covers 85% of requirements. Which R applies, and how do you handle the 15% gap?

### Key Points (self-grade checklist)
- [ ] Repurchase (Drop-and-Shop) — replace custom software with SaaS for a generic subdomain
- [ ] CRM is a Generic subdomain for most companies — it does not differentiate competitively
- [ ] The 15% gap: evaluate whether it is truly needed, can be configured in Salesforce, or can be built as a small custom extension
- [ ] ROI: 4 engineers freed to work on core domain vs. ongoing Salesforce license cost
- [ ] Requires data migration and user change management

### Red Flags
- Keeping the custom CRM because of the 15% gap without cost-benefit analysis
- Not recognizing CRM as Generic for most companies
- Ignoring the opportunity cost of 4 engineers not working on core domain

### Reference Answer
This is Repurchase — replacing custom software with a vendor product for a Generic subdomain. CRM is not a competitive differentiator (unless you ARE a CRM company). For the 15% gap: (1) Challenge whether the 15% is truly needed — often custom features were built for one stakeholder years ago and nobody uses them. (2) Can Salesforce configuration/customization (custom objects, flows) cover some of the gap? Usually 5-10% of the gap closes with configuration. (3) For genuinely unique needs: build a small custom extension that integrates with Salesforce via API rather than maintaining 200K lines of Java. The economics: 4 engineers * $150K/year = $600K spent on a Generic subdomain. Salesforce license + integration work likely costs less AND frees 4 engineers to work on the thing that actually makes money.

---

## Q9: A regulated financial services company has 20 applications that cannot be moved to cloud due to pending regulatory approval (expected in 18 months). These applications currently block full data center exit. Which R applies and what do you communicate to leadership?

### Key Points (self-grade checklist)
- [ ] Retain (Revisit) — not a permanent decision, explicit "not yet" with a revisit timeline
- [ ] Communicate clearly: these applications WILL move once regulatory approval is obtained
- [ ] Plan for the tail: on-premises infrastructure must remain for these 20 applications — budget accordingly
- [ ] Determine if a colocation arrangement (vs. full owned data center) reduces cost during the waiting period
- [ ] Set explicit triggers: "When regulatory approval is granted, immediately begin migration of these 20 applications"

### Red Flags
- Presenting "retain" as permanent without a timeline
- Not accounting for the infrastructure cost of keeping 20 applications on-premises
- Not planning the migration so it can begin immediately when approval arrives

### Reference Answer
These are Retain — with an explicit 18-month revisit date tied to regulatory approval. Communication to leadership: "20 applications remain on-premises due to regulatory constraints. This is not a permanent state — we have pre-classified them for migration (15 rehost, 3 replatform, 2 refactor) and will execute immediately upon regulatory approval. The data center does not go to zero until then — budget $X/month for reduced infrastructure." Tactical actions: negotiate a smaller data center footprint or colocation arrangement (cheaper than full facility). Pre-plan the migration: write the runbooks, test the automation, prepare the target architecture. When approval arrives, execute immediately rather than starting from scratch. Retain is a "not yet" decision with a trigger condition, not an indefinite deferral.

---

## Q10: You have completed the assessment and classified all 250 applications. Before starting execution, the CTO asks: "What is the relationship between the 7Rs and the strangler fig and ACL patterns we discussed earlier?" Explain how the Rs connect to the tactical migration patterns.

### Key Points (self-grade checklist)
- [ ] Strangler Fig is the execution pattern for Refactor/Re-architect (how you incrementally decompose)
- [ ] ACL enables coexistence between migrated (Refactored) and unmigrated (Retained/Rehosted) applications
- [ ] Event Storming feeds Refactor R (discovery phase — finding bounded contexts before decomposition)
- [ ] The 7Rs tell you WHAT to do with each application; the patterns tell you HOW to execute
- [ ] Rs are portfolio-level decisions; patterns are application-level execution tactics

### Red Flags
- Not connecting Rs to patterns
- Suggesting strangler fig applies to rehosted applications (it does not — those just move as-is)
- Not distinguishing between portfolio-level strategy (Rs) and execution-level tactics (patterns)

### Reference Answer
The 7Rs and tactical patterns operate at different levels but connect directly. The Rs are portfolio-level STRATEGY — what to do with each application. The patterns are application-level EXECUTION — how to do it. Specifically: **Refactor** uses Strangler Fig for incremental extraction, Event Storming for boundary discovery, and Bounded Context Canvas for planning. **Replatform + Refactor** both use ACL to enable coexistence during transition — new cloud-native services communicate with retained/rehosted applications through translation layers. **Repurchase** may use ACL to integrate the new SaaS with remaining legacy systems during transition. The Rs provide the "what and why" portfolio view; the patterns provide the "how" for each individual migration. Together they form a complete strategy: Rs decide the destination, patterns determine the journey.

---
