# Test — Choosing the Appropriate Architecture Style: Full Decision Framework

> Source: *Fundamentals of Software Architecture*, Ch. 18 — "Choosing the Appropriate Architecture Style"
> Questions: 10 scenario-based

---

## Q1: A startup with 8 engineers (one team) asks you to recommend an architecture for their new fintech product. They want to "do microservices right from the start" because they expect rapid growth. The domain is not fully understood yet — they've pivoted twice in the last 6 months. What do you advise?

### Key Points (self-grade checklist)
- [ ] Recommends against microservices-first given domain instability and single-team structure
- [ ] Proposes a modular monolith as the safer starting point — well-defined internal module boundaries without distribution cost
- [ ] Applies Conway's Law: one team naturally produces one deployable unit regardless of architectural aspirations
- [ ] Warns about wrong boundaries committed early — microservices split on the wrong seams are expensive to re-compose
- [ ] Acknowledges their growth concern and shows how a modular monolith enables later decomposition

### Red Flags
- Recommending microservices because "they expect growth" without assessing current reality
- Not considering the domain instability (two pivots = boundaries are not known yet)
- Ignoring Conway's Law (8 engineers = one team = one deployment unit is natural)

### Reference Answer
I would advise against microservices-first for three reasons: (1) Domain instability — two pivots mean service boundaries drawn today are likely wrong. Microservices commit you to boundaries that are expensive to change. (2) One team — Conway's Law says your architecture will mirror your org structure. Eight engineers cannot effectively own and operate 8+ independent services with separate CI/CD, monitoring, and on-call. (3) Operational overhead — microservices require distributed tracing, service mesh, container orchestration — operational investment that does not deliver business value for a pre-product-market-fit company. Instead: build a modular monolith with clear internal module boundaries (separate packages, defined interfaces, independent data stores per module). This gives you decomposition readiness — when you hit 20+ engineers, understand your domain, and need independent deployability, you can extract modules into services along proven boundaries. You get 80% of the organizational benefit without the operational tax.

---

## Q2: You're evaluating architecture styles for a system with these top characteristics: scalability (critical), simplicity (important), and cost (important). Using the star-rating approach, walk through your elimination process.

### Key Points (self-grade checklist)
- [ ] Uses the star-rating table to eliminate styles that score poorly on any top-3 characteristic
- [ ] Eliminates Layered (1-star scalability), Microkernel (1-star scalability)
- [ ] Eliminates Microservices (1-star simplicity, 1-star cost) and Space-Based (1-star simplicity, 2-star cost)
- [ ] Identifies Service-Based as the surviving candidate (3-star scalability, 3-star simplicity, 4-star cost)
- [ ] Acknowledges that Event-Driven survives scalability (5-star) but scores poorly on simplicity (2-star) — borderline

### Red Flags
- Not using systematic elimination (jumping straight to a recommendation without checking scores)
- Recommending microservices despite 1-star on both simplicity and cost
- Not acknowledging that the elimination process narrows but does not always produce one clear winner

### Reference Answer
I start by checking each candidate against my three critical characteristics. Elimination: Layered — 1-star scalability, eliminated. Microkernel — 1-star scalability, eliminated. Microservices — 1-star simplicity AND 1-star cost, eliminated (fails two of my three). Space-Based — 1-star simplicity and 2-star cost, eliminated. Remaining candidates: Service-Based (3/3/4 stars on scalability/simplicity/cost) and Event-Driven (5/2/3 stars). Event-Driven is borderline — excellent scalability but only 2-star simplicity. Service-Based is the safest choice: it satisfies all three criteria at moderate-to-good levels. If scalability requirements are extreme (millions of concurrent users), I would accept the simplicity trade-off and choose Event-Driven with additional operational investment. For most cases, Service-Based gives the best balance. I would validate this with a weighted decision matrix to make the final call, especially between these two survivors.

---

## Q3: Your organization has two teams (Team Alpha: 8 full-stack developers, Team Beta: 4 data engineers). Someone proposes decomposing the system into 12 microservices. How do you use Conway's Law to challenge this proposal?

### Key Points (self-grade checklist)
- [ ] States Conway's Law explicitly: architecture will converge toward org structure over time, regardless of design intent
- [ ] Points out the mismatch: 12 microservices for 2 teams means each team owns 6 services — untenable operational burden
- [ ] Proposes an architecture that matches the org: 2-3 coarse-grained services or a modular monolith with 2 modules
- [ ] Explains the Inverse Conway Maneuver as an alternative: if 12 services are truly needed, you also need to propose 6+ teams
- [ ] Notes that an architecture proposal requiring org changes is actually two proposals (technical + organizational)

