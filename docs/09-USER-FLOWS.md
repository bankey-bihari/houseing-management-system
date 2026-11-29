# User Flows — Step-by-Step Click Flows per Role

**Purpose:** Every feature spec's `### User Journey` section, visualized as a Mermaid flowchart, organized by **role** instead of by module. Where [`06-SCREEN-FLOW-INDEX.md`](06-SCREEN-FLOW-INDEX.md) synthesizes each module's `### Workflow` one-liners into one process diagram per module, this doc does the opposite cut: one small flowchart per **feature**, grouped under whichever of the 9 identities (`docs/01-ROLES-AND-POSTS-MATRIX.md` §2) clicks through it. Node text is the feature's own User Journey narrative, trimmed to fit — not rewritten.

Some features have two role-perspective diagrams (e.g. F10-001, F11-001) because a citizen-initiated, officer-processed journey genuinely looks different from each seat — both are the same feature, shown from two chairs.

**Legend:** boxes = a click/screen/system step; diamonds = a decision point; dashed/looping arrows = return-to-queue or retry paths. See `docs/06-SCREEN-FLOW-INDEX.md` "Reading a Flow Diagram" for the same conventions in more depth.

---

## Shared: Signing In (every internal Post) — F01-004

Every officer identity below (everything except Citizen) authenticates through this one flow before anything else happens.

```mermaid
flowchart TD
    A[Person signs in with credentials] --> B[System validates Person is active + has an active Person-Post mapping]
    B --> C[Session selects primary/active Post, or offers a Post switch if multiple]
    C --> D[Permissions load from the Post's Role]
    D --> E[Officer works under that Post context until logout/timeout]
```

---

## 1. Super Administrator

#### F01-001 — Person Master & Person–Post Mapping
```mermaid
flowchart TD
    A[Create or update a Person] --> B[Open Person-Post Mapping]
    B --> C[Assign to an active Post with effective-from/to]
    C --> D[Mark primary/active post if multiple]
    D --> E[Activate or release the mapping]
```

#### F01-002 — Roles & Permission Sets
```mermaid
flowchart TD
    A[Create a Role] --> B[Select permitted modules/actions in the permission matrix]
    B --> C[Activate the Role]
    C --> D[Attach Role to Posts — F01-003]
```

#### F01-003 — Post Master, Post–Role & Post–Manager Mapping
```mermaid
flowchart TD
    A[Create a Post] --> B[Attach exactly one active Role]
    B --> C[Map Post to its Manager Post — no circular chain]
    C --> D[Optionally mark approval-level eligibility]
    D --> E[Review Post register, incumbents, manager tree]
```

#### F01-006 — Login History & Access Audit
```mermaid
flowchart TD
    A[Filter by period / Person / Post / Role / outcome] --> B[Inspect audit events]
    B --> C[Export for review]
```

#### F01-007 — Segregation-of-Duties Enforcement (configuration side)
```mermaid
flowchart TD
    A[Configure incompatible Role/Post/action combinations] --> B[Person under a Post attempts a conflicted action]
    B --> C[System blocks it]
    C --> D[Event recorded, with optional authorised exception]
```

#### F02-001 — Housing Structure Masters
```mermaid
flowchart TD
    A[Select a master] --> B[Maintain active values + hierarchy]
    B --> C[Approved values available to project/unit forms]
```

#### F02-002 — Charges & Document Type Masters
```mermaid
flowchart TD
    A[Configure a charge or document type] --> B[Set applicability/status]
    B --> C[Authorised forms consume the active configuration]
```

#### F02-003 — Notification Templates & System Parameters
```mermaid
flowchart TD
    A[Select a template or parameter] --> B[Edit approved content/value]
    B --> C[Validate]
    C --> D[Activate]
    D --> E[Review history]
```

#### F02-004 — Approval Workflow Configuration
```mermaid
flowchart TD
    A[Select a process type] --> B[Add & order approval levels]
    B --> C[Map eligible Posts to each level]
    C --> D[Define allowed actions]
    D --> E[Activate configuration]
```

