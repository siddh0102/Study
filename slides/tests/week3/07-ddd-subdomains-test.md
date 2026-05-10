# Test — DDD: Subdomains

> Source: *Domain-Driven Design Distilled* — Vaughn Vernon, Ch. 3
> Questions: 10 scenario-based

---

## Q1: You are an architect at an insurance company. The CTO asks you to prioritize engineering investment across three areas: (1) the underwriting risk engine, (2) the employee onboarding workflow, and (3) the authentication system. How do you classify each and what investment strategy follows?

### Key Points (self-grade checklist)
- [ ] Classifies underwriting as Core Domain (competitive differentiator — how they assess risk IS the business)
- [ ] Classifies employee onboarding as Supporting Subdomain (necessary, custom to their processes, but not differentiating)
- [ ] Classifies authentication as Generic Subdomain (solved problem — use Okta/Auth0)
- [ ] Investment: best engineers and custom build for Core; competent generalists for Supporting; buy/SaaS for Generic
- [ ] Notes that every engineer-hour spent on Generic is an hour NOT spent on Core (opportunity cost)

### Red Flags
- Treating all three equally
- Recommending custom-building authentication
- Not connecting classification to resource allocation

### Reference Answer
Underwriting is Core Domain — it is literally how this company competes. Risk assessment algorithms and pricing models are the competitive advantage; a competitor with access to them would replicate the business. Investment: best engineers, deep domain modeling, custom-built. Employee onboarding is Supporting — necessary but no customer chose this insurer because of great HR workflows. Investment: build an adequate solution with competent generalists. Authentication is Generic — hundreds of companies have solved this. Buy Okta or Auth0 immediately. Every month an engineer spends maintaining custom auth is a month they are not improving underwriting. The opportunity cost is the real expense, not the build cost.

---

## Q2: During a modernization discovery workshop, a team member says: "Our custom invoice generation system is our core domain — we spent 3 years building it!" Challenge or validate this claim. What questions do you ask to determine if it is truly core?

### Key Points (self-grade checklist)
- [ ] Asks: "Does invoice generation differentiate us from competitors? Would customers switch to us because of better invoices?"
- [ ] Asks: "Could we buy a solution off the shelf that would serve this need?"
- [ ] Asks: "Would we lose competitive edge if we outsourced this?"
- [ ] Notes that investment/effort does not determine classification — only competitive differentiation does
- [ ] Likely classifies as Supporting (necessary, no off-the-shelf fit for their specific format, but not why customers choose them)

### Red Flags
- Accepting "we spent 3 years building it" as evidence of core status
- Not applying the differentiation test
- Confusing sunk cost with strategic importance

### Reference Answer
Time invested does not determine domain classification — competitive differentiation does. I would ask: "Do customers choose us over competitors because of our invoicing?" Almost certainly not. "Could we buy invoice generation software?" Probably not off-the-shelf for their specific regulatory requirements, which makes it Supporting (not Generic). "Would outsourcing it to a vendor hurt our market position?" No. This is a Supporting subdomain: necessary, somewhat custom, but not the reason customers buy the product. It deserves a competent solution but not the best engineers or continuous innovation investment. The team's emotional attachment (sunk cost) should not drive strategic classification.

---

## Q3: You are modernizing a legacy mainframe for a bank. The mainframe handles: (a) loan origination and risk scoring, (b) regulatory reporting (Basel III), (c) user authentication, and (d) check image processing. In what order do you migrate these and why?

### Key Points (self-grade checklist)
- [ ] Classifies: (a) Core, (b) Supporting, (c) Generic, (d) Generic/Supporting
- [ ] Migration order: Generic first (quickest ROI, zero competitive loss), then Core (high value, needs care), then Supporting (low urgency)
- [ ] Authentication → replace with Okta/Auth0 immediately (weeks, not months)
- [ ] Check image processing → replace with vendor solution (commodity capability)
- [ ] Loan origination → extract carefully into well-modeled bounded contexts (highest strategic value)
- [ ] Regulatory reporting → migrate when convenient (it works, it does not differentiate)

