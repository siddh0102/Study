# Test — Architecture Decision Anti-Patterns

> Source: *Fundamentals of Software Architecture*, Ch. 19 — "Architecture Decisions"
> Questions: 9 scenario-based

---

## Q1: Your architecture team has been "evaluating" database options for 5 weeks. Three POCs have been completed, two consultants have given presentations, and the team still says "we need more data." Meanwhile, two feature teams are blocked and have started making their own ad-hoc database choices. Which anti-pattern is this, and how do you break the cycle?

### Key Points (self-grade checklist)
- [ ] Identifies this as the "Covering Your Assets" anti-pattern — fear of committing to a decision
- [ ] Notes that the last responsible moment has long passed (teams are blocked AND making implicit decisions)
- [ ] Proposes applying the reversibility test: how hard is it to switch databases later? If moderate, just decide now
- [ ] Recommends time-boxing: "We decide by Friday with the information we have"
- [ ] Addresses the implicit decisions: the ad-hoc choices ARE the decision now — worse than any planned choice because they are uncoordinated

### Red Flags
- Suggesting "one more POC" or additional research
- Not recognizing that teams being blocked means the cost of indecision exceeds the cost of a wrong decision
- Not addressing the ad-hoc decisions already being made (the worst outcome is uncoordinated implicit architecture)

### Reference Answer
This is textbook Covering Your Assets — the team is optimizing for "never being wrong" over "delivering value." Five weeks with teams blocked means the cost of indecision has far exceeded the cost of a suboptimal choice. Worse: the two feature teams making their own choices means the decision is being made anyway — just chaotically and without coordination. My intervention: (1) Acknowledge that after 3 POCs and 2 consultants, we have enough information. The question "do we have enough data?" will never answer "yes" if the fear is being wrong. (2) Apply the reversibility test: if the database choice is wrong, how painful is migration? If moderate (months, not years), the risk of choosing today is bounded. (3) Time-box: "We decide by end of day Friday. The framework is: criteria A, B, C weighted by context X. Score the options. Recommend." (4) Immediately address the ad-hoc choices — either align them with the decision or plan a consolidation. Document the decision in an ADR and move forward.

---

## Q2: You join a new company as a staff architect. In your first month, you propose using event-driven communication for a new service integration. A tech lead says: "We decided to use REST everywhere last year." You ask for the rationale document. Nobody can produce one. Three different people give three different explanations for why the decision was made. What anti-pattern(s) are you observing, and what do you do?

### Key Points (self-grade checklist)
- [ ] Identifies Email-Driven Architecture (decision exists but was never formally recorded) and possibly Groundhog Day (it may have been re-debated multiple times)
- [ ] Notes the symptoms: no canonical record, conflicting memories, inability to evaluate whether context has changed
- [ ] Does NOT immediately push to override the decision — first establishes whether the decision was reasonable for its context
- [ ] Proposes writing a retroactive ADR that captures what people remember and the current understanding
- [ ] Uses this as an opportunity to establish an ADR process for future decisions

### Red Flags
- Ignoring the existing decision and pushing your own preference (undermines team trust)
- Accepting "we already decided REST everywhere" without being able to understand the rationale
- Being confrontational about the missing documentation rather than constructive

### Reference Answer
I am observing Email-Driven Architecture — a decision was made (probably in a meeting or Slack thread) but never formalized. The result: three people have three different recollections, nobody can explain the rationale, and a new team member (me) cannot evaluate whether it still applies. My approach: (1) Do NOT override the decision yet. (2) Facilitate a 30-minute session: "Let's reconstruct the decision. What was the context? What were the options considered? What drove the choice?" Write a retroactive ADR capturing this. (3) Evaluate: has the context changed since then? If the rationale was "we have one team and REST is simplest," and now we have 5 teams with different scalability needs, the context HAS changed and a reassessment is warranted. (4) Use this as the catalyst to establish ADR practice: "Going forward, every architecturally significant decision gets an ADR in the repo." The principle: the documentation gap is not just annoying — it makes it impossible to know when a decision should be revisited.

---

## Q3: Every quarter, a new senior engineer joins your team and proposes switching from PostgreSQL to MongoDB. Each time, a 3-meeting debate ensues, the same arguments are made, and the team decides to stay with PostgreSQL. This has happened 4 times. How do you break this cycle?

