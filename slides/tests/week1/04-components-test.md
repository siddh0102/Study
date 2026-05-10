# Test — Components

> Source: *Fundamentals of Software Architecture*, Ch. 8
> Questions: 9 scenario-based

---

## Q1: You're leading the architecture for a new e-commerce platform. A developer asks "Should we organize our top-level packages by technical layer (controllers/, services/, repositories/) or by domain (catalog/, checkout/, shipping/)?" What's your recommendation and why?

### Key Points (self-grade checklist)
- [ ] This is the fundamental technical vs. domain partitioning decision
- [ ] Domain partitioning is generally preferred for modern systems — business features change more often than technical approaches
- [ ] Technical partitioning makes adding a new feature hard (touches every layer); domain partitioning makes adding a new domain easy (one new module)
- [ ] Reference Conway's Law: if teams are organized by domain, technical partitioning creates friction
- [ ] Acknowledge the trade-off: cross-cutting technical changes are harder in domain partitioning

### Red Flags
- Defaulting to technical layers without considering the team structure and change patterns
- Not recognizing this as a trade-off (one partitioning makes some changes easy and others hard)
- Not connecting the decision to future extraction possibilities (domain modules are easier to extract as services)

### Reference Answer
I'd recommend domain partitioning (catalog/, checkout/, shipping/). In e-commerce, new business capabilities (loyalty program, marketplace) are added far more frequently than new technical layers. Domain partitioning means adding a feature typically touches one module. It also aligns with likely team structure (a checkout team, a catalog team) per Conway's Law. And critically for future evolution: if you later need to extract checkout as an independent service, the boundary is already clean. The trade-off is that cross-cutting technical changes (switching ORMs, updating logging) require touching every domain module — but that's rarer and more mechanical work.

---

## Q2: Your team identified components using Actor/Actions analysis, and they ended up with 45 fine-grained components for a 6-person team. What's wrong, and how do you right-size?

### Key Points (self-grade checklist)
- [ ] 45 components for 6 people = too fine-grained. Each developer owns 7+ components, creating high coordination overhead
- [ ] Apply granularity heuristics: too-small components create chatty inter-component coupling and operational cost
- [ ] Look for components that always change together — merge them (they lack independent change cadence)
- [ ] Look for components that share data access — likely same bounded context, should merge
- [ ] Target: a small team can fully understand each component; total count should reflect team capacity

### Red Flags
- Not recognizing 45 components as problematic for a small team
- Defaulting to "smaller is always better" without considering coordination cost
- Not having heuristics for right-sizing (change cadence, data ownership, team understanding)

### Reference Answer
45 components is far too granular for a 6-person team. You'll spend more time coordinating cross-component changes than building features. I'd apply consolidation heuristics: (1) merge components that always change together — they lack independent cadence, meaning the boundary is artificial; (2) merge components that share data access — they're likely the same bounded context; (3) merge components where understanding one requires understanding the other. For 6 people, I'd target 8-12 components, each owned by 1-2 developers, each with a clear domain purpose and independent change cadence. The 45-component design probably confused "actions" with "components" — multiple actions by the same actor within the same domain often belong in one component.

---

## Q3: You're decomposing a legacy monolith. The "Order" module handles order creation, order validation, order pricing, order fulfillment tracking, and order history reporting. Should these be separate components?

### Key Points (self-grade checklist)
- [ ] Apply the change-cadence heuristic: do they change at the same rate for the same reasons?
- [ ] Apply the scalability heuristic: do they need different scaling profiles?
- [ ] Apply the team-ownership heuristic: are different teams responsible for different parts?
- [ ] Likely split: creation/validation/pricing change together (core order) vs. fulfillment (logistics domain) vs. reporting (analytics domain)
- [ ] The pull-toward-service table applies: different release cadence and team ownership → split; shared transactions → stay together

### Red Flags
- Splitting all five without analyzing their relationships
- Keeping all five together without examining different change cadences
- Not applying the Component-to-Service analysis framework from the study material

### Reference Answer
I'd analyze along three axes: change cadence, scaling needs, and domain ownership. Order creation, validation, and pricing likely change together (business rule changes affect all three simultaneously) and share transactional data — keep them as one "Order Core" component. Fulfillment tracking is a logistics domain concern with different owners and possibly different SLAs — separate component. History reporting has different scaling needs (batch queries vs. real-time) and a different change cadence (driven by analytics needs, not order flow changes) — separate component. So three components, not five and not one. Each has functional cohesion, independent change cadence, and could potentially become a separate service if needed.

