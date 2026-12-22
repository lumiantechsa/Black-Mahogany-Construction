# Implementation summary

## What works

| Area | Built |
|---|---|
| Dashboard | Key figures, Action Centre, price comparison, savings and charts, adjusted for each role |
| Material sourcing | Plain-language requests, landed cost comparison, split orders, specification and stock checks, side-by-side view, RFQs, supplier quotations, PDF report |
| Suppliers and catalogue | Records, delivery performance, price history, CSV import and export |
| Enquiries and customers | Channels, AI analysis with approval, linked history |
| Site visits | Charged booking, payment stages, engineer assessment, AI draft scope, hand-over to the quantity surveyor, PDF |
| Estimates and quotations | Bill of quantities, labour and plant, overheads, contingency, markup or margin, VAT, approval, revisions, PDF, conversion to a project |
| Procurement | Request, comparison, approval, purchase orders, delivery, partial receipts, spend |
| Projects and tasks | Budget and forecast, milestones, materials, site reports, list, board and calendar |
| Communications and documents | Linked message history, uploads, search, preview |
| AI assistants | Sourcing, estimating, procurement, business, administrative and document assistants, plus the visual receptionist |
| Reports and settings | Five reports with filters, CSV and PDF; company, pricing, users, permissions and reset |
| Demo Mode | 27 guided steps, opened in any order |

## What is simulated

Supplier website searches, supplier responses, email, WhatsApp, calls, payments, order sending and sign-in. The screens label them.

## Safeguards

- The OpenAI key is read only on the server. A test checks that browser code never refers to it.
- AI requests are limited by origin, size, client address and day.
- AI suggestions need confirmation before they change prices, estimates, tasks or messages.
- A specification failure stays visible whatever the AI says, and that offer cannot be selected.
- Role permissions apply in the browser. They suit a demonstration and are not a security boundary.

## Test results

| Check | Result |
|---|---|
| Unit tests | 38 passed |
| Browser tests | 28 passed (desktop at 1440 × 900 and a phone size) |
| Page check | 53 routes on desktop and phone: no errors, no sideways scrolling |
| Type check, lint, production build | Clean |
| Dependency audit | No known vulnerabilities |
| Server without a key | Runs; AI requests return a clear message |

The browser tests cover the full job from enquiry to delivery, all 27 guided steps, each role, sourcing, documents, the receptionist, reset, and use without AI. They use a local stand-in for OpenAI.

## Not verified

- **Live OpenAI answers.** No key was available during development. Run **Check connection** and one AI step after deployment.
- **Railway deployment.** The configuration is ready and its start command was run locally, but it has not been deployed.
- **Black Mahogany's branding.** No verified logo was found, so the portal uses a text identity. Colours can be changed in Settings.
