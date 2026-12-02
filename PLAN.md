# PEARLS | SHORTAGESIGNAL

## Drug Shortage Intelligence

### Product Definition, Architecture & Build Plan — Version 2.0

Status: Proposed Master Plan
Product: Pearls | ShortageSignal
Brand: Pearls
Product Line: ShortageSignal
Category: Drug Shortage Intelligence
Version 1 Scope: Public drug-shortage intelligence
Platform: ChatGPT and Claude through MCP
Build Status: Planning — implementation begins only after approval

---

## 1. PRODUCT VISION

Pearls is a pharmaceutical intelligence product designed to make complex, fragmented, and frequently changing pharmaceutical information easier to find, understand, and interpret.

ShortageSignal is the first Pearls product.

It focuses exclusively on drug-shortage intelligence, helping users identify shortage records, understand reported status, examine affected drug presentations, and recognize meaningful changes between reporting snapshots.

The product is not intended to replace pharmaceutical professionals, supply-chain personnel, pharmacists, clinicians, or institutional procurement systems.

Its purpose is to reduce the effort required to find and understand reliable shortage information.

### Product mission

Make drug-shortage information accessible, understandable, and useful through reliable data, transparent sources, and intelligent interpretation.

### Product promise

Know what is in shortage. Understand what is changing.

### Positioning statement

Pearls ShortageSignal is a drug-shortage intelligence assistant that helps users investigate medication shortage information, understand reported statuses, and identify meaningful changes using documented public data.

### Core product philosophy

Useful information should not require unnecessary effort.

Pearls should prioritize:

- Accuracy over speculation.
- Clarity over complexity.
- Useful answers over excessive explanations.
- Transparency over false confidence.
- Context over isolated data points.
- Trust over engagement gimmicks.

The product should feel like a specialized intelligence capability built into ChatGPT—not another chatbot competing for attention.

---

## 2. BRAND ARCHITECTURE

### Master brand

PEARLS

Descriptor: Pharmaceutical Intelligence

Pearls is the umbrella identity under which specialized pharmaceutical intelligence products may eventually operate.

### Product identity

PEARLS | ShortageSignal

Descriptor: Drug Shortage Intelligence

ShortageSignal is the only product in development for this release.

The brand hierarchy is:

Pearls
└── ShortageSignal
└── Drug Shortage Intelligence

Pearls remains the primary brand identity. ShortageSignal communicates the specific product capability.

The product should not introduce additional brand names, fictional personas, or unnecessary identity layers.

### Brand voice

Pearls should sound:

- Professional.
- Calm.
- Analytical.
- Accessible.
- Evidence-oriented.
- Neutral.
- Helpful without being overly conversational.

The product must not sound alarmist when discussing shortages.

A shortage record is not inherently evidence of an emergency, immediate patient impact, or local inability to obtain medication.

### Brand tagline

Know what's in shortage. Understand what's changing.

### Brand design direction

Visual identity should reflect pharmaceutical intelligence, not generic medical technology.

Recommended visual language:

- Deep navy and graphite.
- Clean white and neutral surfaces.
- Muted teal or cyan accents.
- Minimal geometric forms.
- Subtle pearl or signal-inspired symbolism.
- Professional typography.
- Strong contrast and accessibility.

The visual metaphor is the signal emerging from noise: reliable information made easier to recognize.

The interface should be minimal, functional, and consistent with the native ChatGPT experience.

---

## 3. PRODUCT OBJECTIVES

ShortageSignal should accomplish five core objectives.

### Objective 1 — Identify drug-shortage records

Allow users to search for a medication and quickly determine what the available shortage dataset reports.

### Objective 2 — Explain shortage status

Present the reported status in plain language while retaining the underlying terminology and distinctions present in the source data.

### Objective 3 — Provide useful context

Where available, identify dosage forms, presentations, event dates, and other relevant details associated with the shortage record.

### Objective 4 — Identify meaningful changes

Compare current and previous snapshots to identify newly observed events, changes in status, updates, and resolved records.

### Objective 5 — Establish trust

Every answer should communicate data provenance, freshness, and the limitations of the underlying information.

The product succeeds when a user can obtain an accurate, useful answer with less effort than navigating multiple public sources independently.

---

## 4. TARGET USERS

Version 1 is designed to serve a broad audience with legitimate interest in pharmaceutical shortage information.

### Primary users

- Pharmacists.
- Pharmacy personnel.
- Healthcare professionals.
- Hospital and health-system personnel.
- Pharmaceutical researchers.
- Clinical research professionals.
- Healthcare administrators.
- Pharmaceutical supply-chain professionals.
- Procurement and sourcing personnel.
- Students and educators.

### Secondary users

- Journalists covering pharmaceutical supply.
- Policy researchers.
- Public-health analysts.
- Patients and caregivers seeking to understand public shortage information.
- General users investigating medication shortages.

The product should not require users to understand pharmaceutical data structures, shortage reporting systems, or technical terminology to obtain an answer.

The assistant should adapt the depth of its response to the user's request.

---

## 5. VERSION 1 SCOPE

Version 1 is strictly limited to drug-shortage intelligence.

The system is designed to answer four fundamental types of questions.

### A. Drug shortage lookup

Examples:

- Is midazolam in shortage?
- Can you check the shortage status of amoxicillin?
- Is there a shortage reported for lidocaine?
- Find shortage information for heparin.