### Red Flags
- Accepting 12 microservices without questioning the team structure
- Ignoring Conway's Law as "just a theory" rather than a demonstrable force
- Not recognizing that this proposal implicitly requires an organizational restructuring

### Reference Answer
Conway's Law is not optional — your architecture WILL converge toward your communication structure. Two teams cannot sustain 12 microservices. Each person would own 1+ services end-to-end (build, deploy, monitor, on-call). The cognitive load is crushing and the operational overhead unsustainable. My challenge: "This is actually two proposals. The architecture proposal (12 services) requires an org proposal (6+ teams with 2 people each, or 4 teams with 3 each). Are you also proposing to restructure the org?" If not, the viable architecture for 2 teams is: 2-3 coarse-grained services (one per team, maybe one shared), or a modular monolith with well-defined modules that each team owns. If the business truly needs 12 independently deployable components, the conversation must start with hiring and team formation, not with a system design diagram.

---

## Q4: You're joining a brownfield project — a 10-year-old monolithic Java application with 2 million lines of code. The CTO says "we need to move to microservices." The team has never operated distributed systems, the CI/CD pipeline deploys the monolith once per month, and there is no distributed tracing or container infrastructure. What's your assessment?

### Key Points (self-grade checklist)
- [ ] Identifies multiple prerequisites missing for microservices: CI/CD maturity, distributed systems experience, observability, container infrastructure
- [ ] Proposes incremental improvement of the current system before microservices migration
- [ ] Suggests "improve the current style" might be the right answer: modularize the monolith first
- [ ] Mentions the Strangler Fig pattern for eventual, incremental migration rather than big-bang
- [ ] Discusses the brownfield constraint: existing system capabilities limit viable architecture choices

### Red Flags
- Agreeing to move directly to microservices without assessing team and infrastructure readiness
- Proposing a big-bang rewrite to microservices
- Not acknowledging that the team lacks the operational skills for distributed systems

### Reference Answer
The CTO's goal (independent deployability, team autonomy) is valid, but microservices is a destination, not a next step. The team is not ready — no distributed systems experience, monthly deploys, no observability infrastructure. Moving directly to microservices would trade a working (if slow) monolith for a broken distributed system. My recommendation: (1) First 3 months: invest in foundations — CI/CD pipeline (deploy weekly), containerization, basic observability (structured logging, metrics). (2) Months 3-6: modularize the monolith — identify bounded contexts within the codebase, separate into internal modules with clear interfaces and separate data stores. This gives independent development without distribution cost. (3) Months 6-12: extract the first service (Strangler Fig pattern) — pick the most independently deployable module, extract it, prove the operational model works. (4) Continue incremental extraction based on proven capability. The principle: match architectural ambition to organizational capability. Improve iteratively rather than leaping to a target state you cannot operate.

---

## Q5: An interviewer asks: "You've chosen a service-based architecture. Present your choice using a structured defense." Demonstrate the 5-part defense.

### Key Points (self-grade checklist)
- [ ] Names the style explicitly ("We chose service-based architecture")
- [ ] States the top 3-5 driving characteristics with rationale
- [ ] References the decision matrix or star-rating scores that support the choice
- [ ] Names the specific trade-offs accepted (what you are giving up)
- [ ] States concrete mitigations for the trade-offs

### Red Flags
- Presenting without naming trade-offs (every choice has downsides — hiding them signals lack of rigor)
- Not connecting the choice to specific characteristics (just saying "it felt right")
- Missing mitigations (acknowledging trade-offs without saying how you manage them)

### Reference Answer
"(1) We chose a service-based architecture for our logistics platform. (2) Our top driving characteristics are: deployability (weight 5 — we need weekly releases per team), fault tolerance (weight 4 — one module failing should not crash the system), and cost (weight 4 — we have 3 teams and moderate budget). (3) Service-based scores 4, 4, and 4 on these — compared to microservices which scores 5, 5, 1, and layered which scores 1, 1, 5. Service-based consistently scores above threshold without catastrophic weakness on any dimension. (4) The trade-offs: we sacrifice extreme scalability (3-star vs microservices' 5-star) and extreme fault isolation. We also have moderate coupling between services within a domain. (5) We mitigate: scalability limits are addressed by a caching layer on our hottest read paths; fault tolerance gaps are addressed by circuit breakers between services and graceful degradation patterns. If we outgrow this, the service boundaries are clean enough to decompose further."

