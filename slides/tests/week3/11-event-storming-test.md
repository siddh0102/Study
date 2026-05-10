# Test — Event Storming & Bounded Context Canvas

> Sources: Alberto Brandolini, *EventStorming.com*; DDD Crew, *Bounded Context Canvas*
> Questions: 10 scenario-based

---

## Q1: Your company is modernizing a 25-year-old insurance claims system on the mainframe. Nobody on the engineering team understands the full claims process. A senior developer suggests spending 3 months reverse-engineering the COBOL source code. What alternative do you propose and why?

### Key Points (self-grade checklist)
- [ ] Proposes Event Storming with the business SMEs who actually process claims daily
- [ ] Explains that the code is not the domain — the domain lives in the heads of the people who run the business
- [ ] Event Storming surfaces the true business process in hours, not months
- [ ] COBOL organized by technical layers (JCL jobs, copybooks, CICS programs) will not reveal domain boundaries
- [ ] The output reveals bounded contexts for strangler fig decomposition planning

### Red Flags
- Agreeing to reverse-engineer COBOL as the primary approach
- Suggesting domain discovery from database schemas alone
- Not involving business stakeholders in the discovery process

### Reference Answer
Spending 3 months reading COBOL will teach you how the code is structured, not how the business works. The code is organized by technical concerns (JCL jobs, CICS programs, copybooks) — not by domain boundaries. Instead, I would run a 2-day Event Storming workshop with the claims processors, underwriters, and operations staff who use the system daily. They understand the domain intuitively — what events matter, what triggers them, what decisions are made. In hours, we will map the claims process on the wall, discover bounded contexts, and identify where the real business boundaries are. This output directly informs our strangler fig decomposition plan. The code can validate our understanding later, but it should not be the source of domain knowledge.

---

## Q2: You are facilitating an Event Storming workshop. After 30 minutes of the "chaotic exploration" phase, one senior developer has placed 40 orange stickies but three business analysts have placed only 2 each. What is happening and how do you fix it?

### Key Points (self-grade checklist)
- [ ] Diagnoses: the developer is dominating the room, possibly writing technical events (DatabaseUpdated, APICallReceived) rather than domain events
- [ ] Business analysts may feel intimidated, unfamiliar with the format, or think their knowledge is not relevant
- [ ] Facilitator intervention: explicitly ask the BAs "What happens next in YOUR daily work?" to draw them out
- [ ] The no-laptops rule exists for this reason — everyone writes stickies
- [ ] The whole value of Event Storming is surfacing domain knowledge from business experts; if they are silent, the workshop is failing

### Red Flags
- Letting the developer continue dominating without intervention
- Not recognizing that the workshop's primary value comes from business experts
- Accepting technical events (DatabaseUpdated) as valid domain events

### Reference Answer
The workshop is failing at its primary purpose — surfacing domain knowledge from business experts. The developer is likely writing technical events (ServiceCalled, RecordInserted) rather than domain events (ClaimFiled, PaymentApproved). As facilitator, I would: (1) Pause and redirect: "Let's hear from the analysts — walk me through what happens when a claim arrives on your desk on Monday morning." (2) Validate that domain events must be meaningful to the business: "Would a claims processor recognize this event name?" (3) Temporarily split into small groups so analysts feel less intimidated. (4) Praise BA contributions publicly to build confidence. If the analysts stay silent, the output will be a technical system map, not a domain model — and that defeats the entire purpose.

---

## Q3: During Phase 2 (Enforce Timeline) of your Event Storming session, participants discover that what they thought was one process ("Handle Claim") actually involves 3 completely different workflows depending on the claim type (auto, property, health). What does this reveal about bounded contexts?

### Key Points (self-grade checklist)
- [ ] Reveals that "Handle Claim" likely spans three different bounded contexts (one per claim type)
- [ ] Different workflows mean different rules, different language, and different models
- [ ] This is a language shift signal — the same word ("claim") means different things in different workflows
- [ ] Each claim type probably has its own aggregates, events, and processing rules
- [ ] Validates why Event Storming is powerful — it surfaces these distinctions that code obscures

