# Test — Build Your Own Trade-Off Analysis

> Source: *Software Architecture: The Hard Parts*, Ch. 15 — "Build Your Own Trade-Off Analysis"
> Questions: 9 scenario-based

---

## Q1: In a design review, an architect presents their recommendation for an event-driven architecture. When asked "what alternatives did you consider?", they say "We looked at REST but events are just better for our use case." What's missing from this analysis, and how would you coach them?

### Key Points (self-grade checklist)
- [ ] Identifies the lack of a structured analysis: no MECE option list, no evaluation criteria, no weighting
- [ ] Notes that "X is just better" without qualifying dimensions is a red flag — nothing is better on all dimensions
- [ ] Coaches the architect to list at least 3 options (MECE), define evaluation criteria, weight by context, and score systematically
- [ ] Points out the missing "why not" rationale for rejected options
- [ ] Emphasizes that at senior levels, the METHOD matters more than the answer — the architect needs to show their reasoning

### Red Flags
- Accepting "events are better" without demanding criteria and trade-offs
- Not recognizing this as a failure of decision process (the conclusion might be correct, but the reasoning is insufficient)
- Coaching only on the answer rather than on the analytical method

### Reference Answer
The recommendation might be correct, but the analysis is insufficient. Two problems: (1) the option list is not MECE — "REST vs events" is binary and probably not exhaustive. What about gRPC, shared database, queue-based point-to-point? (2) There is no evaluation framework — "better" on which dimensions? For which weights? I would coach: "Walk me through a structured analysis. List 3-5 viable options. Define your evaluation criteria — what does this specific context need? Weight them — is latency more important than coupling? Score each option against each criterion. Then show me the trade-offs of your chosen option — what are you giving up?" The goal is not to change their conclusion but to show the reasoning is defensible and documented. An ADR that says "events are better" is useless to future teams; an ADR with a weighted matrix and explicit trade-offs is invaluable.

---

## Q2: Two senior engineers are deadlocked in a debate about whether to use Kafka or RabbitMQ for inter-service messaging. The debate has been going for 3 weeks and both engineers are entrenched. Teams are blocked waiting for a decision. How do you break the deadlock using trade-off analysis?

### Key Points (self-grade checklist)
- [ ] Identifies this as the "Covering Your Assets" anti-pattern — the last responsible moment has passed (teams are blocked)
- [ ] Proposes separating the debate about weights/criteria from the debate about options (the real disagreement may be about priorities, not technologies)
- [ ] Suggests a time-boxed structured analysis: define criteria together, weight together, THEN score options
- [ ] Mentions the reversibility test: if this decision is low-reversibility, invest more time; if high-reversibility, just decide and move on
- [ ] Includes "do nothing / status quo" as an option to force articulation of the cost of delay

### Red Flags
- Taking one side without using a structured process (perpetuating the advocacy-based debate)
- Letting the debate continue indefinitely (teams are blocked — the last responsible moment has passed)
- Not recognizing that the engineers may be disagreeing about weights/priorities rather than technologies

### Reference Answer
After 3 weeks with teams blocked, the last responsible moment has passed — the cost of indecision now exceeds the cost of a suboptimal choice. I would not join the Kafka-vs-RabbitMQ debate. Instead: (1) get both engineers in a room and define the evaluation criteria together: throughput, ordering guarantees, operational complexity, team expertise, cost. (2) Weight the criteria by context — often the real disagreement is here (one person weights throughput at 5, the other weights operational simplicity at 5). Surface this explicitly. (3) Score both options against the agreed criteria. (4) If scores are close (<10% difference), apply the reversibility test: can we migrate between them later? If yes, pick either one and move forward. The principle: at this point, "any decision" beats "no decision." Document the choice in an ADR with the trade-off matrix so it is not re-debated (avoiding Groundhog Day).

---

## Q3: You're presenting an architecture decision to a leadership team. You've done a thorough trade-off analysis with a weighted decision matrix. A VP says: "This is too complex — just tell me what we're doing and why." How do you distill your analysis for this audience without losing rigor?

