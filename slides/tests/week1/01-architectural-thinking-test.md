# Test — Architectural Thinking

> Source: *Fundamentals of Software Architecture* (Richards & Ford), Ch. 1-2
> Questions: 10 scenario-based

---

## Q1: Your CTO asks you to document the architecture of a legacy system that has no documentation. Where do you start, and how do you ensure you capture the full picture rather than just drawing a box diagram?

### Key Points (self-grade checklist)
- [ ] Identify all four elements: structure, characteristics, decisions, and design principles
- [ ] Explain that structure alone (the boxes-and-arrows diagram) is insufficient — you need the "why" behind the structure
- [ ] Mention extracting implicit decisions (things the team "just knows") and making them explicit via ADRs
- [ ] Discuss discovering architecture characteristics by looking at SLAs, production incidents, and stakeholder concerns
- [ ] Highlight that design principles may only be discoverable through interviews with long-tenured team members

### Red Flags
- Only describing the deployment topology (boxes and arrows) without mentioning decisions or characteristics
- Treating the exercise as purely technical without involving business stakeholders
- No mention of documenting the "why" (Second Law of Software Architecture)

### Reference Answer
I would examine all four architectural elements: structure (what style is this — layered, event-driven, etc.), characteristics (what qualities does the system currently deliver — availability, performance targets), decisions (what hard rules constrain development), and design principles (what guidelines the team follows implicitly). I'd start with production metrics and incident history to surface real characteristics, then interview developers and stakeholders to uncover undocumented decisions. Everything gets captured in ADRs because the "why" is more durable than the "how."

---

## Q2: A senior developer on your team pushes back: "We don't need an architect — the team can make all technical decisions collectively." How do you respond without being dismissive, and what value do you articulate?

### Key Points (self-grade checklist)
- [ ] Acknowledge that architecture is collaborative, not dictatorial (Expectation #1: guide, not dictate)
- [ ] Explain the breadth-vs-depth distinction — architects provide cross-cutting perspective developers may lack
- [ ] Mention ensuring compliance and long-term consistency that emerges from someone owning structural coherence
- [ ] Reference the need for someone with business domain knowledge bridging tech and business
- [ ] Discuss that architecture decisions are hard to reverse and benefit from deliberate trade-off analysis

### Red Flags
- Responding with authority/title rather than articulated value
- Claiming architects only draw diagrams or write documents
- Failing to acknowledge that developers absolutely should participate in architectural decisions

### Reference Answer
I'd validate their concern — architecture should never be imposed from an ivory tower. The architect's value isn't in making decisions developers can't; it's in providing breadth of awareness across the system (knowing what's happening in adjacent teams), maintaining structural coherence over time, bridging business concerns to technical trade-offs, and ensuring that hard-to-reverse decisions get deliberate analysis. The best architecture emerges from constant collaboration between architect and team, with the architect owning cross-cutting consistency and the team owning implementation choices.

---

## Q3: You're joining a new company and inheriting a system built five years ago. You find no Architecture Decision Records (ADRs). Some design choices seem bizarre. What's your approach before proposing any changes?

### Key Points (self-grade checklist)
- [ ] Apply the Second Law: assume the "why" exists even if undocumented — seek it before judging
- [ ] Interview original developers to understand context and constraints that drove decisions
- [ ] Check if the "bizarre" choice was a trade-off that made sense under original constraints (team size, budget, timeline)
- [ ] Document discovered reasoning as retroactive ADRs before proposing changes
- [ ] Consider that changing a decision without understanding it risks re-learning painful lessons

### Red Flags
- Immediately proposing to rewrite or replace things you don't understand
- Assuming previous architects were incompetent rather than differently constrained
- Skipping documentation and going straight to code changes

### Reference Answer
Before touching anything, I'd assume every decision had a reason — even if it looks wrong today. I'd interview team members, check old tickets and design docs, and review the constraints at the time (team skills, budget, timeline, technology landscape). Once I understand the "why," I'd write retroactive ADRs documenting that reasoning. Only then would I evaluate whether the original constraints still hold and propose changes where they don't. This prevents the common mistake of undoing a decision and re-discovering why it was made.

---

## Q4: You've decided the system needs to move from synchronous REST calls to asynchronous messaging between two services. A product manager asks, "Why can't you just tell me which one is better?" How do you explain the First Law of Software Architecture in practical terms?

### Key Points (self-grade checklist)
- [ ] State the First Law: everything in software architecture is a trade-off
- [ ] Articulate specific trade-offs: async improves decoupling and resilience but complicates debugging and adds eventual consistency
- [ ] Explain that "better" depends on which qualities the business values most (latency vs. resilience vs. simplicity)
- [ ] Use the trade-off table approach: list dimensions and how each option scores
- [ ] Make clear this isn't indecision — it's disciplined analysis that leads to a justified choice