### Key Points (self-grade checklist)
- [ ] Identifies this as the Groundhog Day anti-pattern — the same decision revisited repeatedly because it is not documented
- [ ] Proposes writing an ADR that captures the decision, the rationale, the alternatives considered (including MongoDB), and the "why not" reasoning
- [ ] Explains that new joiners re-open settled decisions because they lack context — the ADR provides this
- [ ] Shows how to use the ADR when the topic resurfaces: "This was decided in ADR-007. Has the context changed? If not, the decision stands."
- [ ] Calculates the cost: 4 occurrences x 3 meetings x 5 people x 1 hour = 60 person-hours wasted on re-debating

### Red Flags
- Blaming new engineers for "not knowing the history" (it's the team's responsibility to document decisions)
- Proposing to just "tell people no" without providing accessible documentation of the rationale
- Not recognizing this as a systematic process failure

### Reference Answer
This is Groundhog Day — 60+ person-hours wasted because the decision has no durable record. The fix: write ADR-007 titled "Use PostgreSQL as primary datastore." Content: Context (our workload is relational, ACID is required for financial data, team has deep PostgreSQL expertise), Decision (PostgreSQL), Alternatives Considered (MongoDB — rejected because: our data is highly relational, document model would require denormalization that fights our consistency requirements, team has no MongoDB operational experience). Store it in the repo where every new engineer can find it during onboarding. When the fifth new senior engineer proposes MongoDB: "Great instinct to question assumptions. Here is ADR-007 which documents this decision and the rationale. Read it and let me know: has any of the context changed? If the data model has shifted toward document patterns, or we have hired MongoDB expertise, let's reassess. If not, the decision stands." This reframes the conversation from "let's re-debate" to "let's check if circumstances warrant a change."

---

## Q4: You're in a Slack channel where two architects just agreed on a major decision: the new checkout service will use event sourcing for its persistence model. The Slack thread has 47 messages of discussion and the conclusion is buried in message #42. What's at risk, and what do you do within the next 48 hours?

### Key Points (self-grade checklist)
- [ ] Identifies this as Email-Driven Architecture (decision made in an ephemeral medium, not formalized)
- [ ] Describes the risks: decision is invisible to anyone not in the thread, unfindable in 3 months, no structured rationale recorded
- [ ] Proposes the 48-hour ADR rule: decisions made in any medium must be formalized in an ADR within 48 hours
- [ ] Acts immediately: volunteers to write the ADR or asks one of the decision-makers to do so
- [ ] Notes that Slack is an appropriate DISCUSSION medium but not a DECISION RECORD medium

### Red Flags
- Doing nothing ("they agreed, it's done")
- Suggesting the Slack thread IS the documentation ("just bookmark it")
- Not recognizing that event sourcing is architecturally significant (hard to reverse, affects structure, has non-obvious trade-offs)

### Reference Answer
This is high-risk: an architecturally significant decision (event sourcing is hard to reverse, affects persistence layer fundamentally, has operational implications the team may not fully understand) exists only in a Slack thread that will be buried by tomorrow. Within 48 hours, I would: (1) Reply in the thread: "This is a significant architecture decision. Can one of you write an ADR capturing the rationale, alternatives considered, and expected trade-offs? I'd suggest using our ADR template in /docs/architecture/decisions/." (2) If they are busy, volunteer to draft it myself based on the Slack discussion and have them review. The ADR must capture: why event sourcing (the rationale from the 47 messages), what alternatives were considered (traditional CRUD? CQRS without event sourcing?), and the trade-offs accepted (event store complexity, replay performance, eventual consistency). Without this ADR: in 6 months, someone will ask "why did we use event sourcing?" and the answer will be lost. The principle: Slack can be the discussion venue, but the ADR repo is the decision record.

---

## Q5: A product manager asks you to make a decision about the authentication architecture for a new service. You have limited information — the security team hasn't finalized their requirements, and the deployment environment isn't confirmed yet. The service launches in 8 weeks. How do you apply the "last responsible moment" principle?

### Key Points (self-grade checklist)
- [ ] Identifies what information is missing (security requirements, deployment environment) and when it will be available
- [ ] Evaluates whether teams are blocked on this decision right now
- [ ] Determines the last responsible moment: when does not deciding become costlier than deciding with imperfect info?
- [ ] Proposes interim actions: design for pluggable auth (abstract the interface), decide the implementation later
- [ ] Distinguishes between the architectural decision (auth interface design — decide now) and the implementation decision (OAuth vs SAML vs custom — can wait)