---

## Q4: Two teams are arguing. Team A wants the "Payment" component to include fraud detection logic. Team B wants fraud detection as its own component. How do you decide?

### Key Points (self-grade checklist)
- [ ] Apply cohesion analysis: is fraud detection functionally cohesive with payment processing, or is it a separate concern?
- [ ] Check change cadence: fraud rules change frequently (daily ML model updates); payment flow changes rarely
- [ ] Check team expertise: fraud detection may require data science skills that payment engineers don't have
- [ ] Check scaling: fraud detection may need different compute (ML inference) vs. payment (I/O-bound API calls)
- [ ] The different change cadence and different expertise strongly suggest separation

### Red Flags
- Deciding based on organizational politics rather than architectural principles
- Not considering change cadence as a primary factor
- Conflating "related in the workflow" with "should be in the same component"

### Reference Answer
I'd separate them. Though fraud detection happens during the payment workflow, it has fundamentally different characteristics: fraud rules change daily (ML model retraining, new fraud patterns) while payment flow is stable; fraud requires data science expertise while payment requires financial API integration; fraud detection may need GPU/ML inference infrastructure while payment is I/O-bound. These indicate separate change cadences, separate team ownership, and separate scaling needs — the three signals that demand separate components. The payment component invokes the fraud detection component via a clear interface. If they were truly inseparable (same team, same change cadence, same scaling), I'd keep them together — but the evidence points to separation.

---

## Q5: You're doing an Event Storming workshop and the team has identified 30 domain events on the wall. How do you go from events to component boundaries?

### Key Points (self-grade checklist)
- [ ] Group events by aggregate — events emitted by the same aggregate belong to the same component
- [ ] Identify bounded contexts: clusters of events that share a common language and data model
- [ ] Look for "pivotal events" that mark handoffs between contexts (OrderPlaced is where Order context hands off to Fulfillment context)
- [ ] The commands that trigger events reveal which actors/components are responsible
- [ ] Bounded contexts map directly to components; the seams between them are component boundaries

### Red Flags
- Treating every event as a separate component
- Not understanding the aggregate → bounded context → component mapping
- Ignoring the relationships between events (which ones always occur together)

### Reference Answer
From events to components: First, cluster events by aggregate (events about the same entity: OrderCreated, OrderUpdated, OrderShipped all relate to the Order aggregate). Second, identify bounded contexts by looking for language boundaries — when the same word means different things to different groups ("account" in billing vs. "account" in authentication), you've found a context boundary. Third, find pivotal events that mark handoffs between contexts (PaymentConfirmed is where Payment ends and Fulfillment begins). Each bounded context becomes a candidate component. The commands triggering events reveal the component's responsibilities, and the events themselves define the component's outputs to the rest of the system.

---

## Q6: A developer wants to extract a component into its own microservice. The component currently makes 50+ synchronous calls per request to the parent monolith's database. What concerns do you raise?

### Key Points (self-grade checklist)
- [ ] 50+ synchronous DB calls per request means this component is tightly coupled to shared data — it's not truly independent
- [ ] Reference the quantum litmus test: can it be deployed, scaled, and fail independently? Not with 50 DB calls to the monolith
- [ ] Extracting it creates a "distributed monolith" — the costs of distribution without the benefits
- [ ] The component needs data ownership first (own its data) before it can be a true service
- [ ] Apply the "pull toward staying together" column: tightly coupled data, heavy synchronous chatter, shared transaction

### Red Flags
- Approving the extraction without examining data coupling
- Not recognizing that a service dependent on 50 synchronous calls to another system is not independently deployable
- Treating extraction as purely a deployment decision without considering data architecture

### Reference Answer
I'd block this extraction. A component making 50+ synchronous calls per request to the monolith's database fails the quantum litmus test — it can't deploy independently (DB schema changes break it), can't scale independently (it's bottlenecked on the monolith's DB), and can't fail independently (DB outage kills it). Extracting it creates a distributed monolith: all the operational costs of a network boundary with none of the benefits of independence. Before this component can be a service, it needs to own its data — either by duplicating needed data locally (with eventual consistency) or by reducing its data dependency to a narrow API contract. First refactor the data coupling, then extract.

---