### Red Flags
- Saying "it depends" without explaining on what
- Being unable to articulate concrete trade-offs for both options
- Treating the PM's desire for a clear answer as naive rather than addressing it

### Reference Answer
I'd explain that there's no universally "better" — only "better for our specific priorities." Synchronous REST gives you immediate responses, simpler debugging, and transactional consistency, but creates tight temporal coupling and cascade failures. Async messaging gives you resilience, independent scaling, and temporal decoupling, but introduces eventual consistency, harder debugging, and operational complexity. I'd frame the decision around our top priorities: if the business cannot tolerate stale data for even seconds, stay synchronous. If we need resilience to downstream failures and independent scaling, go async. The architect's job is making the trade-off explicit, not pretending one is universally superior.

---

## Q5: Your organization has a brilliant developer who knows Java deeply but has been asked to take on an architect role. They keep making every decision in terms of Java solutions. How do you coach them on the knowledge pyramid transition?

### Key Points (self-grade checklist)
- [ ] Explain the shift from depth (developer value) to breadth (architect value)
- [ ] Reference the T-shaped ideal: maintain credibility through depth while expanding awareness
- [ ] Warn about the "golden hammer" anti-pattern that comes from narrow exposure
- [ ] Suggest practical breadth-building: attending talks, reading about alternatives, doing spikes in other technologies
- [ ] Mention Expectation #5 (diverse exposure) and #3 (keep current with trends)

### Red Flags
- Suggesting they abandon their Java expertise entirely
- Not acknowledging that deep expertise is still valuable for credibility
- Treating breadth as "knowing everything" rather than "awareness of options"

### Reference Answer
I'd frame it as expanding their value, not abandoning their strength. As a developer, deep Java expertise was their superpower. As an architect, their job shifts to knowing what options exist across the landscape — so when a problem arises, they consider Kafka vs. RabbitMQ vs. SQS rather than only what's available in the Java ecosystem. I'd encourage them to maintain Java depth for credibility but invest time in understanding alternative paradigms (event-driven, functional, cloud-native patterns) at a conceptual level. The goal is moving items from "stuff you don't know you don't know" to "stuff you know you don't know" — awareness, not mastery.

---

## Q6: A team lead asks you to choose between two caching strategies. You evaluate them, and one is clearly better on performance, cost, and simplicity. Should you be suspicious? Why?

### Key Points (self-grade checklist)
- [ ] Yes — the First Law says if you haven't found the trade-off, you haven't looked hard enough
- [ ] Suggest investigating hidden costs: operational burden, team familiarity, vendor lock-in, edge-case behavior
- [ ] Consider whether the evaluation criteria are complete — perhaps security, data consistency, or failure modes weren't assessed
- [ ] Mention that the "obviously better" option may have trade-offs in dimensions not yet considered
- [ ] Stress the discipline of filling out the full trade-off table even when one option seems dominant

### Red Flags
- Accepting the "obviously better" option without skepticism
- Only evaluating on the dimensions initially presented without exploring others
- Treating trade-off analysis as optional when the answer seems clear

### Reference Answer
Absolutely be suspicious. The First Law states that everything is a trade-off — if I think I've found something that isn't, I haven't identified the trade-off yet. I'd expand my evaluation dimensions: what about failure modes, cache invalidation complexity, team familiarity, vendor lock-in, cold-start behavior, memory pressure under peak load? Often the "obviously better" option has hidden costs in operability or edge-case behavior that only surface in production. The discipline is filling out the full trade-off table — not just the dimensions that were initially obvious.

---

## Q7: You made an architectural decision six months ago. The system has grown, and that decision is now causing pain. A developer says "You got it wrong." How do you think about this, and what's your process?