### Red Flags
- Migrating everything in parallel without prioritization
- Starting with the Core domain before building migration capability on simpler extractions
- Custom-building authentication or check processing

### Reference Answer
Classification drives priority. Authentication is Generic — replace with Okta in weeks, immediate ROI. Check image processing is Generic — vendor solutions (Kofax, etc.) are mature, no competitive value in custom-building. These go first because they are quick wins that reduce mainframe footprint with zero competitive risk. Loan origination is Core Domain — extract it carefully into a well-modeled bounded context. This takes longest but delivers the most strategic value. Put your best engineers here. Regulatory reporting is Supporting — necessary for compliance but not differentiating. Migrate it last because it works and does not create competitive advantage. The sequence: quick wins first to build momentum and free budget, then the strategic extraction.

---

## Q4: A startup CTO asks: "We are building an e-commerce platform. Is everything we build our core domain?" Help them identify their core vs. supporting vs. generic subdomains.

### Key Points (self-grade checklist)
- [ ] Pushes back on "everything is core" — forces them to identify what specifically differentiates them from other e-commerce platforms
- [ ] Asks "what would a competitor need to replicate to steal your customers?"
- [ ] Example classifications: authentication (Generic), payment processing (Generic), product recommendation engine (possibly Core if that is the differentiator), basic CRUD catalog (Supporting)
- [ ] Notes that if they cannot identify their core domain, they do not understand their business well enough
- [ ] Emphasizes that the core domain depends on their specific competitive strategy

### Red Flags
- Accepting that everything is core
- Classifying based on complexity rather than differentiation
- Not pushing the CTO to articulate competitive strategy

### Reference Answer
Not everything is core — that classification dilutes its meaning. I would ask: "What specifically makes a customer choose YOUR platform over Amazon, Shopify, or Etsy?" Maybe it is a unique recommendation algorithm (Core), or a specialized marketplace for artisans (Core: curation and community), or a supply-chain innovation (Core: logistics). Everything else is Supporting or Generic. Payment processing? Generic (use Stripe). Authentication? Generic (use Auth0). Basic inventory CRUD? Supporting. Product catalog? Supporting unless their taxonomy IS the differentiator. If the CTO cannot identify what is specifically core, that is a business strategy problem, not a technology problem. You cannot do DDD without understanding your competitive advantage.

---

## Q5: Your team has classified their "Notification Service" as Generic and wants to replace it with a SaaS vendor (e.g., SendGrid). However, their notification system has complex routing logic that determines which channel (SMS, email, push, in-app) to use based on user preferences and regulatory requirements. Does this change the classification?

### Key Points (self-grade checklist)
- [ ] Distinguishes between email delivery (Generic — solved problem) and notification routing logic (potentially Supporting)
- [ ] The routing/orchestration layer with regulatory rules may be a Supporting subdomain (custom to their business, no off-the-shelf fit)
- [ ] Proposes: buy SendGrid for delivery (Generic), but keep the routing decision logic in-house (Supporting)
- [ ] Notes that classification can apply to sub-capabilities within what appears to be one system
- [ ] Tests: "Could we buy routing logic off the shelf?" If no → not Generic

### Red Flags
- Replacing the entire system (including routing logic) with SendGrid without analyzing the sub-capabilities
- Keeping everything custom because one part is not generic
- Not decomposing the problem into its constituent sub-capabilities

### Reference Answer
This is a case where one apparent "system" contains multiple subdomains at different classification levels. Email/SMS delivery is Generic — SendGrid, Twilio, etc. solve this perfectly. But the routing logic (which channel, when, based on regulatory requirements and user preferences) is likely Supporting — it is custom to this business, no vendor sells exactly their regulatory-aware routing rules, but it is not what customers buy the product for. My recommendation: decompose the system. Buy SendGrid/Twilio for delivery (Generic). Keep the routing/orchestration logic in-house as a lightweight service (Supporting). This gives you vendor efficiency where it applies while preserving necessary custom logic. Not everything within a "notification system" has the same classification.

