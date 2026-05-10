# Test — Planning a Migration

> Source: *Monolith to Microservices*, Sam Newman, Ch. 2
> Questions: 10 scenario-based

---

## Q1: A new CTO arrives and announces: "We are moving to microservices to modernize our platform." As the lead architect, you are asked to draft the migration plan. What is the first thing you do before any technical work?

### Key Points (self-grade checklist)
- [ ] Asks the three prerequisite questions: What are you hoping to achieve? Have you considered alternatives? How will you know it's working?
- [ ] Insists on articulating outcomes in business terms, not technology terms
- [ ] Points out that "modernize" is not a measurable goal — needs concrete metrics
- [ ] Mentions the risk of cargo-cult adoption without clear goals
- [ ] Suggests defining quantitative and qualitative success measures upfront

### Red Flags
- Jumping straight into domain modeling or technology selection
- Accepting "modernize" as a sufficient goal
- Not challenging whether microservices are the right solution

### Reference Answer
Before any technical work, I need to answer three questions with the CTO: What specific business outcome are we pursuing? (e.g., reduce time-to-market from 3 months to 2 weeks). Have we considered simpler alternatives (better CI/CD, modular monolith)? And how will we measure success? "Modernize" is not a goal — it is a vague aspiration. Without measurable outcomes, we cannot prioritize which parts to migrate, we cannot tell if the investment is paying off, and we risk cargo-cult adoption that adds complexity without delivering value.

---

## Q2: Your engineering VP says the goal is "improve developer velocity." Leadership wants to start with microservices. You suspect a modular monolith might solve the same problem. How do you frame this conversation without sounding obstructionist?

### Key Points (self-grade checklist)
- [ ] Acknowledges the valid goal (developer velocity) and shows you are aligned
- [ ] Presents modular monolith as an alternative that achieves the same outcome with less operational cost
- [ ] References the "have you considered alternatives?" principle
- [ ] Suggests measuring velocity metrics first to establish a baseline (cycle time, deployment frequency)
- [ ] Proposes a lightweight experiment or pilot before committing to full microservices

### Red Flags
- Flatly saying "microservices are wrong" without proposing alternatives
- Capitulating immediately without raising alternatives
- Not grounding the discussion in measurable outcomes

### Reference Answer
I would validate the goal: "Improving velocity is exactly right — let me make sure we pick the approach that gets us there fastest with least disruption." Then I would show that delivery contention (the main velocity killer) can often be solved with team-owned modules in a modular monolith, which gives clear boundaries without distributed-system overhead. I would propose measuring current cycle time and deployment frequency, then running a 6-week pilot: extract one bounded context as a module first. If that solves the velocity problem, we avoid unnecessary complexity. If it does not, we have learned exactly where microservices add value.

---

## Q3: You are prioritizing which bounded contexts to extract first from a 15-year-old monolith. The CEO wants the core pricing engine extracted immediately because "it is our competitive advantage." How do you handle this?

### Key Points (self-grade checklist)
- [ ] Uses the prioritization quadrant: benefit vs. ease-of-extraction
- [ ] Explains that starting with the hardest/most critical thing risks public failure that kills organizational momentum
- [ ] Recommends starting with something "easy + high-benefit" to build confidence and team capability
- [ ] Acknowledges the pricing engine is high-value but likely high-difficulty (many inbound dependencies)
- [ ] Proposes a sequence: build capability on simpler extractions, then tackle pricing with confidence

### Red Flags
- Blindly agreeing to extract the most critical and complex component first
- Dismissing the CEO's input about business value
- Not explaining the risk of starting with the hardest thing

### Reference Answer
The pricing engine is absolutely high-value, but it is likely also high-difficulty — many systems depend on it, making the blast radius large if we get it wrong. Newman recommends plotting candidates on a benefit-vs-ease quadrant and starting in the "easy + high-benefit" area. I would propose extracting a simpler, lower-dependency context first (perhaps notifications or reporting) to build the team's migration muscles and prove the pattern works. Then we tackle pricing with proven tooling, trained teams, and organizational confidence. This is not avoiding the hard work — it is sequencing for success.

---

## Q4: Six months into a microservices migration, a senior engineer says: "We haven't delivered a single new feature to customers since we started this migration." How do you prevent this situation, and how do you address it now?

### Key Points (self-grade checklist)
- [ ] Identifies the anti-pattern: separating migration work from feature delivery
- [ ] References Newman's principle: mix migration work with feature delivery, never create isolated "migration backlogs"
- [ ] Explains that incremental migration should deliver value at each step
- [ ] Suggests restructuring work so each extraction enables a specific business capability or feature
- [ ] Proposes regular checkpoints where the team decides whether to continue, pivot, or stop