### Red Flags
- Treating all three as one unified "Claims" context
- Not recognizing workflow divergence as a bounded context signal
- Forcing them into one model because "they are all claims"

### Reference Answer
This is a classic bounded context discovery moment. The timeline reveals that "Handle Claim" is not one process — it is three processes sharing a name. Different claim types have different events (AutoInspectionScheduled vs. PropertyDamageAssessed), different aggregates (auto claim has vehicle history; property claim has structural assessment), and different business rules (auto has total-loss threshold; property has deductible schedules). Each represents a potential bounded context with its own Ubiquitous Language. This is exactly the insight that gets lost in code (one Claims table with a `type` column) but becomes visible on the wall when timelines diverge. I would draw tentative context boundaries around each workflow and validate with participants whether the teams/expertise are also different.

---

## Q4: At the end of an Event Storming session, you have 150 orange stickies, 80 blue stickies, and 15 red "hot spot" stickies. A project manager asks: "Great, so this is our requirements document?" Correct their understanding.

### Key Points (self-grade checklist)
- [ ] The wall is NOT a requirements document — it is a shared mental model
- [ ] The value is in the alignment and understanding created during the conversation, not the stickies themselves
- [ ] Red hot spots are the most valuable output — they mark gaps in knowledge that need follow-up
- [ ] The stickies are ephemeral; photograph them, but they are a byproduct of conversation
- [ ] Next steps: photograph, digitize key findings, resolve hot spots, use as input for bounded context canvas and decomposition planning

### Red Flags
- Agreeing that it is a requirements document
- Treating the stickies as the primary deliverable rather than the shared understanding
- Not highlighting the red hot spots as action items

### Reference Answer
The wall is not a requirements document — it is the residue of the most valuable part: the shared understanding built during the conversation. The stickies capture what participants surfaced, debated, and aligned on. The 15 red hot spots are arguably the most important output — they mark places where nobody agrees, knowledge is missing, or the process breaks down. These become follow-up action items. Next steps: photograph everything immediately (stickies fall, rooms get reclaimed). Then: (1) Resolve hot spots through targeted follow-up sessions. (2) Transfer bounded context discoveries to Bounded Context Canvases for documentation. (3) Use the aggregate and event clusters to inform service boundary planning. The wall was the means; the shared mental model is the end.

---

## Q5: You are running an Event Storming session remotely (distributed team, using Miro). Participation is low — people are multitasking and the energy is flat. What adjustments do you make compared to an in-person session?

### Key Points (self-grade checklist)
- [ ] Acknowledges remote Event Storming loses the tactile, high-energy quality of physical stickies
- [ ] Shorter sessions with more breaks (remote fatigue — 90-minute blocks max)
- [ ] Explicit "cameras on, applications closed" rule to combat multitasking
- [ ] Use facilitation techniques: assign specific people to go first, use breakout rooms for small-group work
- [ ] Pre-seed the board with some example events to lower the barrier to entry

### Red Flags
- Running a 4-hour remote session without breaks
- Accepting low participation as inevitable
- Not adapting facilitation technique for the medium

### Reference Answer
Remote Event Storming requires different facilitation. Adjustments: (1) Shorter blocks — 90 minutes maximum with breaks; energy crashes faster online. (2) Cameras on, Slack/email closed — state this explicitly at the start. (3) Assign speaking turns: "Sarah, what happens after the claim is filed?" prevents the loudest person dominating while others hide behind muted microphones. (4) Use breakout rooms for small-group brainstorming (3-4 people), then merge findings on the main board — smaller groups increase participation. (5) Pre-seed with 5-10 example events so people see the expected format and lower their inhibition to contribute. (6) Timebox more aggressively and use polls/votes to maintain engagement. Accept that remote will produce 70% of in-person quality — but 70% shared understanding is vastly better than zero.