### Key Points (self-grade checklist)
- [ ] Acknowledge that architecture decisions must be continually analyzed (Expectation #2)
- [ ] Distinguish between "wrong at the time" vs. "right at the time but context changed"
- [ ] Reference the ADR to understand the original constraints and whether they still hold
- [ ] Propose evaluating reversal cost vs. living-with-it cost — not all pain justifies rework
- [ ] Model intellectual humility: being willing to revisit decisions is a strength, not weakness

### Red Flags
- Defensively insisting the original decision was correct
- Immediately agreeing to reverse without analyzing whether the original constraints changed
- Not having documented the original reasoning (no ADR to reference)

### Reference Answer
I'd start by revisiting the ADR: what were the constraints and priorities when I made that decision? If the context has changed (more traffic, different team, new business requirements), then the decision isn't "wrong" — it's outdated. Architecture is never done; it must evolve with the system. I'd evaluate whether the cost of changing now exceeds the ongoing cost of living with it, factor in the risk of the transition, and make a new decision documented in a new ADR that supersedes the old one. The lesson isn't that I was wrong — it's that architecture requires continuous analysis.

---

## Q8: You need to convince a non-technical VP that your architectural choice (which costs more short-term) will save money long-term. They keep asking for a simple answer. How do you bridge this communication gap?

### Key Points (self-grade checklist)
- [ ] Reference Expectation #7 (interpersonal skills) and #8 (politics)
- [ ] Translate technical trade-offs into business language: time-to-market, risk, operational cost, developer velocity
- [ ] Use concrete examples and analogies rather than technical jargon
- [ ] Acknowledge their perspective (budget pressure is real) rather than dismissing it
- [ ] Provide a clear recommendation with quantified trade-offs, not just "trust me"

### Red Flags
- Using technical jargon (coupling, scalability, etc.) without translating to business impact
- Being condescending about their lack of technical knowledge
- Failing to provide a clear recommendation — just presenting options without guidance

### Reference Answer
I'd frame it entirely in business terms: "Option A ships 3 weeks faster but will require a 6-month rework when we hit 10x users, costing us $X in developer time and Y weeks of delayed features. Option B costs 2 weeks more now but supports our 3-year growth without rework." I'd use an analogy they relate to — building on a foundation vs. on sand — and acknowledge that short-term cost pressure is real. The goal is making the trade-off visible in terms they care about (revenue risk, delivery timeline, total cost of ownership) so they can make an informed decision rather than requiring them to understand the technical details.

---

## Q9: Your team is building a new system. One architect says "Let's define the architecture up front" and another says "Let's let it emerge from the code." Who's right, and what's your approach?

### Key Points (self-grade checklist)
- [ ] Both extremes are wrong — architecture is neither a one-time up-front activity nor purely emergent
- [ ] Reference the architecture-vs-design collaboration model: constant feedback loop between architects and developers
- [ ] Up-front: define structure, top characteristics, and key decisions. Let design details emerge.
- [ ] The boundary between architecture and design should be porous and collaborative
- [ ] Factor in reversibility: decisions that are hard to reverse deserve up-front analysis; easily reversible ones can emerge

### Red Flags
- Dogmatically siding with either pure up-front or pure emergent
- Not distinguishing between decisions by their reversibility
- Describing architecture as a hand-off document rather than a living collaboration

### Reference Answer
Neither extreme works alone. Hard-to-reverse decisions (architectural style, data partitioning strategy, communication patterns) deserve deliberate up-front analysis because the cost of getting them wrong is high. Easily reversible decisions (which framework, class structure, specific libraries) can emerge from development. My approach: define the structural shape, top 3 characteristics, and key constraints up front, then collaborate continuously with the team as design details emerge. The architecture-design boundary is porous — I expect to revise architectural decisions as the team learns, and I expect developers to push back when my decisions prove impractical.

---

## Q10: You're evaluating whether to use a managed cloud service (higher cost, less control) vs. self-hosted open-source (lower cost, full control) for a critical component. Walk me through your trade-off analysis framework.

### Key Points (self-grade checklist)
- [ ] Use a structured multi-dimensional comparison (the trade-off table from the study material)
- [ ] Include dimensions beyond cost: operational complexity, team skill fit, time-to-market, reversibility, vendor lock-in
- [ ] Consider the "team skill fit" dimension — what your team can actually operate
- [ ] Factor in time horizon: short-term vs. long-term total cost of ownership
- [ ] Make the recommendation based on which option's trade-offs best align with your prioritized characteristics

### Red Flags
- Evaluating only on sticker price without considering operational cost
- Not considering team capability as a dimension
- Making the decision without documenting the reasoning (violating the Second Law)

### Reference Answer
I'd use a structured trade-off table across dimensions: cost (licensing vs. ops team time), performance (managed services may have overhead), scalability (auto-scaling built in vs. DIY), operational complexity (who gets paged at 2 AM?), team skill fit (do we have people who can run this?), time-to-market (managed ships faster), reversibility (can we switch later?), and vendor lock-in (what's the exit cost?). I'd fill in both columns honestly, weight them against our prioritized characteristics, and document the reasoning in an ADR. Often the "cheaper" self-hosted option costs more when you account for the engineers operating it — but not always. The framework forces honest accounting.

---