#### F02-005 — Master Activate/Deactivate/Export
```mermaid
flowchart TD
    A[Search a master register] --> B[Review dependencies]
    B --> C[Activate/deactivate a value]
    C --> D[Export filtered results]
```

#### F12-006 — Notification Delivery Logging
```mermaid
flowchart TD
    A[Open the delivery log] --> B[Filter outcomes by source/channel/status]
    B --> C[Retry eligible failed events, or refer to source process]
```

#### F14-002 — Management Dashboard *(shared with Approver)*
```mermaid
flowchart TD
    A[Select Management Dashboard] --> B[Apply authorized filters]
    B --> C[Review reconciled KPIs]
    C --> D[Drill to an authorized register]
```

#### F15-001 — Migration Templates & Validation
```mermaid
flowchart TD
    A[Obtain the agreed migration template] --> B[Prepare & validate data]
    B --> C[Review exceptions before import]
```

#### F15-002 — Project/Unit Bulk Import
```mermaid
flowchart TD
    A[Select an approved project/unit batch] --> B[Validate relationships; import eligible records]
    B --> C[Resolve exceptions; retain batch result]
```

#### F15-003 — Booking/Applicant Bulk Import
```mermaid
flowchart TD
    A[Validate applicant/booking data against migrated inventory] --> B[Import & link eligible records]
    B --> C[Record exceptions/unresolved links for BDA decision]
```

#### F15-004 — Document Metadata Bulk Link
```mermaid
flowchart TD
    A[Supply digital files + agreed metadata] --> B[Validate target references; link eligible documents]
    B --> C[List unmatched files for resolution]
```

#### F15-005 — Trial/Final Reconciliation & Cutover
```mermaid
flowchart TD
    A[Run trial load & reconcile] --> B[Resolve agreed exceptions; verify samples]
    B --> C[Execute final load during cutover]
    C --> D[Record acceptance evidence]
```

---

## 2. Engineering Officer

#### F03-001 — Housing Project Register
```mermaid
flowchart TD
    A[Open Project Register] --> B[Create/edit project using active masters]
    B --> C[Record project details & planned availability]
    C --> D[Save for the configured lifecycle]
```

#### F03-002 — Project Documents & Media
```mermaid
flowchart TD
    A[Open a project] --> B[Upload or replace a classified document/media item]
    B --> C[Add description/version context]
    C --> D[Retrieve from the project record]
```

#### F03-004 — Project History & Search
```mermaid
flowchart TD
    A[Filter the Project Register] --> B[Open a project timeline]
    B --> C[Review change/approval/publication events]
    C --> D[Export results]
```

#### F04-001 — Unit Register (Flats/Villas)
```mermaid
flowchart TD
    A[Select a project] --> B[Create/edit a unit]
    B --> C[Capture flat/villa attributes & readiness]
    C --> D[View in the Unit Register]
```

#### F04-002 — Unit Pricing & Charges
```mermaid
flowchart TD
    A[Open unit financials view] --> B[Enter/update applicable amounts]
    B --> C[Review total cost]
    C --> D[Submit according to status controls]
```

#### F04-003 — Unit Documents & Media
```mermaid
flowchart TD
    A[Open a unit] --> B[Upload/classify a file]
    B --> C[Replace when necessary]
    C --> D[Retrieve current or prior file]
```

#### F04-005 — Post-Publish Unit Change Approval
```mermaid
flowchart TD
    A[Propose a material change on a published unit] --> B[Submit with reason]
    B --> C[Approvers act]
    C --> D[Approved change released with complete history]
```

#### F14-003 — Engineering Dashboard
```mermaid
flowchart TD
    A[Select Engineering Dashboard] --> B[Apply authorized filters]
    B --> C[Review reconciled KPIs]
    C --> D[Drill to authorized project/unit records]
```

---

## 3. Housing/Estate Officer

#### F05-001 — Housing Notification Create & Publish
```mermaid
flowchart TD
    A[Select an approved project] --> B[Compose notification: unit summary, prices, policies]
    B --> C[Attach/reference required material]
    C --> D[Submit for approval]
    D --> E[Publish after approval]
```