---

## Q6: After your Event Storming session, you need to document the discovered "Policy Administration" bounded context using a Bounded Context Canvas. Walk through what goes in each section for this context.

### Key Points (self-grade checklist)
- [ ] Name: Policy Administration
- [ ] Purpose: one sentence describing what it does (e.g., "Manages the lifecycle of insurance policies from quote to renewal")
- [ ] Strategic Classification: Core Domain (if policy management IS the business)
- [ ] Ubiquitous Language: key terms with precise definitions (Policy, Premium, Endorsement, Rider)
- [ ] Inbound/Outbound Communication: who calls us (Agents, Portal), what events we emit (PolicyIssued, PremiumCalculated)

### Red Flags
- Not being able to fill in the Canvas sections from Event Storming output
- Vague purpose statement that could apply to any context
- Not specifying inbound and outbound communication explicitly

### Reference Answer
Bounded Context Canvas for Policy Administration: **Name:** Policy Administration. **Purpose:** Manages the complete lifecycle of insurance policies — from initial quote through binding, endorsements, renewals, and cancellations. **Strategic Classification:** Core Domain — this IS the product; competitive advantage lives here. **Ubiquitous Language:** Policy (bound insurance contract), Premium (periodic payment amount), Endorsement (mid-term modification), Rider (optional additional coverage), Underwriting Decision (accept/reject/modify). **Business Decisions:** Premium calculation rules, coverage eligibility, renewal terms. **Inbound Communication:** Commands from Agent Portal (CreateQuote, BindPolicy, RequestEndorsement). **Outbound Communication:** Events to Billing (PolicyBound, PremiumRecalculated), to Claims (PolicyTerms for adjudication). This canvas becomes the specification for the service that will replace the mainframe's policy functionality.

---

## Q7: During an Event Storming session, a pivotal event "Order Shipped" is identified. Participants disagree about where it belongs — Sales says it closes their process, Fulfillment says it opens theirs. What does this disagreement reveal?

### Key Points (self-grade checklist)
- [ ] "Order Shipped" is a pivot point where responsibility transfers between bounded contexts
- [ ] Pivotal events mark handoff points between contexts — they belong to neither context exclusively
- [ ] This reveals the boundary between Sales context and Fulfillment context
- [ ] The event is published by one context (Fulfillment — they did the shipping) and consumed by another (Sales — they mark the order complete)
- [ ] This is a healthy discovery — disagreement about ownership reveals boundaries

### Red Flags
- Forcing the event into one context arbitrarily
- Not recognizing that pivotal events mark boundaries
- Treating the disagreement as a problem rather than a valuable discovery

### Reference Answer
This disagreement is gold — it reveals a bounded context boundary. "Order Shipped" is a pivotal event: a point where ownership transitions from one context to another. Fulfillment owns the act of shipping (they publish the event because THEY shipped it). Sales reacts to it (they close their process, trigger commission calculations). The event sits at the boundary between two contexts, published by Fulfillment and consumed by Sales. This is exactly how Event Storming surfaces boundaries — through these moments of "who owns this?" When participants from different areas disagree about ownership, you have found where one context ends and another begins. Document both contexts on the canvas with this event as their integration point.

---

## Q8: You have completed Event Storming and identified 8 bounded contexts. Your CTO wants to immediately create 8 microservices. What is your advice on pacing the decomposition?

### Key Points (self-grade checklist)
- [ ] Advises against creating all 8 simultaneously — too much risk, too many concurrent changes
- [ ] Recommends prioritizing by benefit vs. ease-of-extraction (the quadrant from Week 3)
- [ ] Start with 1-2 contexts that are low-risk and high-benefit to build confidence
- [ ] The Event Storming output informs WHERE to cut, not WHEN to cut everything
- [ ] Mentions that contexts can exist as well-defined modules within the monolith before extraction