---

## Q6: During a portfolio assessment of a legacy mainframe, you discover 47 distinct capabilities. The business stakeholders struggle to classify them as Core/Supporting/Generic because "everything we do is important." How do you facilitate this conversation?

### Key Points (self-grade checklist)
- [ ] Reframes "important" vs. "differentiating" — all 47 may be important for the business to function, but only a few create competitive advantage
- [ ] Uses the key question: "If a competitor had this exact capability, would it threaten your market position?"
- [ ] Applies "could we buy this?" as a concrete test — if yes, it is Generic regardless of how "important" it feels
- [ ] Suggests starting by identifying what is clearly Generic (authentication, email, logging) to build classification momentum
- [ ] Notes that typically 10-15% of capabilities are Core, which helps stakeholders narrow their focus

### Red Flags
- Accepting that everything is equally important
- Doing the classification without business stakeholders
- Conflating "complex" or "expensive" with "core"

### Reference Answer
"Important" and "differentiating" are different concepts. I would reframe: "Everything is important for operating the business. But only a few things are the REASON customers choose you over competitors." I start by removing the clearly Generic items: "Do we compete on login security? No — replace with Okta. Do we compete on payroll processing? No — replace with Workday." This quick-win identification builds momentum and demonstrates the framework. Then I apply the differentiator test to remaining items: "If our competitor had this exact capability tomorrow, would we lose customers?" Only the things that pass this test are Core. Typically 10-15% of a portfolio is truly Core. The rest is Supporting (custom but not differentiating) or Generic (buy it). The business justification becomes clear: "We are freeing engineering from commodity work to focus on the 10% that actually creates competitive advantage."

---

## Q7: Your company acquires a competitor. Both companies have their own custom-built CRM systems. Neither is obviously better. A VP wants to "keep both and integrate them." Analyze this through the subdomain lens.

### Key Points (self-grade checklist)
- [ ] Asks whether CRM is Core, Supporting, or Generic for this business
- [ ] For most companies, CRM is a Generic subdomain — Salesforce exists and does it better than both custom systems
- [ ] The "keep both and integrate" approach doubles maintenance cost for a non-differentiating capability
- [ ] Recommends: replace both with a vendor solution (Repurchase R), freeing engineering capacity for Core domain work
- [ ] If CRM IS their core (they are a CRM company), then pick the better one and invest in it

### Red Flags
- Accepting the "keep both" proposal without questioning the subdomain classification
- Assuming custom-built means it must stay custom
- Not quantifying the ongoing maintenance cost of two parallel systems

### Reference Answer
First question: is CRM your Core domain? Are you a CRM company? If not (and most companies are not), CRM is Generic — Salesforce, HubSpot, and others have invested billions solving this problem better than either custom system can. Keeping both doubles maintenance cost for a capability that does not differentiate the combined company. My recommendation: replace both with Salesforce (Repurchase). Migrate data, retrain users, and free the engineering teams from maintaining commodity software. The engineers maintaining two custom CRMs could instead be working on whatever actually differentiates this business. If there is genuinely unique logic in either CRM (custom workflow that IS the competitive advantage), extract only that logic and integrate it with the vendor platform.

---

## Q8: An engineering director argues: "We should refactor our core domain on the mainframe FIRST because it is our competitive advantage." Another says: "Start with the easy generic stuff to build momentum." Who is right, and how do you sequence the modernization?

### Key Points (self-grade checklist)
- [ ] Recommends the "generic first" approach for practical reasons: quickest ROI, builds team capability, zero competitive risk
- [ ] Acknowledges the director's logic (core is most valuable) but notes that core is also most risky and requires proven patterns
- [ ] Proposes the sequence: Generic first (quick wins, weeks), then Core (careful extraction, months), then Supporting (convenience)
- [ ] Notes that extracting generic subdomains reduces mainframe footprint and provides early ROI to fund core work
- [ ] Generic extractions serve as practice runs that build the team's migration skills before tackling the hardest (core) components