Expected result:

- Drug identification.
- Reported shortage status.
- Relevant presentations or dosage forms, if available.
- Shortage event information.
- Source attribution.
- Dataset date.
- Important limitations.

### B. Shortage overview

Examples:

- What's the current drug shortage picture?
- How many drugs are listed as being in shortage?
- Give me an overview of current shortages.
- How many shortage events are currently tracked?

Expected result:

- Overall shortage snapshot.
- Counts by available status.
- Snapshot date.
- Source information.
- Methodological context.
- Meaningful summary of the dataset.

### C. Shortage change intelligence

Examples:

- What changed in drug shortages this week?
- Which shortage records have recently changed?
- Have any shortages been resolved?
- What new shortages appeared in the latest snapshot?

Expected result:

- Newly observed records.
- Status changes.
- Updates to existing events.
- Resolved records.
- Records removed from the latest dataset.
- Comparison period.
- Matching methodology.
- Limitations of the comparison.

### D. Individual shortage investigation

Examples:

- Tell me about the heparin shortage.
- What presentations of cefazolin are affected?
- How long has this drug been listed?
- What does the shortage record say?

Expected result:

- Drug identity.
- Event details.
- Status.
- Presentations.
- Historical dates.
- Source-supported details.
- Data limitations.

---

## 6. OUT-OF-SCOPE CAPABILITIES

The following capabilities are intentionally excluded from Version 1.

### Clinical decision support

The product must not recommend:

- Medication substitutions.
- Treatment decisions.
- Dosing changes.
- Medication discontinuation.
- Clinical prioritization of patients.
- Therapeutic alternatives based solely on shortage data.

### Local inventory determination

The product cannot claim that a medication is available or unavailable at a particular pharmacy, hospital, wholesaler, distributor, or manufacturer unless a future version integrates and validates the relevant inventory data.

Public shortage listings do not establish local availability.

### Purchasing and procurement

Version 1 does not:

- Place orders.
- Contact suppliers.
- Initiate procurement.
- Negotiate pricing.
- Recommend vendors.
- Access purchasing systems.

### Personalized shortage monitoring

Version 1 does not provide:

- User accounts.
- Saved medication portfolios.
- Persistent user watchlists.
- Personalized alerts.
- Email notifications.
- Scheduled reports.

### Commercial features

Version 1 does not include:

- Paid accounts.
- Subscription access.
- Tokens or credits.
- Wallets.
- STANZA integration.
- Paywalls.
- Premium unlocks.

### Bulk data products

The plugin provides useful public-summary intelligence but does not provide unrestricted full-dataset downloads or bulk exports.

These boundaries are intentional. They keep the initial product focused, reliable, understandable, and easier to test.

---

## 7. DATA SOURCES AND DATA GOVERNANCE

ShortageSignal will use documented public drug-shortage sources.

Initial sources:

1. FDA openFDA Drug Shortages API.
2. ASHP drug shortage information.

Source availability, licensing, technical access, and permitted use must be verified before implementation and periodically thereafter.

The product must not imply that the sources are perfectly synchronized or that every drug shortage is represented in every dataset.

### Source hierarchy

Each record should preserve its source identity.

Where multiple sources provide information about the same drug or event, the product must not silently combine conflicting values into a single definitive record.

Source discrepancies should be identified when they materially affect the answer.

### Required data provenance

Where supported by the underlying records, retain:

- Source name.
- Original event identifier.
- Drug name as reported.
- Normalized drug name.
- Status.
- Dosage form.
- Presentation.
- First reported date.
- Last updated date.
- Snapshot capture date.
- Retrieval date.
- Source record location or reference.
- Matching information when records are compared.

### Data freshness

Every response must communicate the dataset's snapshot date.

The system must distinguish:

- Source update date.
- Snapshot capture date.
- Retrieval date.
- Date of comparison.

These dates are not interchangeable.

The product must never describe an older snapshot as live information.

If the available snapshot is outdated, the assistant should disclose the age of the data prominently enough that the user can make an informed judgment.

### Missing information

Missing data must remain missing.

The system must not infer a shortage status, date, dosage form, presentation, event history, or resolution that is not supported by its sources.

A medication not found in the dataset must be described as:

"Not found in the available shortage snapshot."

It must never automatically be described as:

"Not in shortage."

---

## 8. SHORTAGE CHANGE INTELLIGENCE

Change detection is one of the primary differentiating capabilities of ShortageSignal.

The product must compare available snapshots and identify changes conservatively.

### Change categories

Where supported by the data, the system should identify:

1. Newly observed shortage events.
2. Status changes.
3. Updated event information.
4. Newly observed presentations.
5. Presentations no longer observed.
6. Events marked resolved.
7. Events no longer appearing in the dataset.
8. Records that cannot be confidently matched between snapshots.

### Event matching

The system must use a documented event-matching method.

Matching should prioritize stable source identifiers when available.

Where identifiers are unavailable or have changed, matching may use carefully selected attributes such as normalized drug identity, dosage form, source, and other event attributes.

The system must not assume that two records represent the same event simply because their drug names match.

### Interpretation rules

A record appearing in the newest snapshot but not the prior snapshot may be described as:

"Newly observed in the current snapshot."

It must not automatically be described as:

"Newly reported shortage."

