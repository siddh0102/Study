# Test — Architecture Decision Records (ADRs)

> Source: [Nygard's original post](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions) + [adr.github.io](https://adr.github.io)
> Questions: 9 scenario-based

---

## Q1: A new architect joins your team and proposes reversing a 2-year-old decision to use Kafka for inter-service messaging, replacing it with RabbitMQ. There are no ADRs documenting why Kafka was chosen. How does this situation illustrate the value of ADRs, and how do you handle it?

### Key Points (self-grade checklist)
- [ ] Identifies this as the exact problem ADRs prevent: the new architect is about to "reverse blindly" without knowing the original constraints
- [ ] Explains that the "why" behind Kafka was likely valid (throughput requirements, ordering guarantees, replay capability) but is now invisible
- [ ] Proposes: investigate the original context before deciding, then write ADRs for both the original decision (retroactively) and any new decision
- [ ] Notes that the original team has likely left, making archaeological investigation expensive
- [ ] Uses this as a teaching moment to institute ADRs going forward

### Red Flags
- Agreeing to reverse without investigating the original context
- Refusing to reverse because "it's already done" without evaluating whether constraints changed
- Not using this incident to establish ADR practice

### Reference Answer
This is the canonical ADR failure mode: without a record of why Kafka was chosen, the new architect must either accept it blindly or reverse it blindly — both are harmful. I'd first investigate: interview original team members (if available), check old design docs, look at system characteristics that might explain the choice (throughput needs, ordering requirements, event replay). Then I'd write a retroactive ADR documenting what we've learned about the original decision. If constraints have genuinely changed (e.g., we no longer need replay), we write a new ADR superseding the first one. This incident becomes the argument for institutionalizing ADRs — "this confusion cost us a week; a 30-minute document would have prevented it."

---

## Q2: Your team has started writing ADRs but they average 8 pages each and take days to produce. Nobody reads them. What's gone wrong and how do you fix it?

### Key Points (self-grade checklist)
- [ ] Identifies the problem: ADRs are too long, violating the 1-2 page guideline
- [ ] Explains that ADRs should capture ONE decision in 30 minutes of writing, not describe entire systems
- [ ] Distinguishes ADR from design doc: ADR is a single decision record, not a feature specification
- [ ] Proposes enforcing Nygard's 5-section template (Status, Context, Decision, Consequences)
- [ ] Suggests splitting large ADRs into multiple focused decisions

### Red Flags
- Suggesting the team "just write shorter" without explaining what to cut
- Not distinguishing between ADRs and design docs
- Accepting 8-page ADRs as necessary for "complex decisions"

### Reference Answer
The team is confusing ADRs with design documents. An ADR captures ONE decision in about one page using five short sections: Status, Context, Decision, Consequences. If it takes 8 pages, it's either covering multiple decisions (split it into separate ADRs) or describing the solution in implementation detail (that belongs in a design doc, not an ADR). I'd enforce Nygard's template with a hard constraint: the Context section describes the problem in 3-5 sentences, the Decision section is one declarative statement ("We will..."), and Consequences lists 3-5 bullet points. If an ADR takes more than 30 minutes to write, it's either too broad (split it) or overthought (it doesn't need to convince, just record).

---

## Q3: A developer submits a PR that changes the authentication mechanism from session cookies to JWT. They didn't write an ADR. How do you determine whether this change deserves one, and what do you say in the code review?

### Key Points (self-grade checklist)
- [ ] Applies the "architecturally significant" criteria: hard to reverse, constrains future design, has ripple effects
- [ ] Session-to-JWT migration is clearly architecturally significant: affects all services, changes session management semantics, affects security properties
- [ ] Explains that this fails multiple significance tests: hard to reverse (all services must change), ripple effects across teams, non-obvious trade-offs (stateless auth vs. revocation complexity)
- [ ] Requests the ADR be written and reviewed before the code change is merged
- [ ] Frames it constructively: "The code looks good, but we need to record why we're making this change for future team members"

### Red Flags
- Saying "it's just a code change, no ADR needed"
- Blocking the PR indefinitely without explaining what's needed
- Writing the ADR for them instead of coaching them to write it

### Reference Answer
Changing from session cookies to JWT absolutely deserves an ADR — it hits multiple significance criteria: hard to reverse (every service must change auth validation), constrains future design (can't easily revoke individual tokens without a denylist), has ripple effects (all services need JWT validation, security team must review), and involves non-obvious trade-offs (statelessness benefits vs. revocation complexity). In the code review, I'd say: "This looks solid technically, but I'd like an ADR before we merge — specifically documenting why we're moving to JWT, what alternatives we considered (refresh tokens vs. short-lived tokens, opaque vs. self-contained), and the consequences (how we handle revocation, token size on every request). This decision will affect every engineer who touches auth for years."

---

## Q4: Your team has 47 ADRs in the repository. A new tech lead needs to understand the current architecture quickly. How should they navigate the ADR log efficiently?

### Key Points (self-grade checklist)
- [ ] Recommends filtering by Status: grep for "Accepted" to see currently-active decisions
- [ ] Notes that Superseded and Deprecated ADRs are historical context, not current state
- [ ] Suggests maintaining a lightweight index or table of contents grouped by domain/category
- [ ] Explains that the sequential numbering makes it easy to reference specific ADRs
- [ ] Points out that ADRs are meant to be read when relevant (triggered by a question), not read cover-to-cover

### Red Flags
- Suggesting they read all 47 ADRs sequentially
- Not knowing that Status filtering is the primary navigation mechanism
- Treating ADRs as a documentation format meant to be read start-to-finish

### Reference Answer
Don't read all 47 — filter by status. Run a quick grep for `Status: Accepted` to see the 25-30 currently-active decisions. That's your current architecture in decision form. Superseded and Deprecated ADRs are historical context — valuable when you need to understand why something changed, but not needed for initial orientation. I'd also recommend we maintain a lightweight index file (table of contents with one-line summaries grouped by domain: "Auth," "Data," "Communication," "Infrastructure") so new leads can scan topics and drill into relevant ADRs. The key insight: ADRs are a reference, not a narrative. You consult them when you have a specific question ("why do we use Kafka?" → ADR-012), not by reading them like a book.

---

## Q5: A team decides to change their database from PostgreSQL to MongoDB for a service. They want to edit the original ADR (ADR-003: "Use PostgreSQL for Order Service") to say MongoDB instead. Why is this wrong?

### Key Points (self-grade checklist)
- [ ] Explains the immutability rule: ADRs are never edited after acceptance
- [ ] Gives the reason: editing destroys the historical record of why PostgreSQL was originally chosen
- [ ] Describes the correct process: write a new ADR (e.g., ADR-048), set ADR-003's status to "Superseded by ADR-048"
- [ ] Notes that future engineers need to see the evolution: what changed between 2022 (Postgres) and 2024 (Mongo), and why
- [ ] Compares to git history: you don't force-push to rewrite commit messages

### Red Flags
- Saying "it's fine to edit, we just want current state"
- Not understanding that the historical progression is itself valuable
- Not knowing the Superseded status workflow

### Reference Answer
ADRs are immutable once accepted — this is the single most important rule. If they edit ADR-003, future engineers lose the context of why PostgreSQL was chosen originally and what changed that made MongoDB better. The correct process: write a new ADR-048 ("Migrate Order Service from PostgreSQL to MongoDB"), documenting the new context (e.g., "schema flexibility needed, document model fits better, original relational constraints no longer apply"), set its status to Accepted, then update ADR-003's status to "Superseded by ADR-048." Both remain in the repo. A new engineer can now see the full story: we chose Postgres for reason X, then two years later switched to Mongo because X no longer applied and Y became important.

---

## Q6: Your organization is debating between ADRs, RFCs, and design documents. People are writing long RFCs for simple decisions and short ADRs for complex features. How do you clarify when to use each?

### Key Points (self-grade checklist)
- [ ] Clearly distinguishes: ADR = single decision (1-2 pages), RFC = proposal under discussion (exploratory), Design Doc = full feature/system description (multi-page)
- [ ] Provides the workflow: RFC explores options → consensus reached → key decisions extracted into ADRs → design doc references ADRs
- [ ] Simple, clear decision → ADR directly (no RFC needed)
- [ ] Complex, debatable decision → RFC first, then ADR once resolved
- [ ] Full feature implementation → design doc that cites ADRs for the architectural decisions within it

### Red Flags
- Treating the three formats as interchangeable
- Not providing a clear decision tree for when to use each
- Making the process too heavyweight (requiring all three for every decision)

### Reference Answer
The three formats serve different purposes and aren't interchangeable. ADR: one decision, retrospective or prospective, 1-2 pages, lives forever. Use for clear, scoped decisions ("Use Kafka for inter-service events"). RFC: a proposal under discussion that may evolve, used when you want team input before deciding. Use when there's genuine debate and you need to explore options ("Should we use Kafka, RabbitMQ, or SQS?"). Design doc: describes a full feature or system, multi-page, cites ADRs for decisions within it. The workflow: for simple decisions, go directly to ADR. For complex decisions, write an RFC to explore options, then once consensus is reached, extract the key decisions into ADRs. For feature implementation, write a design doc that references the relevant ADRs.

---

## Q7: A team member argues that writing ADRs is "overhead that slows us down" and they'd rather just code the solution. How do you make the case for ADRs without adding bureaucracy?

### Key Points (self-grade checklist)
- [ ] Reframes the cost: 30 minutes writing now saves hours/days of confusion later
- [ ] Uses the specific scenario: "remember when we spent a week investigating whether to change the message broker because nobody knew why it was chosen?"
- [ ] Emphasizes that only architecturally significant decisions get ADRs — not every code choice
- [ ] Proposes lightweight practice: 5-section template, 30-minute time limit, conversational tone
- [ ] Notes the audience: "written for the engineer who shows up 18 months from now" — that might be you after a context switch

### Red Flags
- Making ADRs mandatory for every decision (creates the bureaucracy they fear)
- Not acknowledging the legitimate concern about overhead
- Arguing from authority ("just do it because I said so")

### Reference Answer
I hear the concern — documentation that nobody reads is pure waste. But ADRs aren't general documentation; they're 30-minute records of decisions that are hard to reverse. The ROI: remember last month when the new engineer spent a week investigating why we use SOAP for the partner API? An ADR would have answered that in 2 minutes. The rules that keep it lightweight: only architecturally significant decisions (hard to reverse, cross-cutting, non-obvious trade-offs), maximum 1-2 pages, conversational tone, 30-minute time limit. If you can't write it in 30 minutes, the decision scope is too broad — split it. The audience isn't your current self; it's the engineer who inherits this system in 18 months when you've moved to a different project.

---

## Q8: You're reviewing an ADR draft that has a great Decision section ("We will use event-driven saga for order processing") but the Context section is empty and the Consequences section just says "this will work well." What feedback do you give?

### Key Points (self-grade checklist)
- [ ] Explains that Context is the most important section — it captures the "why" that's invisible in code
- [ ] Context should describe forces at play (technological, political, resource constraints) WITHOUT prescribing the solution
- [ ] Consequences must list positives, negatives, AND neutral impacts honestly
- [ ] The Decision without Context is useless — future readers won't know why this was the right call
- [ ] Consequences without negatives is dishonest — every architecture decision has downsides

### Red Flags
- Approving the ADR because the Decision section is clear
- Not insisting on honest negative consequences
- Treating Context as optional

### Reference Answer
The Decision section is fine, but the ADR is incomplete without Context and honest Consequences. Context is arguably the most important section — it's the only place that captures WHY this decision was made. What forces drove us here? What alternatives did we consider and reject? What constraints narrowed our options? Without it, a future engineer sees "use sagas" but has no idea if that was chosen because of cloud DB limitations, latency requirements, or team expertise. For Consequences, "this will work well" is not acceptable — every decision has trade-offs. What's the downside? (Compensating actions complexity, eventual consistency visible to users, need for saga state persistence). Honest negative consequences demonstrate engineering maturity and help future engineers evaluate whether those trade-offs still apply.

---

## Q9: Your company has been writing ADRs for 2 years. An ADR from 18 months ago (ADR-007: "Use synchronous REST for all inter-service communication") is causing performance problems as the system has grown. The original constraints (team unfamiliarity with async, no message broker expertise) no longer apply because the team has since built event-driven systems. Walk through how you'd handle this.

### Key Points (self-grade checklist)
- [ ] Writes a new ADR (not editing the old one) proposing the change
- [ ] The new ADR's Context section explains what changed: team now has async expertise, performance requirements evolved
- [ ] References ADR-007 explicitly and explains why its constraints no longer hold
- [ ] Sets ADR-007's status to "Superseded by ADR-XXX"
- [ ] Preserves the history: future engineers can see the progression from sync (team was learning) to async (team is now capable)

### Red Flags
- Editing ADR-007 to say "use async" instead
- Not explaining what changed (just saying "sync is slow")
- Not referencing the original ADR in the new one

### Reference Answer
This is the ADR lifecycle working as designed. I'd write a new ADR-042: "Migrate latency-sensitive inter-service communication from synchronous REST to async events." The Context section would document what changed: "ADR-007 chose synchronous REST because the team lacked async expertise and no message broker existed. Since then, we've built 3 event-driven systems, hired engineers with Kafka experience, and our p95 latency has grown from 200ms to 1.2s due to synchronous call chains." The Decision: "We will introduce async communication via Kafka for cross-service commands where the caller doesn't need an immediate response." Then I'd update ADR-007's status to "Superseded by ADR-042." Both records remain — showing the team's deliberate evolution from sync to async as capabilities matured.

---