---

## Q6: Two architects disagree: one says "start with the simplest architecture that could work" (monolith-first), the other says "architect for where you'll be in 3 years" (microservices-first). How do you frame this debate productively?

### Key Points (self-grade checklist)
- [ ] Acknowledges both positions have merit and identifies the conditions under which each is correct
- [ ] Explains the monolith-first argument: defer distribution until domain boundaries are proven; easier to decompose later than re-compose
- [ ] Explains the microservices-first argument: if you KNOW you need independent scale and the domain is well-understood, paying the cost upfront avoids painful migration
- [ ] Provides the decisive factor: domain understanding and team experience — if both are high, microservices-first is defensible
- [ ] References the "modular monolith" compromise that gives decomposition readiness without distribution cost

### Red Flags
- Taking one side absolutely without acknowledging when the other is correct
- Not identifying the decisive factors that determine which approach wins
- Treating this as a religious debate rather than a context-dependent decision

### Reference Answer
Both are right — in different contexts. The decisive factors are domain understanding and team experience. Monolith-first wins when: the domain is poorly understood (wrong boundaries are expensive to fix in microservices), the team is inexperienced with distributed systems (operational learning curve is measured in production incidents), or speed to market dominates all other concerns. Microservices-first wins when: the domain is well-understood with clear, stable bounded contexts, the team has proven distributed-systems experience, and independent deployability is a day-1 requirement (multiple teams needing independent release cycles). The compromise that often satisfies both: modular monolith with strict internal boundaries — you architect internal module boundaries AS IF they were services (clear APIs, separate data), but deploy as one unit. This proves boundaries before committing to distribution cost. If the domain is unstable or the team is learning, monolith-first is almost always safer.

---

## Q7: You've selected an event-driven architecture for a trading platform (scalability and performance are top priorities). A month into implementation, the team reports that debugging is extremely difficult — events flow through the system but nobody can trace a single transaction end-to-end. What went wrong in the style selection process?

### Key Points (self-grade checklist)
- [ ] Identifies that the evaluation likely scored event-driven highly on scalability/performance but did not adequately weight testability or operability
- [ ] Points to the star-rating table: event-driven scores 2-star on testability — this was a known trade-off that should have been addressed upfront
- [ ] Discusses what was missed in Step 6 (qualitative factors): team experience with event-driven debugging, observability tooling readiness
- [ ] Proposes retroactive mitigation: distributed tracing (OpenTelemetry), correlation IDs, event replay tools
- [ ] Notes that the style choice may still be correct — the problem is missing mitigation, not necessarily wrong style

### Red Flags
- Suggesting the team should switch architectures (the debugging problem is solvable without changing styles)
- Not connecting this to the decision framework (what step was missed or underweighted?)
- Blaming the team for "not being good enough" rather than recognizing a process gap

### Reference Answer
The style selection process missed a critical step. Event-driven scores 5-star on scalability and performance (which drove the selection) but only 2-star on testability. This trade-off was either unweighted or accepted without a mitigation plan — which is the process failure. The style may still be correct for a trading platform, but the decision should have included: "We accept low testability/debuggability and mitigate with: (1) distributed tracing via OpenTelemetry with correlation IDs on every event, (2) event replay capability for debugging specific flows, (3) a dead-letter queue dashboard for failed events, (4) team training on event-driven debugging before go-live." The lesson: trade-off analysis is not complete when you select a style — it is complete when every accepted weakness has a named mitigation. Step 5 of the framework (accept trade-offs) must always pair with Step 5b (mitigate the downsides).

---

## Q8: You're advising on architecture for a system that must process real-time stock trades (extreme latency sensitivity — sub-millisecond), while also serving a back-office dashboard (moderate latency — seconds are fine). One system or two? How do you use the framework to decide?

### Key Points (self-grade checklist)
- [ ] Recognizes the fundamentally different characteristic profiles: trading path needs extreme performance; dashboard needs simplicity and moderate cost
- [ ] Proposes different architectural styles for different parts of the system (not one style for everything)
- [ ] Identifies Space-Based architecture for the trading path (5-star performance) and Service-Based or Layered for the dashboard
- [ ] Applies the decision criteria framework to each part independently rather than forcing one answer
- [ ] Discusses the integration boundary between the two parts (event feed from trading engine to dashboard)

### Red Flags
- Forcing one architecture style for both fundamentally different workloads
- Not recognizing that "one system, one style" is a false constraint
- Choosing Space-Based for everything (overkill for the dashboard, 1-star simplicity)