### Red Flags
- Starting with core without building capability first
- Only doing generic work and never getting to core
- Not articulating why sequence matters

### Reference Answer
The "generic first" advocate is right about sequencing, even though the director is right about value. Here is why: Generic extractions (replace auth with Okta, replace email with SendGrid) are quick wins — done in weeks, zero competitive risk, immediate cost savings. They also build the team's migration muscles and prove the patterns work. Then you tackle Core — the hardest, highest-value work — with a confident team, proven tooling, and executive trust earned from early wins. If you start with Core, you are tackling the hardest thing first with an inexperienced team, risking public failure that kills the entire program. The generic wins also fund the more expensive core work. Sequence: Generic (weeks, fund + learn), Core (months, careful, strategic), Supporting (whenever convenient).

---

## Q9: A developer on your team says: "If we just identify our core domain and put our best engineers on it, DDD is done." What is missing from this understanding?

### Key Points (self-grade checklist)
- [ ] Notes that subdomain classification is necessary but not sufficient — you also need bounded contexts (solution space)
- [ ] Missing: the mapping from subdomain (problem space) to bounded context (solution space) and then to services
- [ ] Missing: understanding how subdomains relate to each other (context mapping)
- [ ] Missing: investment decisions for ALL subdomains, not just core (what to buy, what to build adequately)
- [ ] Notes that many teams identify core but then build it with no boundaries — creating a new monolith

### Red Flags
- Agreeing that identification alone is sufficient
- Not connecting subdomains to bounded contexts and implementation
- Treating DDD as only a classification exercise

### Reference Answer
Classification is step one — necessary but far from sufficient. What is missing: First, each subdomain needs a corresponding bounded context with clear linguistic boundaries and a defined Ubiquitous Language. Second, you need a context map showing how these contexts relate (who is upstream/downstream, where ACLs are needed). Third, you need investment decisions for ALL subdomains — core gets best engineers, but generic subdomains need vendor selection and supporting subdomains need adequate solutions. Fourth, even the core domain needs good modeling (aggregates, domain events) to capture the competitive logic properly. Without these steps, you end up with great engineers building a new monolith that just happens to be in the "core" area — still tightly coupled, still hard to evolve.

---

## Q10: You are reviewing a modernization proposal where every capability on the mainframe is classified as "Core" or "Supporting" — nothing is Generic. The team says: "We have very specific requirements for everything." How do you push back constructively?

### Key Points (self-grade checklist)
- [ ] Challenges by applying the "could we buy this?" test rigorously to each capability
- [ ] Notes that "specific requirements" often means "we added custom features to a commodity capability" — not that it is inherently non-generic
- [ ] Asks: "If we stripped out the customizations, could a vendor handle the remaining 80%?"
- [ ] Points out that this classification leads to over-investment — trying to custom-build everything is the most expensive path
- [ ] Suggests that typically 10-20% of capabilities are truly non-generic; forces prioritized re-examination

### Red Flags
- Accepting the "nothing is generic" classification
- Not challenging the team's assumptions about uniqueness
- Letting emotional attachment to custom systems drive classification

### Reference Answer
I would challenge this systematically. For each "non-generic" capability, I would ask: "Strip away the customizations — what is the core problem being solved? Authentication? Scheduling? Document storage?" These are solved problems. "Specific requirements" often means "we added custom logic to a commodity solution over 20 years" — the custom logic may be 5% of the system while 95% replicates what vendors do. My test: "Could a vendor handle 80% of this with configuration alone?" If yes, it is Generic with minor customizations (handle those at the integration layer). Typically when teams say "everything is unique," they are confusing implementation specifics with actual uniqueness. The economic reality: custom-building everything is 10x the cost of buying commodities and focusing custom effort where it actually differentiates.

---