### Red Flags
- Deciding immediately with no information ("just use OAuth2")
- Waiting until all information is perfect (might never happen — CYA anti-pattern)
- Not considering whether the decision can be decomposed into parts with different urgency levels

### Reference Answer
Apply the last responsible moment by decomposing the decision. The architectural decision (how auth integrates with the service) can and should be made now — design an authentication interface/abstraction layer that the service codes against. This unblocks development. The implementation decision (which auth provider/protocol) can wait until security requirements are finalized — as long as we abstract the interface, swapping implementations is low-cost. My signals for the last responsible moment on the implementation: (1) Is the dev team blocked? Not yet — they can code against the interface. (2) When will security finalize? If week 4, I would decide at week 5 (leaving 3 weeks for implementation). (3) What is the reversal cost? Behind an interface, switching auth implementations is moderate (days, not months). Decision: define the auth interface now (ADR-X), defer the provider selection to week 5 (track as pending decision), alert if security requirements slip past week 4. This satisfies both "don't decide prematurely" and "don't block progress."

---

## Q6: You're coaching a new architect who asks: "Should every technical decision get an ADR? That seems like a lot of overhead." How do you explain the threshold for architecturally significant decisions?

### Key Points (self-grade checklist)
- [ ] Provides clear criteria for "architecturally significant": hard to reverse, affects structure, crosses team boundaries, has non-obvious trade-offs, constrains future choices, expensive to get wrong
- [ ] Gives concrete examples of what IS significant (database engine, service boundary, communication pattern) and what IS NOT (logging library, variable naming, code formatting)
- [ ] Explains the cost of over-documenting (ceremony fatigue) and under-documenting (lost decisions, Groundhog Day)
- [ ] Proposes the reversibility test as the quickest filter: "Can you change this in an afternoon? No ADR needed. Would changing it take weeks+? ADR required."
- [ ] Frames ADRs as time-savers, not overhead: they prevent re-debates and give future teams context

### Red Flags
- Saying "yes, document everything" (creates ceremony fatigue and devalues the practice)
- Saying "only document the really big decisions" without providing criteria for what "really big" means
- Not acknowledging that the threshold is a judgment call with reasonable disagreement

### Reference Answer
Not every decision needs an ADR — that would create ceremony fatigue and people would stop doing it. A decision is architecturally significant when it meets any of these criteria: (1) Hard to reverse — changing it later costs weeks or months (database engine, cloud provider). (2) Affects structure — changes the deployment topology or component relationships (adding a service boundary, choosing sync vs async). (3) Crosses team boundaries — multiple teams must implement against it (shared API contract, event schema). (4) Has non-obvious trade-offs — the choice is not self-evident and future teams will ask "why?" (choosing eventual consistency over strong). The quickest filter: the reversibility test. Choosing a logging library? Change it in a day — no ADR. Choosing the database engine? Migration costs months — ADR required. Variable naming conventions? Team convention, no ADR. Service communication pattern? Affects every integration — ADR required. Keep the ceremony proportional to the stakes.

---

## Q7: A distributed team (3 time zones) struggles with architecture decisions. Decisions get made in meetings that only some people attend. Others learn about decisions weeks later via code reviews and disagree. Resentment is building. How do you fix the communication process?

### Key Points (self-grade checklist)
- [ ] Identifies this as a variant of Email-Driven Architecture combined with inadequate communication to affected parties
- [ ] Proposes asynchronous decision-making as the default for distributed teams (written proposals, async review, time-boxed comment period)
- [ ] Recommends ADRs as the canonical decision record with a notification mechanism (PR to architecture decisions directory, Slack announcement)
- [ ] Discusses the "decision announcement" pattern: different audiences need different communication (developers: ADR in repo; adjacent teams: targeted notification)
- [ ] Addresses the resentment: acknowledge that past exclusion was the process failure, not the people's failure

### Red Flags
- Proposing "just include everyone in every meeting" (impossible across 3 time zones)
- Not addressing the notification/communication gap (writing ADRs is not enough if people do not know they exist)
- Ignoring the team dynamics problem (resentment needs acknowledgment before process changes will be accepted)