### Red Flags
- Treating this as acceptable because "the migration takes time"
- Not recognizing that migration without feature delivery signals a process problem
- Blaming the team rather than the planning approach

### Reference Answer
This situation means migration was planned as a separate stream competing with feature work — exactly what Newman warns against. Migration should be mixed with delivery: each extraction should enable or coincide with a business feature. Going forward, I would restructure the backlog so every migration increment delivers visible value (e.g., "extract Notifications service" pairs with "add push notification feature"). I would also institute regular checkpoints: restate the goal, review metrics, gather feedback, and explicitly decide whether to continue. The option to pause is real and healthy.

---

## Q5: Your organization has 5 teams organized by technical layer: frontend, backend, database, infrastructure, and QA. You are transitioning to microservices. What organizational change do you propose and how do you implement it without causing chaos?

### Key Points (self-grade checklist)
- [ ] References Conway's Law — architecture mirrors organizational communication structure
- [ ] Proposes cross-functional, product-aligned teams owning vertical slices of business capability
- [ ] Describes incremental realignment (not overnight reorganization): list activities, map current state, define future state, shift gradually
- [ ] Mentions identifying skill gaps via self-assessment rather than mandates
- [ ] References Kotter's change model: urgency, coalition, vision, quick wins

### Red Flags
- Proposing an overnight reorg
- Keeping layer-based teams and hoping microservices will work anyway
- Not addressing the skill gap problem (e.g., DBAs needing to learn application development)

### Reference Answer
Conway's Law tells us the layer-based org will produce layer-based architecture — the opposite of microservices. I would propose transitioning to cross-functional teams aligned to business capabilities: each team owns a service from UI to database. But this must be incremental. Step 1: map all delivery activities to current teams. Step 2: define target state 6-12 months out. Step 3: identify skill gaps through self-assessment. Step 4: shift responsibilities gradually — maybe start by embedding one DBA into a product team. Use Kotter's model: establish urgency (show how layer handoffs slow delivery), get quick wins (one cross-functional team ships faster), then expand.

---

## Q6: An architect on your team insists on a 3-month planning phase with detailed service contracts, technology selections, and capacity planning before extracting the first service. How do you challenge this approach?

### Key Points (self-grade checklist)
- [ ] Applies the reversible vs. irreversible (Type 1 / Type 2) decision framework
- [ ] Points out that most migration decisions are Type 2 (reversible) and should be made quickly
- [ ] Notes that extensive planning delays learning from production, which is where most lessons come from
- [ ] Proposes "make mistakes on the whiteboard" for Type 1 decisions, but act fast on Type 2
- [ ] Suggests extracting a small, safe service to learn from within 2-4 weeks rather than 3 months

### Red Flags
- Agreeing to a 3-month planning phase without challenging it
- Going to the opposite extreme and suggesting zero planning
- Not distinguishing between decisions that deserve deliberation and those that don't

### Reference Answer
Most decisions during migration are reversible (Type 2): proxy selection, internal API shape, deployment tooling — you can change these cheaply if they turn out wrong. Type 1 decisions (primary language, database engine) deserve careful planning, but they are few. I would propose: spend 1-2 weeks identifying bounded contexts and selecting a low-risk first candidate. Make quick decisions on tooling (reversible). Extract one service in 2-4 weeks and learn from production. The 3-month planning phase treats every decision like it's irreversible, which causes analysis paralysis and delays the most valuable learning source — real production experience.

---

## Q7: You are midway through a migration. Your DORA metrics show deployment frequency went from 1/month to 10/month, but your incident count doubled. A skeptical VP asks: "Is this migration making things worse?" How do you respond?

### Key Points (self-grade checklist)
- [ ] Acknowledges that metrics without context can mislead
- [ ] Explains that more deployments naturally surface more issues initially (learning curve with distributed systems)
- [ ] Checks whether incidents are in migrated services or elsewhere (correlation vs. causation)
- [ ] Emphasizes measuring MTTR alongside incident count — are you recovering faster?
- [ ] References the importance of both quantitative and qualitative measures, and the regular checkpoint process

### Red Flags
- Dismissing the VP's concern
- Spinning the data without honest analysis
- Not investigating root cause of increased incidents