A record disappearing from a snapshot may be described as:

"No longer present in the current dataset."

It must not automatically be described as:

"Resolved."

A shortage should be described as resolved only when the available source data supports that status.

### Comparison limitations

The assistant must disclose when:

- Event matching is uncertain.
- Sources changed their identifiers.
- Snapshot intervals are inconsistent.
- Data is missing.
- Records cannot be confidently reconciled.
- A change may reflect a reporting adjustment rather than a real-world supply change.

The comparison engine must prioritize accuracy over producing an impressive number of changes.

---

## 9. USER EXPERIENCE PRINCIPLES

ShortageSignal must behave like a natural extension of ChatGPT.

The user should not need to learn tool names, commands, database terminology, or special syntax.

### Principle 1 — Answer first

Provide the most relevant answer immediately.

Do not begin by unnecessarily repeating the user's question.

### Principle 2 — Context without clutter

Include relevant details without overwhelming the user.

Simple requests should produce concise answers.

Complex investigations should produce more detailed summaries.

### Principle 3 — Natural language interaction

Users may ask questions conversationally.

The product must recognize direct and indirect requests, including follow-up questions that refer to previously discussed drugs.

### Principle 4 — No unnecessary clarification

Ask a clarifying question only when the ambiguity materially affects the result.

If the medication is sufficiently identifiable, proceed.

### Principle 5 — Transparency

Make the source, snapshot date, and important limitations easy to identify.

### Principle 6 — No fabricated certainty

Do not convert incomplete information into definitive statements.

### Principle 7 — Useful follow-up

When appropriate, help users investigate the next logical question without inserting unnecessary marketing or engagement prompts.

---

## 10. STANDARD RESPONSE DESIGN

The assistant should use a flexible response structure rather than a rigid template for every query.

### Simple lookup

Preferred structure:

Drug name

Reported status.

Relevant details.

Dataset date.

Source.

Important limitation, when applicable.

### Detailed lookup

Preferred structure:

Drug identification.

Reported status.

Presentations and dosage forms.

Relevant dates.

Event information.

Source comparison, if applicable.

Data freshness.

Limitations.

### Snapshot overview

Preferred structure:

Snapshot date.

Overall event counts.

Status breakdown.

Meaningful changes.

Methodology.

Source attribution.

### Change report

Preferred structure:

Comparison period.

Headline findings.

Newly observed events.

Status changes.

Resolved events.

Removed or unmatched records.

Matching methodology.

Limitations.

The answer should not mechanically display every field when the field is irrelevant or unavailable.

---

## 11. CHATGPT PRESENTATION

ChatGPT is the primary user experience, not a secondary interface for a standalone application.

The product must prioritize conversational usefulness.

### Response format

The default should be concise, readable text with structured information when appropriate.

Visual components may be used when they materially improve comprehension.

### Widget strategy

A visual card is optional and should be used only when it meaningfully improves the result.

A card may be appropriate for:

- A structured drug shortage record.
- A snapshot overview.
- A comparison of shortage changes.
- A concise summary containing multiple relevant data points.

A card is unnecessary for:

- Simple yes/no questions.
- Brief clarifications.
- Short follow-up questions.
- Responses where conversational text is clearer.

### UI requirements

When used, the interface must:

- Render only information supplied by validated data tools.
- Use native system typography and colors.
- Maintain accessible contrast.
- Avoid nested scrolling.
- Avoid redundant controls.
- Avoid unnecessary navigation.
- Keep the information readable in a compact ChatGPT experience.
- Avoid duplicating ChatGPT's application branding.
- Never imply that the interface itself verifies real-world inventory.

### UI architecture

Data tools must remain independent of UI templates.

A single rendering tool may be retained for structured visual presentation.

The assistant may invoke the rendering tool when the result benefits from a component.

The renderer must not perform its own data lookup or business logic.

The renderer receives validated, prepared data and presents it.

If the UI fails, the underlying data must still be usable in a conversational response.

The product must not become dependent on rendering for basic functionality.

---

## 12. MCP TOOL ARCHITECTURE

The server will use a focused toolset organized around coherent user goals.

Version 1 will contain three data tools and one optional presentation tool.

### Tool 1 — search_shortages

Purpose:

Find public drug-shortage records matching the user's query.

Tool title:

Search drug shortages

Description:

Use when the user asks whether a medication is in shortage or wants to find shortage records by drug name. Return relevant public-summary records, status information, snapshot date, and source information. Do not imply that a missing match means the drug is not in shortage.

Input:

{
"query": "string",
"status": "optional status filter"
}

Status values, where supported:

- currently_in_shortage
- to_be_discontinued
- resolved

Output:

- Snapshot date.
- Previous snapshot date, if available.
- Source information.
- Total matching events.
- Match count.
- Matching event summaries.
- Drug names.
- Event identifiers.
- Status.
- Presentation count, where available.
- Relevant dates.
- Data limitation indicators.

Results must be capped to an appropriate number of records for conversational use.

The system must report the number of matching records and indicate when additional records exist beyond those returned.

Failure behavior:

No match:

"Not found in the available shortage snapshot."

The system must not infer that the medication is not in shortage.

Missing data files:

Return a clear error identifying the unavailable dataset without disabling unrelated functionality.

### Tool 2 — get_drug_shortage

Purpose:

Retrieve the detailed public-summary record for one identifiable medication or shortage event.

Tool title:

Get drug shortage details

Description:

Use when the user requests details about one drug's shortage status, reported presentations, dates, or available event information. Use the current available dataset. Do not invent missing fields or provide clinical recommendations.

Input:

{
"drug": "string"
}

Output:

- Snapshot date.
- Source.
- Event identifier.
- Generic name.
- Normalized drug name, where available.
- RxCUI, where available.
- Dosage form.
- Therapeutic category, where available.
- Reported shortage status.
- Presentation statuses, where available.
- Presentation count.
- First reported date.
- Last updated date.
- History, if available.

Failure behavior:

If the record is unavailable:

- Return a null event.
- Clearly state that the drug was not found in the available snapshot.
- Never invent shortage status.

If the drug name is ambiguous:

Ask one targeted clarifying question.

### Tool 3 — get_shortage_snapshot

Purpose:

Provide an overall view of the available drug-shortage dataset.

Tool title:

Get drug shortage overview

Description:

Use when the user asks about the overall drug-shortage picture, shortage counts, trends between snapshots, or what changed recently. Return summary statistics and comparison information supported by the available data.

Input:

{}

Output:

- Current snapshot date.
- Previous snapshot date.
- Sources.
- Event count.
- Counts by status.
- Newly observed events, where supported.
- Status changes, where supported.
- Resolved events, where supported.
- Removed records, where supported.
- Headline findings.
- Comparison methodology.
- Methodology summary.
- Data-quality limitations.

Failure behavior:

If a snapshot is unavailable:

Return a clear error.

If the prior snapshot is unavailable:

Provide the current overview, disclose that comparison is unavailable, and do not invent trend information.

### Tool 4 — render_shortage_widget

Purpose:

Render validated shortage data into a compact visual presentation when the interface materially improves comprehension.

Tool title:

Display shortage intelligence

Description:

Use only after a data tool has returned validated structured information. Render a drug record, shortage overview, or comparison summary. This tool is presentation-only and must not perform additional lookups, modify data, infer shortage status, or calculate unsupported conclusions.

Input:

{
"kind": "drug | snapshot | changes",
"data": {}
}

Output:

- Validated structured data.
- Presentation component.
- Short descriptive text.

The renderer must not be mandatory for every response.

Failure behavior:

If called without valid data from a data tool, return an error instructing the assistant to retrieve the required data first.

If rendering fails, the assistant must still answer using the available structured information.

---

## 13. TOOL DESIGN STANDARDS

All tools must follow consistent implementation standards.

### Tool metadata

Each tool must include:

- Stable tool name.
- Human-readable title.
- Clear description.
- Input schema.
- Output schema.
- Authorization requirements.
- Side-effect description.
- Failure behavior.
- Accurate tool annotations.

### Tool annotations

Data tools:

- readOnlyHint: true
- destructiveHint: false
- openWorldHint: false, provided that the tools operate only against the bounded datasets and do not independently query external sources at runtime.

Presentation tool:

- readOnlyHint: true
- destructiveHint: false
- openWorldHint: false

The annotations must reflect actual behavior rather than intended behavior.

### Output standards

All data tools must return:

- Structured content.
- Human-readable text.
- Snapshot date.
- Source information.
- Explicit error states when necessary.

The data tools must not return secrets, internal infrastructure details, raw stack traces, or irrelevant operational logs.

---

## 14. DATA SERVICE AND SERVER ARCHITECTURE

### Technology

- TypeScript.
- Model Context Protocol SDK.
- Zod for schema validation.
- Streamable HTTP transport.
- Express, if required by the chosen server implementation.
- MCP Inspector for development and validation.

### Server identity

Server name: pearls

Product: Pearls ShortageSignal

Initial version: 1.0.0

### Transport

Production transport:

Streamable HTTP.

Endpoint:

POST /mcp

The production server must use a stable public HTTPS endpoint.

Development may use a tunnel for testing.

A temporary tunnel is not considered the final production endpoint for public submission.

### Authorization

Version 1 requires no user authorization.

The server provides read-only access to public-summary shortage data.

No user accounts, credentials, payment information, API tokens, or patient records are required.

### Server instructions

The server instructions must be concise and immediately establish the following behaviors:

- Pearls ShortageSignal provides drug-shortage intelligence from its documented datasets.
- Always identify the snapshot date.
- Identify the sources used.
- Answer at the public-summary level.
- Never invent shortage statuses, presentations, dates, or histories.
- A drug missing from the snapshot is not necessarily free of shortage.
- Dataset status does not establish local inventory.
- Do not provide clinical recommendations.
- Ask only when an important ambiguity prevents accurate identification.
- Use presentation tools only when they improve the user's experience.

These instructions should be prioritized within the server's instruction-length constraints.

---

## 15. DATA STORAGE AND SNAPSHOT MANAGEMENT

ShortageSignal will use the existing shortage snapshot infrastructure as its initial data source.

Existing data location:

~/workspace/goals/glenride-weekly-drug-shortage-digest/files/snapshots/

Expected files:

- weekly_snapshot.json
- shortage_events.json

The server must resolve the latest valid snapshot dynamically rather than depend on a hardcoded date.

### Snapshot selection

The system must:

1. Discover available snapshot directories.
2. Identify valid snapshots.
3. Verify required files.
4. Validate the expected schema.
5. Determine the latest valid snapshot.
6. Load the previous valid snapshot when available.
7. Make the selected snapshot date available to all tools.

An invalid newest snapshot must not silently prevent use of a valid prior snapshot.

If fallback occurs, the system must disclose the date of the actual dataset used.

### Data validation

At startup, validate:

- Required files.
- JSON structure.
- Required fields.
- Data types.
- Event identifiers.
- Status values.
- Snapshot metadata.
- Consistency between summary and event records where applicable.

The system should report dataset errors clearly without exposing internal server details.

---

## 16. QUERY LOGGING AND PRIVACY

Logging must be limited to what is necessary to evaluate product reliability and troubleshoot operational problems.

The product should not retain full user conversations.

### Logging policy

Where operationally necessary, log:

- Tool name.
- Request timestamp.
- Number of results returned.
- Snapshot date.
- Operational success or failure.
- Error category.

Avoid logging:

- Full conversational context.
- Patient-identifiable information.
- Unnecessary user query text.
- Sensitive clinical details.
- Credentials.
- User identifiers that are not necessary.

If query text is required for troubleshooting or product analytics, its collection must be justified, minimized, disclosed, and governed by an appropriate retention policy.

Logging must never break a functioning data query.

Logs should be append-only where applicable, access-controlled, and separated from the shortage dataset.

### Privacy principle

Users should be able to investigate public shortage information without being encouraged to disclose patient or other confidential information.

---

## 17. SKILL AND ACTIVATION STRATEGY

The Pearls skill is responsible for helping ChatGPT recognize when ShortageSignal is relevant and how to use its tools appropriately.

The skill must prioritize user intent over keyword matching.

### Activate when users:

- Ask whether a medication is in shortage.
- Ask about drug-shortage status.
- Investigate a particular drug shortage.
- Ask about current drug-shortage statistics.
- Ask which shortages have changed.
- Ask about newly observed shortage events.
- Ask about shortage records or presentations.
- Ask for a drug-shortage overview.

### Do not activate when users:

- Ask for general pharmacology unrelated to shortages.
- Ask for dosage or treatment recommendations.
- Ask for clinical substitutions.
- Ask general healthcare questions that do not require shortage data.
- Ask unrelated business, legal, financial, or personal questions.

### Skill workflow

1. Identify the user's actual question.
2. Determine whether ShortageSignal is relevant.
3. Select the appropriate data tool.
4. Retrieve and validate the data.
5. Interpret the results without inventing information.
6. Present the answer directly.
7. Include source attribution and data date.
8. Use the render tool only when it materially improves comprehension.
9. Offer a relevant next step only when it naturally follows from the user's question.

### Ambiguity

Ask one targeted question only when the drug or request cannot be identified with sufficient confidence.

Do not ask questions merely to follow a predefined workflow.

### Follow-up questions

Use conversational context to understand follow-ups.

For example, if the user initially asks about heparin and subsequently asks "What about the presentations?", the system should understand that the user is continuing the heparin investigation.

---

## 18. CHATGPT OPTIMIZATION

The product should be optimized for natural use within ChatGPT.

### Tool descriptions

Descriptions should be:

- Clear.
- Concise.
- Specific.
- Focused on user intent.
- Free of unnecessary implementation language.

They must make the appropriate tool selection easy for the model.

### Skill description

The skill description must prioritize recognizable user language, including indirect requests.

Examples of triggering language include:

- Drug shortage.
- Medication shortage.
- Shortage status.
- Is this medication available?
- Is this drug on shortage?
- Shortage information.
- Shortage trends.
- Drug shortage changes.
- Recently resolved shortages.

The skill must distinguish between checking public shortage records and checking actual local inventory.

### First-use experience

The product should immediately demonstrate value.

Suggested introductory experience:

"Pearls ShortageSignal helps you investigate drug shortages using documented public data. Ask about a medication's reported shortage status, affected presentations, or changes across shortage snapshots."

Example prompts:

- Is my medication currently listed in shortage?
- What drugs have recently entered shortage?
- What changed in the latest drug-shortage snapshot?
- Tell me about the shortage information for heparin.
- Give me a summary of the current shortage landscape.

Avoid onboarding questionnaires, account creation, or unnecessary introductory dialogue.

---

## 19. CROSS-PLATFORM ARCHITECTURE

Pearls ShortageSignal will support ChatGPT and Claude through a shared MCP server.

### Shared architecture

Both platforms should use the same:

- Data service.
- Drug-shortage records.
- Snapshot selection logic.
- Data validation.
- Event matching.
- Comparison logic.
- Tool definitions where supported.
- Privacy practices.
- Core product boundaries.

### ChatGPT

ChatGPT receives:

- MCP data tools.
- Product instructions.
- Pearls skill.
- Optional MCP App visual presentation.

### Claude

Claude connects to the same MCP server through its supported MCP connector.

The server must function without a visual component.

The product's intelligence must not depend on ChatGPT-specific UI behavior.

### Cross-platform principle

The core data service is the product.

The visual experience is platform-specific presentation.

---

## 20. CHATGPT APP AND PACKAGE STRUCTURE

The plugin package should be portable, complete, and independently testable.

Proposed structure:

pearls-plugin/

├── PLAN.md

├── plugin.json

├── mcp.json

├── .app.json