### Reference Answer
These are two workloads with incompatible driving characteristics — applying one architecture style to both creates a mismatch somewhere. For the trading engine: top characteristics are performance (5) and latency (<1ms). Space-Based architecture is the only style that scores 5-star on both performance and scalability at this extreme. For the back-office dashboard: top characteristics are simplicity (4), cost (4), and moderate performance. A service-based or even layered architecture suffices — sub-second response time is trivial for modern systems. The integration: the trading engine publishes trade events to a stream (Kafka); the dashboard consumes this stream for near-real-time updates (seconds of lag is fine). Each part uses the style optimized for its characteristics. The principle: complex systems often need multiple architectural styles for different subsystems. The framework is applied per-subsystem, not globally.

---

## Q9: A colleague says: "We should use microservices because Netflix uses microservices and they handle massive scale." How do you respond to this reasoning, and what framework would you use to redirect the conversation?

### Key Points (self-grade checklist)
- [ ] Identifies this as "resume-driven architecture" or appeal to authority rather than context-driven analysis
- [ ] Explains why Netflix's context is different: 2000+ engineers, decade of distributed-systems expertise, purpose-built tooling, enormous scale
- [ ] Redirects to the six decision criteria: what are YOUR domain needs, YOUR team's skills, YOUR organizational constraints?
- [ ] Frames the correct reasoning: start from your context and evaluate options, not start from someone else's solution
- [ ] Acknowledges that Netflix's choice WAS correct for Netflix's context — the logic error is assuming context transfers

### Red Flags
- Dismissing Netflix's approach entirely ("microservices never work")
- Accepting the argument ("if it works for Netflix, it'll work for us")
- Being condescending instead of redirecting to a productive framework

### Reference Answer
Netflix's choice was correct for Netflix — 2000+ engineers, massive scale, decade of operational tooling investment, hundreds of independent teams needing independent deployment. The logic error is assuming their context transfers to ours. I would redirect: "Instead of asking 'what does Netflix use?', let's ask 'what does OUR system need?' Walk through the six criteria: (1) Our domain — is it as complex as Netflix's? (2) Our characteristics — do we need their level of independent deployability? (3) Our data architecture — do we need polyglot persistence? (4) Our org — do we have enough teams to own independent services? (5) Our process — can we deploy independently today? (6) Our team's knowledge — have we operated distributed systems before?" Usually, this exercise reveals that the organization's actual context suggests a different (often simpler) style. The principle: architecture decisions must be derived from YOUR context, not copied from admired companies.

---

## Q10: After your architecture review, you recommend a service-based architecture. A principal engineer pushes back: "Service-based is a compromise — it's not as scalable as microservices and not as simple as a monolith. Why choose the middle ground?" How do you defend the choice?

### Key Points (self-grade checklist)
- [ ] Reframes "middle ground" as "optimal balance" — it satisfies all top characteristics at acceptable levels without catastrophic weakness on any dimension
- [ ] References the weighted decision matrix: service-based won because it scored highest OVERALL, not on any single criterion
- [ ] Explains that extremes (monolith, microservices) excel on one axis but fail on others — for THIS context, balance matters more than extremity
- [ ] Points to specific trade-offs of the extremes: monolith's 1-star deployability is unacceptable; microservices' 1-star cost is unacceptable
- [ ] Offers the "mitigate the ceiling" argument: service-based's scalability ceiling can be addressed with targeted caching/optimization

### Red Flags
- Accepting the criticism and switching recommendations under pressure
- Not having a clear articulation of why balance is the correct strategy for this context
- Being unable to explain what makes the extremes wrong for this specific situation

### Reference Answer
"Compromise" implies settling; I would reframe it as "optimized for our constraints." The extremes fail for us: monolith gives us 5-star simplicity and cost but 1-star deployability — we need weekly releases per team, which a monolith cannot support with our 4 teams. Microservices gives us 5-star deployability and scalability but 1-star cost and operational complexity — we have 4 teams, not 40, and cannot afford the operational overhead. Service-based gives us 4-star on deployability, 4-star on fault tolerance, and 4-star on cost — no catastrophic score on any dimension our context requires. The scalability ceiling (3-star) is mitigated with a caching layer on our hot path. The principle: optimizing for peak performance on one axis while accepting a catastrophic score on another is only valid when that one axis is overwhelmingly more important than all others. For our balanced set of requirements, balanced performance is the correct strategy.

---