### Key Points (self-grade checklist)
- [ ] Recognizes that leadership needs a different communication style — business impact, not technical matrices
- [ ] Provides a one-paragraph leadership summary format: decision, rationale (top 2 criteria), trade-off accepted, mitigation
- [ ] Keeps the full analysis available as backup for anyone who wants the details
- [ ] Does NOT oversimplify to the point of losing the trade-off acknowledgment — leadership needs to understand what was given up
- [ ] Adapts communication to audience without being condescending

### Red Flags
- Repeating the full technical analysis ("they just need to understand it better")
- Oversimplifying to "we're doing X because it's best" without any trade-off acknowledgment
- Being frustrated by the feedback rather than adapting communication style

### Reference Answer
The VP is right to ask for brevity — leadership communication requires different density. I would say: "We chose event-driven messaging over synchronous REST for the order pipeline. This supports our growth target — we can handle 3x more orders during peak without proportional infrastructure cost. The trade-off is that order status updates have a 2-5 second delay instead of being instant. We mitigate this with a real-time status polling endpoint for customers who need it. Implementation: 6 weeks, no customer-visible disruption." That is the entire message for leadership. The detailed matrix, the MECE option list, the individual scores — that stays in the ADR for technical reviewers. The principle: adapt the information density and vocabulary to your audience. The full analysis backs up the summary; it does not replace it.

---

## Q4: A new team is choosing between three database options for a new service. They've built a decision matrix but all three options score within 5% of each other. They ask you: "The matrix says they're basically equal — how do we decide?" What do you advise?

### Key Points (self-grade checklist)
- [ ] Explains that close scores mean the quantitative matrix cannot decide — qualitative factors must tip the balance
- [ ] Lists qualitative factors to evaluate: team expertise, migration path, reversibility, vendor relationship, hiring market
- [ ] Suggests the reversibility test: if all options are equally good AND equally easy to switch, just pick one and move forward
- [ ] Warns against "analysis paralysis" — spending more time refining scores will not meaningfully separate close options
- [ ] Proposes a timebox: spend 2 more days on qualitative evaluation, then decide

### Red Flags
- Suggesting they refine their scores or add more criteria until a clear winner emerges (false precision)
- Saying "just pick one randomly" without at least evaluating qualitative factors
- Not recognizing that a close score is meaningful information (the options are genuinely similar for this context)

### Reference Answer
A close score is itself a valuable finding — it means all three options are viable for your quantitative requirements. The matrix has done its job: it eliminated bad options and confirmed these three are all acceptable. Now shift to qualitative factors that resist scoring: (1) Team expertise — which one does your team already know? Learning curve has real cost. (2) Reversibility — which is easiest to migrate away from if the choice proves wrong? (3) Ecosystem — which has better tooling, community support, hiring market? (4) Momentum — is one of these growing in adoption while another is declining? I would timebox this: 2 days of qualitative evaluation, then commit. Do not spend another week trying to separate options that are genuinely equivalent by your quantitative criteria — that is analysis paralysis disguised as rigor.

---

## Q5: You're doing a trade-off analysis for a migration strategy. One option (big-bang cutover) scores highest on the weighted matrix because it has the lowest total cost and shortest timeline. But you have a strong intuitive concern about it. How do you handle the tension between the matrix result and your intuition?

### Key Points (self-grade checklist)
- [ ] Does NOT dismiss the intuition — experienced architects' intuition often encodes risks that are hard to quantify
- [ ] Investigates what the intuition is pointing to: likely unquantified risks (rollback difficulty, blast radius, team stress)
- [ ] Proposes adding criteria or adjusting weights to capture the concern (e.g., "risk/rollback feasibility" was missing from the matrix)
- [ ] Acknowledges that a purely quantitative analysis can have blind spots — Step 6 (qualitative factors) exists for this reason
- [ ] Does NOT override the matrix without articulating why — the articulation is the value

### Red Flags
- Blindly following the matrix result despite strong concerns ("the numbers say so")
- Overriding the matrix with pure intuition without articulating what the intuition is detecting
- Not recognizing that missing criteria often manifest as "intuitive concern"