### Reference Answer
That is exactly the right question, and I take it seriously. More deployments with more incidents needs investigation. First, are incidents in migrated services (migration problem) or existing systems (coincidental)? If migration-related, I would examine whether we are missing resilience patterns (circuit breakers, timeouts) in new services. I would also look at MTTR — if deployment frequency is 10x higher AND we recover from incidents in minutes instead of hours, the net user impact may actually be better. Numbers without context mislead. I propose a checkpoint: restate our goal, review full metrics including MTTR and user impact, gather team feedback, and decide whether to continue, slow down, or adjust approach.

---

## Q8: A product manager asks you to justify the microservices migration to a CFO who only cares about cost. The migration is being done primarily for developer velocity and time-to-market improvements. How do you frame this?

### Key Points (self-grade checklist)
- [ ] Translates velocity gains into financial terms (faster time-to-market = revenue acceleration, reduced opportunity cost)
- [ ] Acknowledges that microservices have upfront cost (infrastructure, operational complexity)
- [ ] Frames it as investment with measurable payoff rather than a cost center
- [ ] Uses concrete numbers: "if we can ship features in 2 weeks instead of 3 months, we capture market opportunities 6x faster"
- [ ] Mentions cost savings from independent scaling (not scaling the whole monolith)

### Red Flags
- Using purely technical language with a CFO
- Promising cost reduction when the primary benefit is velocity (being dishonest about trade-offs)
- Not quantifying the business impact of faster delivery

### Reference Answer
I would not promise cost savings — microservices often increase infrastructure cost initially. Instead, I would frame it as revenue acceleration: "Our current architecture requires 3 months to deliver pricing changes. Competitors respond to market shifts in 2 weeks. Each month of delay costs us X customers or Y revenue in market opportunities." For the CFO, the equation is: migration investment vs. revenue we are losing to slower competitors. I would also note that independent scaling means we only pay for compute where demand grows, instead of scaling the entire monolith for one hot component — which does reduce cost at scale.

---

## Q9: You are planning a migration for a legacy COBOL mainframe system. Nobody on the team has deep knowledge of what the system does — the original developers retired years ago. What is your first step and why?

### Key Points (self-grade checklist)
- [ ] Recommends Event Storming with business stakeholders (not developers) to surface domain knowledge
- [ ] Identifies the mainframe as a "black-box" monolith type that constrains pattern selection
- [ ] Notes that domain knowledge is trapped in "tribal lore" among business users, not in the code
- [ ] Suggests starting with the bounded context that has fewest inbound dependencies (often batch/reporting)
- [ ] References the domain-model-first approach from the three pillars

### Red Flags
- Starting by reading the COBOL source code
- Attempting to reverse-engineer the domain from database schemas alone
- Proposing a big-bang rewrite

### Reference Answer
My first step is Event Storming with the business people who use the system daily — operations staff, claims processors, underwriters. They understand the domain even if the code is impenetrable. The COBOL system is a black-box monolith, which means we cannot refactor internally — we need to discover the domain model externally. Event Storming surfaces bounded contexts and their relationships in hours. Then I would map the discovered contexts, assess dependencies, and start extraction from the context with fewest inbound consumers (lowest blast radius) — typically batch or reporting subsystems. Pattern selection will be Strangler Fig and CDC since we cannot modify the mainframe code.

---

## Q10: At a migration checkpoint (3 months in), your team reports that the first extracted service works well, but they feel overwhelmed by the operational complexity. Deployment, monitoring, and incident response for 3 services feels harder than the monolith. What do you do?

### Key Points (self-grade checklist)
- [ ] Takes qualitative feedback seriously — "overwhelmed" is a signal that technical enablement is lagging
- [ ] References the three pillars: domain modeling, organizational alignment, AND technical enablement
- [ ] Proposes investing in self-service infrastructure, CI/CD templates, and observability tooling before extracting more
- [ ] Notes that this is a growing pain that surfaces early and is expected
- [ ] Does not dismiss the option to pause extraction until the team is equipped

### Red Flags
- Dismissing feelings as irrelevant since metrics are good
- Pushing through without addressing operational tooling gaps
- Treating this as a "just push through" situation

### Reference Answer
This is a textbook technical enablement gap — one of the three pillars of successful migration. The team is doing domain modeling and alignment well (service works correctly), but operational infrastructure has not kept pace. I would pause further extraction and invest 4-6 weeks in developer experience: CI/CD templates so deploying a service is one command, centralized logging so debugging does not require SSH-ing into containers, and runbook templates for incident response. This is not a delay — it is building the foundation that makes all future extractions sustainable. Both quantitative metrics and qualitative team health matter equally.

---