### Red Flags
- Agreeing to extract all 8 at once
- Not applying prioritization criteria
- Treating Event Storming output as an immediate implementation mandate

### Reference Answer
Event Storming tells you WHERE the boundaries are — not that you should extract all 8 simultaneously. I advise: (1) Prioritize using the benefit vs. ease-of-extraction quadrant. Pick 1-2 contexts in the "easy + high-value" zone. (2) The remaining contexts can exist as well-defined modules within the monolith — enforce the boundaries in code (separate packages, explicit interfaces) even before physical extraction. (3) Extract incrementally, building team capability with each iteration. (4) Each extraction teaches lessons that improve the next one. Creating 8 services simultaneously means 8 concurrent migrations, 8 new operational concerns, and 8 potential failures — any one of which could undermine confidence in the entire program. Sequence for success: prove the pattern on 1-2 contexts, then accelerate.

---

## Q9: A skeptical engineering manager says: "Event Storming is just putting sticky notes on a wall. We could get the same information by reading the requirements documents." Counter this objection.

### Key Points (self-grade checklist)
- [ ] Requirements documents capture what someone WROTE DOWN — Event Storming surfaces tacit knowledge that was never documented
- [ ] Requirements docs are read by individuals; Event Storming creates shared understanding through live conversation
- [ ] The workshop format forces disagreements to surface in real-time (hot spots) rather than discovering them months later as bugs
- [ ] Domain experts (claims processors, underwriters) will never write requirements documents — but they will put stickies on a wall
- [ ] The value is alignment across domain experts AND developers simultaneously

### Red Flags
- Not articulating the difference between documented knowledge and tacit knowledge
- Failing to explain why conversation-based discovery matters
- Not addressing the participation problem (who writes requirements vs. who places stickies)

### Reference Answer
Requirements documents capture what one person thought to write down — typically incomplete, often outdated, and read by few. Event Storming surfaces tacit knowledge that exists only in people's heads — the claims processor who knows "we always handle auto claims differently after a flood year" but never wrote it down. Three differences that matter: (1) Requirements are solitary; Event Storming is collaborative — disagreements surface instantly as hot spots rather than becoming bugs 6 months later. (2) Domain experts who would never write a BRD will actively participate in putting stickies on a wall — the format is accessible and engaging. (3) The shared understanding is LIVE — developers and domain experts align simultaneously rather than playing telephone through written artifacts. The stickies are not the value; the conversation IS the value.

---

## Q10: You have run Event Storming and populated Bounded Context Canvases for each discovered context. An enterprise architect asks: "How do I use these artifacts to plan the actual modernization?" Connect the Event Storming outputs to technical execution.

### Key Points (self-grade checklist)
- [ ] Bounded Context = migration unit (each becomes a strangler fig extraction target)
- [ ] Events and commands on the wall = the API contract for the new service
- [ ] Aggregates identified = the data ownership boundaries (what data each service owns)
- [ ] Hot spots = risks and unknowns that need resolution before migration
- [ ] Canvas "Inbound/Outbound Communication" = the integration contract between services

### Red Flags
- Not connecting Event Storming artifacts to migration planning
- Treating them as documentation that lives on a shelf
- Not using hot spots as risk indicators for prioritization

### Reference Answer
The Event Storming outputs map directly to migration execution: **Bounded Contexts** → each becomes a strangler fig extraction target (one service per context). **Events** → define the integration events the new service will publish (the event contract). **Commands** → define the API the new service will expose (its inbound interface). **Aggregates** → define data ownership (which tables belong to which service). **Canvas Strategic Classification** → determines investment level (Core = refactor, Generic = repurchase). **Canvas Inbound/Outbound** → defines the routing rules for the strangler fig proxy. **Hot Spots** → become risks in the migration plan (resolve before extracting that context). **Pivotal Events** → mark integration points between services that need careful contract design. This is not documentation for a shelf — it is the blueprint for execution.

---