#### F05-002 — Notification Extend/Modify/Withdraw
```mermaid
flowchart TD
    A[Locate an active notification] --> B[Propose extend/modify/withdraw, with reason]
    B --> C[Obtain configured approval]
    C --> D[Visibility/status updates]
```

#### F06-001 — Citizen OTP Registration *(officer-assisted variant)*
```mermaid
flowchart TD
    A[Assist citizen with registration details] --> B[Support OTP verification]
    B --> C[Confirm portal terms acceptance]
    C --> D[Registered-account acknowledgement recorded]
```

#### F07-002 — Officer-Assisted Application Entry
```mermaid
flowchart TD
    A[Register or locate the citizen] --> B[Select published unit]
    B --> C[Record application details & scanned documents]
    C --> D[Capture required declarations]
    D --> E[Link online payment initiation path]
    E --> F[Submit for verification]
```

#### F07-003 — Application Verification & Approval
```mermaid
flowchart TD
    A[Open a pending application] --> B[Check details/documents]
    B --> C[Record verification findings]
    C --> D{Needs clarification?}
    D -->|Yes| E[Send clarification request]
    D -->|No| F[Recommend for approval]
    F --> G[Configured approver acts with remarks]
    G --> H[Approved or Rejected]
```

#### F09-001 — Allotment Letter Generation
```mermaid
flowchart TD
    A[Select eligible confirmed booking] --> B[Validate readiness]
    B --> C[Route/confirm required approval]
    C --> D[Generate allotment letter from approved template]
    D --> E[Release for citizen download]
    E --> F[Record any later reissue]
```

#### F10-001 — Voluntary Cancellation Request & Approval *(officer step)*
```mermaid
flowchart TD
    A[Citizen requests cancellation with reason] --> B[Officer reviews the request]
    B --> C[Routes for approval]
    C --> D{Approved?}
    D -->|Yes| E[Booking cancelled; release/refund work items created]
    D -->|No| F[Request closed]
```

#### F11-001 — NOC Request Capture *(officer path)*
```mermaid
flowchart TD
    A[Select linked booking/allotment] --> B[Start NOC request]
    B --> C[Provide bank, loan-ref, applicant, property, documents]
    C --> D[BHMS validates eligibility, creates NOC reference]
    D --> E[Routed for scrutiny]
```

#### F11-002 — NOC Scrutiny & Approval
```mermaid
flowchart TD
    A[NOC Desk opens submitted case] --> B[Verify linked record & documents]
    B --> C[Route through configured approval levels]
    C --> D{Decision}
    D -->|Needs clarification| A
    D -->|Final decision| E[Approved cases ready for letter issuance]
```

#### F11-003 — NOC Letter Issuance & Download
```mermaid
flowchart TD
    A[NOC Desk opens approved case] --> B[Check generated letter particulars]
    B --> C[Authorized officer issues the NOC]
    C --> D[Issuance recorded; issued copy available to permitted users]
```

#### F11-004 — NOC Reissue, Withdraw & History
```mermaid
flowchart TD
    A[Locate issued/active NOC case] --> B[Select reissue or withdrawal]
    B --> C[Capture reason; enforce configured authorization]
    C --> D[Action recorded; document availability updated]
    D --> E[Permitted parties notified]
```

---

## 4. Accounts Officer

#### F08-001 — Payment Dues, Ledger & Heads
```mermaid
flowchart TD
    A[Booking confirmed] --> B[Review applicable payment heads & due schedule]
    B --> C[Citizen sees payable amounts]
    C --> D[Settled payments update ledger & balance]
```

#### F08-002 — Online Payment Checkout & Status *(exception review)*
```mermaid
flowchart TD
    A[Citizen checkout returns pending/success/failure] --> B[Accounts views unresolved exceptions]
```

#### F08-003 — Payment Receipts & History *(register side)*
```mermaid
flowchart TD
    A[Payment settled; receipt released] --> B[Accounts searches the payment register]
    B --> C[Reviews reprint activity]
```

#### F08-005 — Accounts Reconciliation Views
```mermaid
flowchart TD
    A[Filter a settlement period] --> B[Review matched/exception records]
    B --> C[Open a discrepancy]
    C --> D[Record resolution remarks/follow-up status]
    D --> E[Export the reconciliation view]
```

