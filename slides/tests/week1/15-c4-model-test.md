# Test — The C4 Model

> Source: [c4model.com](https://c4model.com/) (Simon Brown)
> Questions: 9 scenario-based

---

## Q1: You walk into a meeting with the CTO to discuss a new platform initiative. They ask you to "show me the architecture." You have a C4 model with all four levels. Which diagram do you pull up and why?

### Key Points (self-grade checklist)
- [ ] Selects Level 1 (System Context) for a CTO audience
- [ ] Explains why: CTO cares about what the system does, who uses it, and what it integrates with — not internal implementation
- [ ] Notes that technology choices, data flows, and class details are irrelevant at this level
- [ ] Mentions that the system is shown as one box surrounded by users and external systems
- [ ] Connects to the "audience-aware" principle: match diagram level to viewer

### Red Flags
- Showing a Container or Component diagram to a CTO
- Including technology choices in a strategic discussion
- Not knowing which C4 level maps to which audience

### Reference Answer
I'd show the Level 1 System Context diagram. The CTO cares about strategic questions: what does this system do, who are its users, and what other systems does it depend on or integrate with? The entire platform is one box, surrounded by actors (customers, partners, internal teams) and external systems (payment gateway, regulatory reporting, email service). No technology choices, no internal structure — just the system's place in the broader ecosystem. If they want to zoom in on a specific area, I can drill down to Level 2 (Container), but I'd never start with implementation details in a strategic conversation.

---

## Q2: A new engineer joins your team and says they're confused by the architecture diagrams because "some boxes are whole systems and others are classes, and I can't tell which is which." How do you address this?

### Key Points (self-grade checklist)
- [ ] Identifies the problem as conflating levels of abstraction — exactly what C4 solves
- [ ] Explains the four levels: System Context, Container, Component, Code
- [ ] Uses the Google Maps analogy: country, city, neighborhood, street
- [ ] Emphasizes that each diagram must have a title with its level and a legend
- [ ] Recommends the engineer start with Container (Level 2) for daily onboarding

### Red Flags
- Saying "just read the diagrams more carefully" without providing structure
- Not recognizing this as a systemic documentation problem
- Creating more diagrams without fixing the abstraction confusion

### Reference Answer
This is exactly the problem C4 solves — when diagrams conflate levels of abstraction, nobody knows if a box represents an entire system, a database, or a class. I'd introduce the C4 hierarchy: Level 1 (System Context) shows our system as one box with users and external systems. Level 2 (Container) shows the major deployable parts — APIs, databases, queues. Level 3 (Component) zooms into one container to show its building blocks. Level 4 (Code) is class diagrams, almost always skipped. Think of it like Google Maps zoom levels — you never show streets on a country map. For onboarding, I'd start them with our Level 2 Container diagram, which shows the runtime topology and tech stack decisions. Each diagram is always titled with its level so there's never ambiguity about what a box represents.

---

## Q3: Your team maintains 15 architecture diagrams but they're all outdated because nobody updates them when the system changes. How do you make architecture documentation sustainable?

### Key Points (self-grade checklist)
- [ ] Recommends maintaining only Level 1 and Level 2 diagrams as living documents (they change rarely)
- [ ] Suggests diagrams-as-code (Structurizr DSL, PlantUML) stored in the repo alongside the code
- [ ] Explains that Level 3 (Component) should be generated on demand, not maintained permanently
- [ ] Notes that Level 4 (Code) should never be manually maintained — IDEs generate this
- [ ] Proposes putting diagram updates in the definition of done for architectural changes

### Red Flags
- Suggesting more manual diagrams
- Not recognizing that most diagrams go stale because they're maintained separately from code
- Trying to maintain all four levels permanently

### Reference Answer
The problem is maintaining too many diagrams that change too frequently. C4's guidance is: maintain Level 1 (System Context) and Level 2 (Container) as living documents — these change rarely (new external systems, new containers are infrequent events) and provide outsized onboarding value. Level 3 (Component) is generated on demand during design discussions, not permanently maintained. Level 4 (Code) is never maintained — IDEs generate it. For sustainability, use diagrams-as-code: Structurizr DSL or PlantUML stored in the same repo as the code, reviewed in the same PRs that add new containers or integrations. This means the architecture diagram gets the same review process as code, and it's discoverable right next to what it describes.

---

## Q4: You're drawing a Container diagram (Level 2) for your system. A teammate insists on including the class structure of the API service and the deployment topology (AWS regions, AZs). Why is this wrong and how do you push back?

### Key Points (self-grade checklist)
- [ ] Identifies that class structure belongs at Level 3/4, not Level 2
- [ ] Identifies that deployment topology belongs in a Deployment supplementary diagram, not Level 2
- [ ] Explains the principle: each level has a specific purpose and mixing levels creates the confusion C4 was designed to prevent
- [ ] States what Level 2 SHOULD contain: major deployable/runnable units with technology choices and communication styles
- [ ] References the "What NOT to put" rule: Container level shouldn't include class-level details or deploy specifics

### Red Flags
- Accommodating the request to "just add it" for completeness
- Not knowing what belongs at which level
- Creating one giant diagram that tries to show everything

### Reference Answer
A Container diagram shows the major deployable units — web apps, APIs, databases, queues — and how they communicate. Adding class structure pollutes it with Level 3/4 detail that obscures the runtime topology. Adding AWS regions pollutes it with deployment detail that belongs in a separate Deployment diagram. The whole point of C4 is that each level serves one audience at one zoom level. If we mix them, we're back to the "everything on one diagram" problem that confuses everyone. I'd say: "Great instincts — those are both important, but they're separate diagrams. Let's create a Component diagram for the API's internals and a Deployment diagram for the infrastructure topology. Each diagram stays focused and useful."

---

## Q5: Your organization has 50 microservices. A new VP asks for "one diagram showing the full architecture." How do you handle this request without creating an unreadable mess?

### Key Points (self-grade checklist)
- [ ] Recognizes that 50 services on one diagram would be unreadable
- [ ] Proposes the System Landscape supplementary diagram (zoom out from Level 1) for the enterprise view
- [ ] Suggests grouping services into bounded contexts/domains and showing domains as Level 1 system boxes
- [ ] Offers to drill into any domain with a Level 2 Container diagram on request
- [ ] Explains the layered approach: landscape → context per domain → containers within a domain

### Red Flags
- Drawing all 50 services on one diagram
- Refusing the VP's request without an alternative
- Not knowing about the System Landscape supplementary diagram

### Reference Answer
Fifty services on one diagram would be unreadable and useless. Instead, I'd present a System Landscape diagram — a C4 supplementary view that shows the system-of-systems. I'd group our 50 services into 8-10 domain boundaries (Order, Customer, Catalog, Fulfillment, etc.) and show each domain as a single box at the System Context level, with the relationships between domains clearly labeled. This gives the VP the "full architecture" view they need for strategic planning. For any domain they want to explore further, I can drill into a Container diagram showing the 4-6 services within that domain. The principle is hierarchical zoom — not everything at once.

---

## Q6: A team is designing a new service and wants to communicate its internal structure to other teams for review. They've drawn a diagram showing controllers, services, repositories, and their interactions. Is this the right approach?

### Key Points (self-grade checklist)
- [ ] Identifies this as a Level 3 Component diagram — appropriate for design discussions within/across teams
- [ ] Validates the approach: Level 3 is exactly for "major building blocks inside one container"
- [ ] Notes that components should be logical groupings (not individual classes) — controllers, services, repositories are good examples
- [ ] Reminds that this diagram should reference one specific container from the Level 2 diagram
- [ ] Suggests adding notation rules: name + type + description for each box, labeled arrows with direction and purpose

### Red Flags
- Confusing Component (Level 3) with Code (Level 4)
- Saying this diagram is "too detailed" when it's actually the right level for a design review
- Not noting the distinction between components (groupings) and classes

### Reference Answer
This is exactly right — they're drawing a Level 3 Component diagram, which shows the major building blocks inside one container. Controllers, services, and repositories are good component-level abstractions (each represents a group of related classes, not individual classes). For the review, I'd ensure they follow C4 notation: each box has a name, type, and description (e.g., "Claims Component [Spring Service] — Handles claim submission and adjudication"), and every arrow has a direction and purpose label. This diagram should clearly reference which container from the Level 2 diagram it's zooming into. It's temporary — useful for the design discussion but doesn't need permanent maintenance.

---

## Q7: You've adopted C4 and teams are using Structurizr DSL stored in git. However, different teams use different notation styles — some use colors for different types, others use shapes, and none have legends. How do you standardize?

### Key Points (self-grade checklist)
- [ ] Emphasizes C4's key notation rule: every diagram needs a legend/key
- [ ] Proposes a shared Structurizr workspace or theme that enforces consistent styling
- [ ] Lists the three mandatory notation rules: (1) every box has name + type + description, (2) every line has direction + purpose, (3) every diagram has a legend
- [ ] Notes that C4 is notation-agnostic but consistency within an organization matters
- [ ] Suggests treating the notation standard like a coding standard — documented and reviewed in PRs

### Red Flags
- Being too prescriptive about tool choice (C4 works with any tool)
- Ignoring the legend requirement — this is a hard rule, not a suggestion
- Not acknowledging that without consistency, diagrams lose their communication value

### Reference Answer
C4's three hard rules are: (1) every box has name, type, and description, (2) every line has direction and purpose, (3) every diagram has a legend. If teams violate these, the diagrams lose their value — a box without a type could mean anything. I'd create a shared Structurizr theme/workspace that enforces consistent colors and shapes (e.g., blue for our services, grey for external systems, green for databases), publish a one-page "architecture diagram standard" with examples, and add diagram review to the PR process for any architectural change. The consistency doesn't need to be complex — it just needs to be agreed-upon and followed, so anyone in the organization can read any team's diagrams without a translation guide.

---

## Q8: A junior developer tells you they spent 3 days creating detailed UML class diagrams (Level 4) for an entire service. How do you mentor them on appropriate use of C4 levels?

### Key Points (self-grade checklist)
- [ ] Gently explains that Level 4 (Code) diagrams are almost always skipped in C4
- [ ] Gives the reason: code changes too fast for diagrams to stay current — they'll be outdated in a week
- [ ] Notes that IDEs generate this view on demand, making manual diagrams wasteful
- [ ] Redirects their energy to the more valuable levels (2 and 3)
- [ ] Acknowledges their effort while teaching the principle of sustainable documentation

### Red Flags
- Harshly criticizing the effort without acknowledging the intent
- Not explaining WHY Level 4 is a waste (just saying "don't do it")
- Not redirecting to more valuable documentation activities

### Reference Answer
I appreciate the thoroughness, but I'd mentor them that Level 4 (Code) diagrams are almost always the wrong investment. The reason: code changes with every PR, so these diagrams will be outdated within days. IDEs already generate class diagrams on demand — your IDE shows the same information dynamically and it's always current. The valuable C4 investment is Level 2 (Container — shows how our services, databases, and queues fit together) and Level 3 (Component — shows the major building blocks inside a service for design discussions). I'd redirect their documentation energy to updating our Container diagram or writing an ADR for a recent design decision — both have much longer shelf lives and help more people.

---

## Q9: You're onboarding to a new company that has no architecture diagrams at all. You have limited time and need to create documentation that provides maximum value. What do you create first and how do you sequence the effort?

### Key Points (self-grade checklist)
- [ ] Starts with Level 1 (System Context) — takes 30 minutes, immediately valuable for everyone
- [ ] Then creates Level 2 (Container) for the core system — shows the runtime topology new engineers need most
- [ ] Skips Level 3 and Level 4 initially — they're less urgent and change more frequently
- [ ] Uses diagrams-as-code from day one so diagrams live in the repo
- [ ] Notes these two diagrams serve 90% of the documentation needs (stakeholders, onboarding, design context)

### Red Flags
- Starting with detailed class diagrams or component diagrams
- Creating diagrams in a tool that's disconnected from the codebase
- Trying to document everything at once rather than prioritizing by value

### Reference Answer
Maximum value with minimum effort: start with Level 1 System Context and Level 2 Container — these two diagrams together take maybe 2-3 hours and serve 90% of documentation needs. Level 1 first: draw the system as one box, add users and external systems it integrates with. Takes 30 minutes and immediately answers "what does this system do and what does it talk to?" for any stakeholder. Level 2 next: zoom into the system, show the major deployable parts (APIs, databases, workers, queues) with technology choices and communication patterns. This is the diagram every new engineer needs on day one. Both go into the repo as Structurizr DSL or PlantUML so they're version-controlled and discoverable. Skip Level 3 and 4 entirely until a specific design discussion requires them.

---