## Q7: You're choosing between Actor/Actions, Event Storming, and the Workflow approach for identifying components in a new system. The domain is complex, no one person understands it fully, and you have access to both domain experts and developers. Which technique do you choose and why?

### Key Points (self-grade checklist)
- [ ] Event Storming is ideal for complex domains where no one person has full understanding
- [ ] It's bottom-up (starts from events/facts) rather than top-down, which avoids premature assumptions
- [ ] It brings domain experts and developers together to build shared understanding
- [ ] The workshop format surfaces implicit knowledge that interviews miss
- [ ] The resulting bounded contexts map directly to components

### Red Flags
- Choosing Actor/Actions for a complex domain without justification
- Not considering the team dynamics and knowledge distribution in the choice
- Not explaining why the chosen technique fits the specific constraints

### Reference Answer
Event Storming is the clear choice here. It's designed exactly for this situation: complex domains where understanding is distributed across many people. The workshop format puts domain experts and developers in the same room, using domain events (concrete facts about what happens) as the shared language. It's bottom-up — you start with "what happens in this system?" rather than assumptions about structure, which prevents premature decomposition based on incomplete understanding. The output (aggregates, bounded contexts, pivotal events) maps directly to component boundaries. Actor/Actions works for well-understood domains. Workflow approach works for clear end-to-end processes. Event Storming works for complexity and distributed knowledge.

---

## Q8: Your architecture has a "Notification" component that sends emails, SMS, and push notifications. Three domain teams (Orders, Marketing, Support) each want to add their own notification templates and logic. How do you handle the competing demands on this shared component?

### Key Points (self-grade checklist)
- [ ] This is a component granularity and ownership question — a shared component serving multiple domains creates contention
- [ ] Options: (1) Keep shared but make it a pure infrastructure service with no domain logic, (2) Split into per-domain notification components, (3) Microkernel approach — notification core with domain-specific plug-ins
- [ ] The key question: does notification logic vary by domain (templates, rules, channels) or is it truly generic?
- [ ] If domain-specific logic is leaking in, the component has lost functional cohesion — it's becoming "everything notification-related"
- [ ] Consider Conway's Law: three teams contending on one component = coordination bottleneck

### Red Flags
- Keeping the shared component and hoping coordination will work (it won't with three competing teams)
- Splitting into three copies with no shared infrastructure (duplicating delivery logic)
- Not recognizing this as a cohesion problem

### Reference Answer
The contention signals a cohesion problem: domain-specific notification logic (templates, rules, channel preferences) is mixing with generic delivery infrastructure (SMTP, SMS gateway, push service integration). I'd split along this seam: a shared Notification Infrastructure component that handles delivery mechanics (send via channel X with retry Y), and per-domain notification logic that lives within each domain's component (the Order component decides when and what to notify, then calls the infrastructure). This gives each domain team autonomy over their notification rules while sharing the expensive delivery integration. It's essentially the microkernel pattern applied at the component level.

---

## Q9: You've identified your candidate components and are ready to choose an architectural style. But you realize your "User Profile" component has three conflicting architecture characteristics: it needs high read performance (millions of profile views), high write consistency (profile updates must be immediately visible), and high availability. How does this tension inform your component design?

### Key Points (self-grade checklist)
- [ ] These three characteristics tension directly with CAP theorem — you likely can't fully satisfy all three
- [ ] Consider CQRS (Command Query Responsibility Segregation): split the component into read-optimized and write-optimized sides
- [ ] The read side can be eventually consistent (cached, replicated) for high performance and availability
- [ ] The write side can prioritize consistency (single authoritative store, synchronous confirmation)
- [ ] This might mean the "User Profile" component is actually two components (or two quanta) with different characteristics

### Red Flags
- Treating a single component as the only option without considering internal decomposition
- Not recognizing the CAP theorem tension
- Proposing "just add caching" without acknowledging the consistency trade-off

### Reference Answer
This characteristic conflict suggests the component needs internal decomposition. I'd apply CQRS: split User Profile into a read model (optimized for millions of profile views — heavily cached, replicated across regions, eventually consistent) and a write model (optimized for consistency — single authoritative store, synchronous writes, immediate confirmation to the writer). The read model gets high performance and availability. The write model gets consistency. The trade-off is a brief window where readers see stale data after a write — which for profile views is usually acceptable ("your update will be visible within a few seconds"). This approach turns one impossible component into two tractable ones, each optimized for its primary characteristic.

---