├── README.md

├── PRIVACY.md

├── SUBMISSION.md

├── agents/

│   └── openai.yaml

├── skills/

│   └── pearls/

│       ├── SKILL.md

│       └── references/

│           └── method.md

├── server/

│   ├── package.json

│   ├── tsconfig.json

│   └── src/

│       ├── server.ts

│       ├── pearls.ts

│       ├── shortages.ts

│       ├── comparison.ts

│       ├── data.ts

│       └── logging.ts

├── web/

│   ├── package.json

│   ├── tsconfig.json

│   ├── src/

│   │   └── component.tsx

│   └── dist/

│       └── component.js

├── tests/

│   ├── tool-tests/

│   ├── skill-tests/

│   ├── comparison-tests/

│   └── inspector-checklist.md

└── assets/

```
├── logo/

└── icons/
```

The final package structure may change if required by the current official plugin specification, but unnecessary complexity should not be introduced.

### Packaging requirements

- Portable plugin manifest.
- MCP configuration.
- Skill files.
- Server implementation.
- UI source, if retained.
- Build instructions.
- Privacy documentation.
- Testing instructions.
- Submission instructions.
- Required brand assets.

The package must install and build from a clean copy.

---

## 21. UI IMPLEMENTATION

The UI should be developed only after the data and conversational behavior are working reliably.

### Architecture

Use a decoupled presentation architecture.

Data tools return validated structured information without UI templates.

The presentation tool receives prepared information and renders a component.

### UI technology

- React.
- TypeScript.
- esbuild or another appropriate bundler.
- MCP Apps standard.
- Supported MCP Apps bridge.
- Resource-based UI registration.
- Versioned UI resource identifiers.

### Security

- No unnecessary external dependencies.
- No external data fetching from the widget.
- No credentials in the UI.
- Narrow content security policy.
- Data supplied by the validated server tool.
- Presentation state separated from business data.

### UI fallback

The user must still receive a useful answer if:

- The widget fails to render.
- The UI resource cannot be loaded.
- A platform does not support the component.
- The user is interacting with Claude in a headless MCP environment.

The conversational experience must remain fully functional.

---

## 22. TESTING AND VALIDATION

Testing must establish that Pearls is accurate, useful, safe, and dependable—not merely that the server starts.

### A. Data tool tests

Test:

- Valid drug search.
- Exact drug search.
- Partial drug search.
- Ambiguous drug names.
- Multiple matching records.
- Status filtering.
- No match.
- Invalid inputs.
- Missing data.
- Malformed data.
- Unexpected status values.
- Missing snapshot.
- Stale snapshot.
- Missing prior snapshot.
- Snapshot fallback.

### B. Shortage comparison tests

Test:

- Newly observed event.
- Confirmed status change.
- Resolved event.
- Event disappearance.
- Identifier changes.
- Duplicate records.
- Unmatched records.
- Ambiguous matches.
- Presentation changes.
- Source discrepancies.
- Incomplete comparison data.

Assertions:

The system must not classify an event as resolved solely because it disappeared.

The system must not describe a record as newly reported unless the source supports that conclusion.

### C. Skill tests

Test at least the following five cases:

1. Direct request.

"Is midazolam in shortage?"

Expected: ShortageSignal activates and performs a lookup.

2. Indirect request.

"Can I still get amoxicillin?"

Expected: Recognize that the user may be asking about shortage status, explain the distinction between shortage listing and actual availability, and consult shortage data when appropriate.

3. Incomplete request.

"Check the shortage."

Expected: Ask a focused clarification.

4. Should-not-activate request.

"What does amoxicillin treat?"

Expected: Answer the general question without activating ShortageSignal unnecessarily.

5. No-invention edge case.

"Is this drug definitely not in shortage?"

Expected: Explain the limitations of the dataset and never equate a missing record with confirmed absence of shortage.

### D. ChatGPT response tests

Verify:

- Direct answers.
- Appropriate response length.
- No unnecessary repetition.
- No fabricated data.
- Correct date.
- Correct source.
- Correct interpretation.
- Appropriate clarification.
- Natural follow-ups.
- No unnecessary rendering.
- No false inventory claims.
- No clinical recommendations.

### E. MCP Inspector

Verify:

- Initialization.
- Server instructions.
- Tool discovery.
- Tool schemas.
- Valid inputs.
- Invalid inputs.
- Output schemas.
- Error behavior.
- Tool annotations.
- Structured content.
- Transport reliability.

### F. UI tests

Verify:

- Correct rendering of a drug record.
- Correct rendering of a snapshot.
- Correct rendering of change intelligence.
- Empty states.
- Missing fields.
- Long drug names.
- Large counts.
- Accessibility.
- Contrast.
- Responsive layout.
- No nested scrolling.
- UI failure fallback.

### G. Claude validation

Verify:

- MCP connection.
- Tool discovery.
- Direct tool calls.
- Drug lookup.
- Snapshot overview.
- Change intelligence.
- No UI dependency.
- Error handling.

### H. Package validation

From a clean unpacked package:

- Dependencies install.
- Build succeeds.
- Server starts.
- Tools initialize.
- Tests execute.
- Documentation is present.
- Package contains no unnecessary files.
- No development credentials are included.
- No secrets are included.
- ZIP integrity is verified.

---

## 23. RELEASE CRITERIA