#### F10-002 — Refund Calculation & Processing
```mermaid
flowchart TD
    A[Cancellation approved] --> B[Open the refund case]
    B --> C[Review paid amount & configured deduction]
    C --> D[Confirm or record authorised adjustment]
    D --> E[Mark through processing to completed]
    E --> F[Citizen tracks the outcome]
```

#### F14-004 — Accounts Dashboard
```mermaid
flowchart TD
    A[Select Accounts Dashboard] --> B[Apply authorized filters]
    B --> C[Review reconciled KPIs]
    C --> D[Drill to reconciliation register]
```

#### F14-007 — Financial, Refund & Cancellation Reports
```mermaid
flowchart TD
    A[Select a financial/refund/cancellation report] --> B[Apply project/date/status filters]
    B --> C[Results reconcile to payment & cancellation/refund source records]
```

---

## 5. Registration Officer

#### F09-002 — Draft Sale Deed (Generate/Revise/Approve)
```mermaid
flowchart TD
    A[Open a fully paid allotment] --> B[Generate draft using approved template + transaction data]
    B --> C[Review/revise with remarks]
    C --> D[Route selected version for approval]
    D --> E[Release approved draft for offline registration package]
    E --> F[Citizen download where enabled]
```

#### F09-003 — Offline Registration Record & Deed Upload
```mermaid
flowchart TD
    A[Open approved deed case after offline registration] --> B[Enter registration no./date, document/book numbers, SRO, stamp duty, charges]
    B --> C[Upload registered deed]
    C --> D[Validate completeness]
    D --> E[Mark registration completed]
```

---

## 6. Possession Officer

#### F09-004 — Possession Letter & Handover
```mermaid
flowchart TD
    A[Open a registration-completed case] --> B[Review full-payment, registration, document & readiness checks]
    B --> C[Generate possession letter]
    C --> D[Record handover date & acknowledgement]
    D --> E[Confirm completion]
```

---

## 7. Approver *(additive toggle, not a fixed desk)*

Approver isn't its own desk — it's a capability toggled on top of any Post, per module + level (`docs/01-ROLES-AND-POSTS-MATRIX.md` §2). Rather than repeat every owning-role diagram above, here's the one generic action-set every approval step in this system reduces to:

```mermaid
flowchart TD
    A[Open My Approvals queue for the toggled module] --> B[Open item pending decision]
    B --> C{Decision}
    C -->|Approve| D[Item proceeds to next stage]
    C -->|Reject| E[Item closed/returned]
    C -->|Send Back| F[Returned to originating officer]
    C -->|Hold| G[Held pending further information]
    C -->|Reassign/Delegate| H[Routed to another eligible Post]
    C -->|Request Clarification| I[Originator responds; item returns to queue]
```

This exact action set is what sits behind F03-003, F04-005, F05-001/002, F07-003, F09-001/002, F10-001, F11-002/004 above — look there for the module-specific context each queue item carries. Approver also has view access to F14-002 (Management Dashboard, above).

---

## 8. Auditor *(cross-cutting, read-only)*

```mermaid
flowchart TD
    A[Open any module as Auditor] --> B[Browse register/detail — read-only]
    B --> C[No create/edit/approve actions available]
    C --> D[Optionally open Access Audit Register — F01-006]
```

#### F14-006 — Standard Operational Reports
```mermaid
flowchart TD
    A[Choose a permitted report] --> B[Filter it]
    B --> C[Retrieve the reconciled result]
    C --> D[Review or export — F14-008]
```