### Reference Answer
When intuition conflicts with the matrix, it usually means the matrix is missing a criterion. My intuition about big-bang cutover is likely encoding "risk of catastrophic failure" and "rollback difficulty" — which are not captured in cost and timeline. I would first articulate the concern: "Big-bang has the lowest cost IF everything goes right, but if it fails, rollback is near-impossible — the blast radius is total." Then I would add "rollback feasibility" or "blast radius" as an evaluation criterion with appropriate weight. If big-bang scores 1/5 on a risk criterion weighted 4, the total likely changes. The principle: the matrix is a tool that serves your analysis, not a master that dictates the answer. If it produces a result that conflicts with experienced judgment, the response is to improve the matrix (add missing criteria), not to blindly follow it or blindly override it. Articulate the concern, encode it as a criterion, re-evaluate.

---

## Q6: An interviewer asks: "How would you decide between a monolithic and microservices architecture for a new e-commerce platform?" Walk through your structured response.

### Key Points (self-grade checklist)
- [ ] Does NOT immediately answer — first asks clarifying questions to establish context (team size, deployment needs, domain understanding)
- [ ] States evaluation criteria explicitly: scalability, deployability, cost, team autonomy, operational complexity
- [ ] Weights criteria based on the specific context and explains the weighting
- [ ] Evaluates both options (plus at least one more: modular monolith, service-based) against the criteria
- [ ] Makes a recommendation with caveats: "Given X context, I'd choose Y, but if Z changes, I'd reconsider"

### Red Flags
- Immediately saying "microservices" without asking about context
- Not listing evaluation criteria before jumping to a recommendation
- Making an unqualified recommendation without acknowledging trade-offs

### Reference Answer
"Before I recommend, let me understand the context — how many teams? What is the expected scale? How well-understood is the domain?" [After answers:] "I would evaluate four options: monolith, modular monolith, service-based architecture, and microservices. My criteria, weighted for a new e-commerce platform: deployability (5, because we need frequent releases for product experimentation), scalability (4, for peak traffic), cost (4, startup budget is constrained), simplicity (3, for time-to-market). Scoring these: a modular monolith scores well on cost and simplicity but lower on scalability at extreme load. Microservices scores highest on deployability and scalability but lowest on cost and simplicity. Given a 3-team startup with moderate scale, I would recommend a modular monolith — it gives us independent module development without distributed-system operational cost. If we grow to 6+ teams or hit scaling walls, we can extract services from well-defined module boundaries. The key trade-off: we accept a scalability ceiling in exchange for faster delivery today."

---

## Q7: A team completed a trade-off analysis and chose technology X. Six months later, the context changed (traffic 10x higher than predicted, new compliance requirements). A team member says "we chose wrong." How do you handle this, and what role does the original ADR play?

### Key Points (self-grade checklist)
- [ ] Distinguishes between "bad decision at the time" vs "good decision with changed context" — the ADR's documented rationale enables this distinction
- [ ] References the original ADR to verify whether the original context assumptions were reasonable
- [ ] Proposes a new trade-off analysis with the current context (new weights, new criteria) rather than blaming the original decision
- [ ] Discusses the ADR lifecycle: the original ADR gets status "Superseded by ADR-XXX" when a new decision is made
- [ ] Uses this as a teaching moment: this is exactly why ADRs document context and assumptions — to enable valid reassessment

### Red Flags
- Agreeing that it was a "wrong decision" without checking whether the original context justified it
- Not revisiting the decision systematically (just switching to something else based on current frustration)
- Treating the original ADR as a permanent, unchangeable decree

### Reference Answer
First, I would review the original ADR. If it documented that the decision was based on "expected traffic at Y level" and "no compliance requirements beyond Z," then the decision was correct for the original context — it is not a failure, it is a context change. I would frame this constructively: "The decision was right then. Context has changed. Let's run a new analysis." Re-do the trade-off analysis with current reality: traffic is 10x (scalability weight increases), new compliance requirements (add criterion). The original ADR gets status "Superseded" and the new ADR references it: "ADR-023 supersedes ADR-014 because [context changed]." This is exactly why we document decisions with their context and assumptions — without the original ADR, we cannot distinguish "bad decision" from "context change," and we cannot learn from either.