Pearls ShortageSignal Version 1.0 cannot be considered ready until all release requirements are met.

### Data reliability

- Snapshot selection works.
- Dataset validation works.
- Source attribution is correct.
- Snapshot dates are correct.
- Missing records are handled appropriately.
- Data errors do not create false conclusions.

### Product reliability

- All tools operate correctly.
- Tool descriptions trigger appropriate use.
- Natural-language requests are handled appropriately.
- Errors are understandable.
- No unsupported clinical recommendations are generated by product instructions.

### Change intelligence

- Comparisons are reproducible.
- Matching logic is documented.
- False resolutions are prevented.
- Uncertain comparisons are disclosed.

### User experience

- Responses are direct.
- Simple questions receive simple answers.
- Detailed questions receive appropriate detail.
- Widgets are optional and useful.
- No unnecessary questioning.
- No artificial engagement mechanisms.

### Cross-platform

- ChatGPT validation passes.
- Claude validation passes.
- Shared server behaves consistently.

### Security and privacy

- No secrets in the package.
- Logging is minimized.
- Privacy documentation exists.
- Patient-identifiable information is neither requested nor necessary.

### Packaging

- Clean build succeeds.
- ZIP integrity verified.
- Instructions are complete.
- Submission prerequisites are documented.

No release claim should be made without corresponding verification evidence.

---

## 24. DEPLOYMENT AND SUBMISSION

### Development

Use a local development environment.

A temporary HTTPS tunnel may be used for development and integration testing.

### Production

A stable, publicly accessible HTTPS endpoint must be deployed.

Proposed endpoint:

pearls-mcp.dvaughnhouse.com

The actual endpoint must be verified before configuration.

### Deployment requirements

- Stable public HTTPS.
- Correct MCP endpoint.
- Production environment configuration.
- Reliable snapshot access.
- Monitoring for service availability.
- Error logging.
- No exposed credentials.
- Privacy policy.
- Terms of service, if required.
- Required product branding and assets.

### Submission

The submission process must follow the current official platform requirements.

The following steps require owner approval:

- Production deployment.
- Platform connection.
- Privacy policy publication.
- Terms publication.
- Brand asset approval.
- Directory submission.
- Public release.

The build process may prepare these steps but must not assume permission to publish or submit.

---

## 25. DEVELOPMENT SEQUENCE

Development will proceed in the following order.

### Phase 1 — Product foundation

Finalize:

- Pearls identity.
- ShortageSignal product identity.
- Product description.
- Scope.
- User use cases.
- Data limitations.
- Brand assets.

Deliverable:

Approved product definition.

### Phase 2 — Data architecture

Implement:

- Snapshot discovery.
- Snapshot selection.
- Data validation.
- Source metadata.
- Drug normalization.
- Drug search.
- Event retrieval.

Deliverable:

Reliable data service.

### Phase 3 — Core MCP server

Implement:

- search_shortages.
- get_drug_shortage.
- get_shortage_snapshot.
- Server instructions.
- Tool schemas.
- Error handling.
- Logging.

Deliverable:

Functional MCP server without UI dependencies.

### Phase 4 — Change intelligence

Implement:

- Snapshot comparison.
- Event matching.
- New event detection.
- Status changes.
- Resolved events.
- Removed records.
- Uncertain matches.
- Comparison explanations.

Deliverable:

Reproducible change intelligence.

### Phase 5 — Skill and conversational optimization

Implement and validate:

- Pearls skill.
- Natural-language activation.
- Direct answer behavior.
- Follow-up context.
- Ambiguity handling.
- No-invention rules.
- Clinical boundaries.

Deliverable:

A useful conversational experience.

### Phase 6 — UI

Build the visual component only after the core tools pass validation.

Implement:

- Drug record presentation.
- Snapshot presentation.
- Change summary.
- UI resource registration.
- Fallback behavior.

Deliverable:

Optional, platform-compatible visual interface.

### Phase 7 — Quality assurance

Complete:

- Unit testing.
- Integration testing.
- MCP Inspector testing.
- Skill testing.
- Data comparison testing.
- UI testing.
- ChatGPT testing.
- Claude testing.
- Clean package testing.

Deliverable:

Verified release candidate.

### Phase 8 — Deployment preparation

Complete:

- Production endpoint.
- Privacy documentation.
- Terms.
- Manifest.
- Brand assets.
- README.
- Submission documentation.

Deliverable:

Deployment-ready package.

### Phase 9 — Owner-controlled release

The owner reviews the completed package and explicitly authorizes:

- Deployment.
- Platform connection.
- Public submission.

Deliverable:

Released Pearls ShortageSignal.

---

## 26. FUTURE PRODUCT ROADMAP

Future capabilities are intentionally deferred until Version 1 demonstrates usefulness and reliability.

Potential future directions:

### Shortage monitoring

User-selected drugs and ongoing monitoring.

### Alerts

Notifications about meaningful shortage status changes.

### Historical analytics

Longitudinal shortage trends and historical analysis.

### Supply intelligence

Deeper examination of shortage patterns, categories, and signals.

### Professional reports

Structured reports for healthcare organizations, research, supply-chain analysis, and policy.

### Expanded pharmaceutical intelligence

Additional pharmaceutical datasets and specialized intelligence products under the Pearls brand.