#### F14-008 — PDF/Excel Export Framework
```mermaid
flowchart TD
    A[Open an authorized dashboard/report] --> B[Choose PDF or Excel export]
    B --> C[BHMS generates output with active filter context]
    C --> D[Export recorded]
```
*(Usable from any role's dashboard/report above — shown once here rather than repeated per role.)*

---

## 9. Citizen

#### F05-003 — Citizen Active-Notification Visibility
```mermaid
flowchart TD
    A[Open housing notification area] --> B[See active notifications]
    B --> C[Filter/select one]
    C --> D[Read project/unit summaries & terms]
    D --> E[Proceed to a supported portal action]
```

#### F06-001 — Citizen OTP Registration
```mermaid
flowchart TD
    A[Enter registration details] --> B[Request OTP on mobile]
    B --> C[Verify OTP within attempt window]
    C --> D[Accept portal terms]
    D --> E[Receive registered-account acknowledgement]
```

#### F06-002 — Citizen Profile, Login & Password
```mermaid
flowchart TD
    A[Sign in] --> B[Review profile completeness]
    B --> C{Action}
    C -->|Update details| D[Update contact/address/photo; confirm changes]
    C -->|Change password| E[Verify credentials; set new password]
```

#### F06-003 — Published Inventory Search & Compare
```mermaid
flowchart TD
    A[Filter published inventory: location/project/BHK/area/price/availability] --> B[Open unit details & media]
    B --> C[Select eligible units for comparison]
    C --> D[Proceed to registration or application]
```

#### F06-004 — Citizen Portal Shell & Ownership Isolation
```mermaid
flowchart TD
    A[Sign in] --> B[See personal landing page]
    B --> C[Navigate to application/payment/tracking/download/notification views]
    C --> D[Every linked record checked against the logged-in citizen]
```

#### F06-005 — Citizen Downloads & Status Tracking
```mermaid
flowchart TD
    A[Open My Housing] --> B[Select a personal application/booking]
    B --> C[View current milestone & history]
    C --> D[Download released artefacts]
    D --> E[Follow next action — payment or clarification response]
```

#### F07-001 — Online Application Submission
```mermaid
flowchart TD
    A[Select an eligible published unit] --> B[Review profile details]
    B --> C[Complete application declarations]
    C --> D[Upload required documents]
    D --> E[Accept terms]
    E --> F[Submit]
    F --> G[Receive application acknowledgement]
```

#### F07-006 — Booking Confirmation & Receipts
```mermaid
flowchart TD
    A[Booking confirmed] --> B[Confirmation artefact + receipt created]
    B --> C[Citizen downloads released copies]
```

#### F08-002 — Online Payment Checkout & Status
```mermaid
flowchart TD
    A[Open an eligible due] --> B[Review amount & payment head]
    B --> C[Start checkout]
    C --> D[Return to BHMS]
    D --> E[See pending/success/failure outcome]
```

#### F08-003 — Payment Receipts & History
```mermaid
flowchart TD
    A[Payment settled; BHMS releases receipt] --> B[Citizen reviews personal payment history]
    B --> C[Downloads the receipt]
```

#### F10-001 — Voluntary Cancellation Request & Approval *(citizen step)*
```mermaid
flowchart TD
    A[Request cancellation from an eligible personal booking] --> B[State reason; attach evidence if required]
    B --> C[Officer reviews & routes for approval]
    C --> D{Approved?}
    D -->|Yes| E[Booking cancelled; release/refund initiated]
    D -->|No| F[Request closed]
```

#### F11-001 — NOC Request Capture *(citizen path)*
```mermaid
flowchart TD
    A[Select linked booking/allotment] --> B[Start NOC request]
    B --> C[Provide bank/loan/applicant/property details + documents]
    C --> D[BHMS validates & creates NOC reference]
    D --> E[Routed for scrutiny]
```

#### F12-004 — OTP Notification Flow
```mermaid
flowchart TD
    A[Start registration or verification] --> B[Receive OTP on registered mobile]
    B --> C[Enter code before expiry]
    C --> D[Outcome recorded]
```

#### F13-003 — DigiLocker Connector *(optional)*
```mermaid
flowchart TD
    A[Provide consent for DigiLocker access] --> B[BHMS retrieves eligible selected documents]
    B --> C[Citizen-approved document linked to the owning case]
```

#### F13-004 — Aadhaar eKYC Connector *(optional)*
```mermaid
flowchart TD
    A[Start eligible verification journey; provide consent] --> B[BHMS requests eKYC verification]
    B --> C[Verified/failed outcome recorded]
```

#### F14-005 — Citizen Dashboard
```mermaid
flowchart TD
    A[Select Citizen Dashboard] --> B[Apply authorized filters]
    B --> C[Review personal KPIs — status, balances, alerts]
    C --> D[Drill to an authorized personal record]
```

---

## 10. System *(automated — no clicks, included for completeness)*

These run on a schedule or in response to an event; no identity clicks through them, but they're the steps that make the citizen- and officer-facing flows above actually resolve.

#### F01-005 — Citizen Credential Linkage
```mermaid
flowchart TD
    A[Module 06 verifies registration] --> B[System links citizen profile to credential]
    B --> C[Access enabled/disabled as authorised]
    C --> D[Linkage history retained]
```

#### F07-004 — First-Come Booking Confirmation
```mermaid
flowchart TD
    A[Approval + successful booking payment signal] --> B[System evaluates active unit state]
    B --> C[Creates booking; marks unit Booked]
    C --> D[Calculates balance due date]
    D --> E[Publishes confirmation]
    E --> F[Prevents a second current booking]
```

#### F07-005 — Concurrent-Booking Exclusivity Controls
```mermaid
flowchart TD
    A[Booking-eligible application gets a successful payment signal] --> B[Booking action checks live unit state]
    B --> C[Permits one winning confirmation]
    C --> D[Returns unavailable outcome to later attempts]
    D --> E[Records the contention event]
```

#### F08-004 — Payment Due Reminders
```mermaid
flowchart TD
    A[Scheduled process reviews open dues vs. reminder windows] --> B[Creates eligible reminder events]
    B --> C[Sends through Module 12]
    C --> D[Exposes delivery/outcome history to officers]
```

#### F10-003 — Auto-Cancellation for Non-Payment
```mermaid
flowchart TD
    A[Scheduled process finds bookings unpaid beyond threshold] --> B[Verifies no valid exception/completion applies]
    B --> C[Records auto-cancellation reason]
    C --> D[Updates booking state]
    D --> E[Starts inventory release]
    E --> F[Notifies citizen]
```

#### F10-004 — Inventory Release, Notifications & Handoff
```mermaid
flowchart TD
    A[Voluntary approval or auto-cancellation occurs] --> B[Release process verifies cancellation outcome]
    B --> C[Changes unit from Booked to Available]
    C --> D[Records the release event]
    D --> E[Updates portal availability]
    E --> F[Sends notices]
```

#### F12-001 — In-App & Portal Notification Framework
```mermaid
flowchart TD
    A[BHMS event creates an in-app notification] --> B[Authorized recipient views it in the portal]
    B --> C[Read status & delivery outcome retained]
```

#### F12-002 — SMS Dispatch Service
```mermaid
flowchart TD
    A[Source process raises a configured event] --> B[BHMS renders SMS template, sends via provider]
    B --> C[Delivery outcome logged]
```

#### F12-003 — Email Dispatch Service
```mermaid
flowchart TD
    A[Configured process event triggers email preparation] --> B[BHMS renders template, submits to mail service]
    B --> C[Status logged for operational review]
```

#### F12-005 — Process/Event Alert Orchestration
```mermaid
flowchart TD
    A[Owning module publishes a process event] --> B[Orchestration resolves template, recipients, channels]
    B --> C[Dispatch initiated]
    C --> D[Outcome correlated to the source event]
```

#### F13-001 — Payment Gateway Connector
```mermaid
flowchart TD
    A[Module 08 requests payment initiation] --> B[Gateway returns supported payment journey]
    B --> C[BHMS verifies callback/status]
    C --> D[Hands outcome to owning payment process]
```

#### F13-002 — Integration Auth, Callback & Reconciliation
```mermaid
flowchart TD
    A[External connector authenticates/returns outcome] --> B[BHMS correlates to originating request]
    B --> C[Authorized user reviews unmatched/failed cases]
```

---

**Next doc:** `docs/10-COMPONENT-LIBRARY.md` — the reusable UI primitives (Button, Table, Filter, Timeline, Charts, etc.) every module's screens compose from, with Props/Variants/Usage/Accessibility per component.