---

## Q8: You notice that in your organization, architecture decisions are consistently driven by whoever argues most passionately — the loudest voice wins. The same decisions get reliably revisited by new joiners who propose different approaches. How would you introduce systematic trade-off analysis to an organization that has never used it?

### Key Points (self-grade checklist)
- [ ] Identifies both the HiPPO problem and the Groundhog Day anti-pattern as symptoms of missing process
- [ ] Proposes introducing trade-off analysis incrementally — start with one high-visibility decision as a pilot
- [ ] Suggests a template/framework that lowers the activation energy (a simple one-page ADR format)
- [ ] Addresses the cultural change: getting buy-in from senior engineers and leadership
- [ ] Recommends making the process lightweight enough to adopt voluntarily, then demonstrating value through early wins

### Red Flags
- Proposing a heavyweight governance process that will be resisted and ignored
- Mandating ADRs for every decision without differentiating significant from trivial
- Not addressing the cultural challenge (process without buy-in is dead on arrival)

### Reference Answer
This organization has two symptoms: HiPPO-driven decisions (loudest voice wins) and Groundhog Day (decisions are re-debated because they are not documented). The fix is introducing a lightweight decision process, but culture change requires a strategy. My approach: (1) Pick one upcoming high-visibility decision and facilitate a trade-off analysis publicly — define criteria, weight them, score options, document the ADR. Make it collaborative and fast (2-hour workshop). (2) When the decision inevitably gets questioned later, reference the ADR: "We decided this in ADR-003. Here's the context. Has it changed?" Demonstrate the value of documentation. (3) Create a simple one-page ADR template and a central location (repo directory). Lower the activation energy. (4) Propose a rule: "decisions that cross team boundaries require an ADR." Start small — do not mandate ADRs for everything. (5) Get leadership sponsorship by showing that documented decisions reduce meeting time and prevent re-debates. The key is showing value through a pilot, not mandating process through decree.

---

## Q9: You're evaluating five options for inter-service communication. A colleague says: "REST and gRPC are basically the same — they're both synchronous RPC. We should combine them into one option in our analysis." Are they right? How does this relate to the MECE principle?

### Key Points (self-grade checklist)
- [ ] Evaluates whether the two options are genuinely overlapping (mutually exclusive criterion of MECE)
- [ ] Argues they ARE separate options: different protocols, performance characteristics, tooling, learning curves, and deployment requirements
- [ ] Distinguishes between "same category" (both are sync RPC) and "same option" (they score differently on criteria)
- [ ] Notes that MECE requires options to be mutually exclusive — you would choose one OR the other, not both (so they are legitimately separate)
- [ ] Discusses when it IS appropriate to consolidate (if two options score identically on all criteria, they are effectively the same choice)

### Red Flags
- Agreeing to combine them without checking if they score differently on evaluation criteria
- Insisting every possible technology variant must be a separate option (too granular)
- Not applying MECE correctly (the principle requires checking both mutual exclusivity and collective exhaustiveness)

### Reference Answer
They are partially right — REST and gRPC are in the same category (synchronous RPC). But MECE's "mutually exclusive" criterion means you would choose one OR the other, not both — which is true. The question is: do they score differently on your evaluation criteria? REST and gRPC differ meaningfully on: performance (gRPC's binary protocol is faster), contract strictness (gRPC enforces protobuf schemas; REST is schema-optional), tooling/ecosystem (REST has broader tooling; gRPC has stronger code generation), and learning curve (REST is universally known; gRPC requires protobuf expertise). If your criteria include performance and contract strictness, they will score differently and deserve to be separate options. If your criteria are only "sync vs async" and "coupling," they collapse into one. The principle: consolidate options only if they are indistinguishable by your evaluation criteria. If they score differently on any weighted criterion, keep them separate.

---