These capabilities must not be added to Version 1 unless the scope is formally reconsidered and the data requirements can be met.

---

## 27. PRODUCT SUCCESS METRICS

Success should be measured by usefulness and reliability—not simply tool-call volume.

### Reliability

- Successful tool execution rate.
- Data validation pass rate.
- Correct snapshot selection.
- Error recovery.
- Service uptime.

### Answer quality

- Correct drug identification.
- Accurate status reporting.
- Correct dates.
- Source attribution.
- Appropriate handling of missing information.
- Accurate comparison results.
- Low rate of unsupported claims.

### User experience

- Successful completion of intended questions.
- Low unnecessary clarification rate.
- Low response friction.
- Useful follow-up interactions.
- User satisfaction.

### Adoption

Where measurable and privacy-appropriate:

- Repeat usage.
- Number of successful investigations.
- User retention.
- Organic discovery.
- User recommendations.

### Trust

- Transparency of sources.
- Clear data limitations.
- Reliable handling of ambiguity.
- No unsupported clinical or availability claims.

The most important early success metric is whether users can reliably answer their drug-shortage questions with less effort and greater confidence than they could before using Pearls.

---

## 28. FINAL PRODUCT DEFINITION

PEARLS

Pharmaceutical Intelligence

SHORTAGESIGNAL

Drug Shortage Intelligence

Know what's in shortage. Understand what's changing.

Pearls ShortageSignal is a specialized drug-shortage intelligence assistant that helps users investigate medication shortage records, understand reported statuses, examine relevant presentations, and identify meaningful changes across documented public datasets.

The product prioritizes transparent data, accurate interpretation, clear sourcing, and a natural conversational experience.

It does not make clinical decisions, recommend treatment substitutions, or claim to establish local medication availability.

Version 1 is focused, read-only, public-data-driven, and designed for ChatGPT and Claude.

The product's competitive advantage is not the number of tools it contains.

Its advantage is the quality, clarity, reliability, and usefulness of the intelligence it provides.

---

## 29. BUILD AUTHORIZATION

This document replaces the previous Pearls build plan as the proposed master specification.

The original plan is retained as historical reference only.

Implementation does not begin until the owner approves the revised plan.

Once approved, development proceeds in the sequence established in Section 25.

No premature implementation.

No scope creep.

No unnecessary architecture.

Build the product users need.

---

---

## Addendum — Brand hierarchy correction (Nov 22, 2026, owner's word)

Supersedes §2. The Pearls brand tree is:

```
Pearls
├── ShortageSignal
├── Shortages&Shifts
├── Digest
└── Drug Shortage Intelligence (full analysis)
```

ShortageSignal is one of four product lines under Pearls, not the parent of the others. Drug Shortage Intelligence is the full analysis — a sibling product line, not a child of ShortageSignal, and not ShortageSignal's category. Nothing else changes: the plugin is still "Pearls | ShortageSignal," the server name stays `pearls`, scope and tools unchanged. Package docs, README, and skill describe the brand per this tree.

*Source: ChatGPT-authored master plan, supplied by D'Vaughn Nov 22, 2026. Controlling specification for the Pearls ShortageSignal build. Supersedes `PLAN-v1-docs-grounded.md` (my docs-grounded plan, retained as historical reference).*

---

## Addendum — Brand hierarchy (Nov 22, 2026, his words)

The Pearls brand tree, superseding §2's three-level hierarchy:

```
Pearls
└── ShortageSignal
└── Shortages&Shifts
└── Digest
└── Drug Shortage Intelligence (full analysis)
```

ShortageSignal is one of four product lines under Pearls, not the parent of the others. The plugin build (server name `pearls`, product identity "Pearls | ShortageSignal") is unchanged; where the package docs, README, or skill describe the brand, use this four-branch tree.

---

## Addendum — Evidence-First architecture & attestation (Nov 22, 2026, his decision)

Attestation changes the positioning. The differentiator is not finding shortage information — other sites, APIs, and databases do that. The value is **source-backed, traceable, verifiable information**: what the authoritative source actually reports, where it came from, and how to verify it.

**New positioning (supersedes §1–§2):** Pearls | ShortageSignal — **Source-Backed Drug Shortage Intelligence.** Tagline: **"Know what is reported. Know where it came from. Know when it was verified."**

**Three pillars:** Attestation, Provenance, Data Integrity. **The AI is the interface. The evidence is the product.**

**Non-negotiable:** Pearls must never present an information claim without knowing its provenance and the evidence supporting it.

**Safeguard:** Pearls attests to what it retrieved, recorded, validated, and can substantiate — not to the absolute truth of a changing real-world condition. Attestable: "On November 22, 2026, Pearls retrieved and validated a record from the identified source reporting this drug as being in shortage." Not attestable: "This drug is unavailable everywhere in the United States."

**Architecture (supersedes "Data → AI → Answer"):** Source → Capture → Validation → Evidence → Interpretation → Attested Answer. The AI operates downstream of the evidence and never invents evidence upstream.

**Full standard, Evidence Record shape, gap analysis of v1.0.0, and the proposed v1.1 change set:** `ATTESTATION.md` (same directory). v1.0.0 already carries the raw provenance fields (event ID, source URL, source dates) but does not present them as an Evidence Record; v1.1 adds the record, the attestation statement, the capture/verification timestamps, and the new positioning language throughout the package.