### Reference Answer
Synchronous meetings as the primary decision venue fail for distributed teams — whoever is in the room makes the decision, and everyone else feels excluded. The fix is async-first decision making: (1) Proposal: The architect writes a decision proposal (draft ADR) as a pull request to the architecture decisions directory. The PR includes context, options, recommendation, and trade-offs. (2) Review period: All stakeholders have 3 business days to comment asynchronously (across all time zones). Substantive objections must be addressed before merge. (3) Decision: After the review period, the architect makes the final call (documented in the ADR) incorporating feedback. (4) Notification: When the ADR merges, an automated announcement goes to #architecture channel with a one-paragraph summary and link. Targeted messages go to specifically affected teams. The key principle: separate the discussion (async, inclusive) from the decision record (ADR in repo) from the communication (targeted notifications). Meetings are optional for real-time discussion, not required for decision authority.

---

## Q8: You notice that your team's existing ADRs are "write-only" — they are written once and never referenced again. Decisions documented 12 months ago may no longer be valid but nobody checks. How do you make ADRs a living practice rather than dead documentation?

### Key Points (self-grade checklist)
- [ ] Identifies the gap: ADRs without a review lifecycle become stale — they give false confidence that old decisions are still valid
- [ ] Proposes periodic ADR review: quarterly check of existing ADRs against current context
- [ ] Recommends linking ADRs to code: reference ADR numbers in code comments, README files, and architecture diagrams
- [ ] Suggests triggers for revisiting: when context assumptions change (team size changes, traffic grows, technology landscapes shift)
- [ ] Discusses the ADR lifecycle: Proposed → Accepted → Superseded/Deprecated — the status field should be actively maintained

### Red Flags
- Accepting "write-only" ADRs as sufficient ("at least we have documentation")
- Proposing such heavyweight review processes that teams stop writing ADRs entirely
- Not providing concrete triggers for when an ADR should be revisited

### Reference Answer
Write-only ADRs are better than no ADRs (they prevent Groundhog Day), but they fail to prevent stale decisions from governing a system whose context has changed. Making ADRs living requires: (1) Lifecycle status: every ADR has a status (Proposed, Accepted, Superseded, Deprecated). Superseded ADRs link to their replacement. (2) Periodic review: quarterly, scan ADRs older than 6 months. For each: "Has the context assumption changed?" If yes, mark for reassessment. (3) Triggers: certain events should prompt ADR review — major team changes (Conway's Law assumptions may be invalid), traffic milestones (scalability assumptions may be invalid), technology EOL (platform assumptions invalid). (4) Code linkage: reference ADRs in code (`// See ADR-014 for why we chose event sourcing here`). When developers touch that code, they encounter the ADR naturally. (5) Lightweight: this should take 30 minutes quarterly, not a full-day ceremony. The goal is catching the 2-3 ADRs whose assumptions are now invalid, not auditing every one in detail.

---

## Q9: An interviewer asks: "Tell me about a time you had to make an architecture decision with incomplete information. How did you approach it?" Walk through a structured answer that demonstrates mastery of the decision anti-patterns and the last responsible moment principle.

### Key Points (self-grade checklist)
- [ ] Demonstrates awareness of the CYA anti-pattern (did not over-research) and explains why waiting was inappropriate
- [ ] Shows application of the last responsible moment: identifies what made THIS the moment to decide
- [ ] Describes using the 3-option rule to ensure adequate exploration without paralysis
- [ ] Mentions documenting the decision with its assumptions (so it can be revisited if assumptions prove wrong)
- [ ] Includes monitoring / revisitation plan: "I would revisit if assumption X proves wrong"

### Red Flags
- Describing making a snap decision with no analysis (opposite extreme of CYA but still poor process)
- Describing endless analysis that was eventually forced to a conclusion by a deadline (this IS the CYA pattern)
- Not mentioning documentation of the decision and its assumptions

### Reference Answer
"We were choosing the communication pattern between our Order and Inventory services during a platform migration. I had incomplete information: we didn't yet know our peak traffic volume (load testing was 2 weeks away) and the team was split on sync vs async. My approach: (1) I recognized we were at the last responsible moment — the feature team was 3 days from needing to write integration code. Waiting 2 more weeks for load test data would block them. (2) I applied the 3-option rule: sync REST, async queue, async topic. (3) I evaluated against known criteria: decoupling (we needed independent deployment), error handling (inventory failures should not crash orders), team expertise (team knew REST, was learning async). (4) I chose async queue — strongest on decoupling and error isolation, acceptable learning curve. (5) I documented the decision with explicit assumptions: 'Assuming peak traffic < 10K RPS. If load testing reveals > 50K RPS, revisit for topic-based fan-out.' (6) Load testing later confirmed <10K, validating the choice. The key: I decided with 70% confidence rather than waiting for 95%, documented my assumptions, and defined the trigger for revisitation."

---
