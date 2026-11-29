export type ConnectorMode = "sandbox" | "production";
export type ConnectorHealth = "healthy" | "degraded" | "down";

export interface ConnectorCredentialField {
  label: string;
  maskedValue: string;
}

export interface Connector {
  id: string;
  name: string;
  mode: ConnectorMode;
  health: ConnectorHealth;
  lastCallbackAt: string;
  credentialFields: ConnectorCredentialField[];
}

export type ReconciliationExceptionStatus = "unmatched" | "failed";

export interface ReconciliationEvidenceEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  note?: string;
}

export interface ReconciliationException {
  id: string;
  connectorId: string;
  correlationRef: string;
  /** The originating BHMS request (booking, consent, verification) this callback should trace back to — F13-002 "correlate to the originating request". */
  originatingRequestRef: string;
  status: ReconciliationExceptionStatus;
  occurredAt: string;
  detail: string;
  evidence: ReconciliationEvidenceEntry[];
}

export interface DigiLockerPermittedDocumentType {
  id: string;
  label: string;
  permitted: boolean;
}

export type DigiLockerRetrievalStatus = "retrieved" | "failed" | "consent-pending";

export interface DigiLockerConsentRecord {
  id: string;
  citizenRef: string;
  documentType: string;
  status: DigiLockerRetrievalStatus;
  timestamp: string;
}

export interface AadhaarEkycVerificationPurpose {
  id: string;
  label: string;
  permitted: boolean;
}

export type AadhaarEkycOutcomeStatus = "verified" | "failed" | "consent-pending";

export interface AadhaarEkycOutcomeRecord {
  id: string;
  citizenRef: string;
  purpose: string;
  status: AadhaarEkycOutcomeStatus;
  timestamp: string;
}

/** F13-001/F13-003/F13-004 connectors — Phase-3 stub, display-only (docs/07-BUILD-SEQUENCE.md). */
export const CONNECTORS: Connector[] = [
  {
    id: "CONN-PGW",
    name: "Payment Gateway",
    mode: "sandbox",
    health: "healthy",
    lastCallbackAt: "2026-07-23T14:12:00Z",
    credentialFields: [
      { label: "API Key", maskedValue: "sk_test_••••••••7f3a" },
      { label: "Webhook Secret", maskedValue: "whsec_••••••••91bc" },
      { label: "Merchant ID", maskedValue: "MID-••••2201" },
    ],
  },
  {
    id: "CONN-DIGILOCKER",
    name: "DigiLocker",
    mode: "sandbox",
    health: "degraded",
    lastCallbackAt: "2026-07-21T09:47:00Z",
    credentialFields: [
      { label: "Client ID", maskedValue: "dl-client-••••44a1" },
      { label: "Client Secret", maskedValue: "••••••••••••c9d2" },
    ],
  },
  {
    id: "CONN-AADHAAR-EKYC",
    name: "Aadhaar eKYC",
    mode: "production",
    health: "down",
    lastCallbackAt: "2026-07-18T11:03:00Z",
    credentialFields: [
      { label: "AUA Code", maskedValue: "AUA-••••7790" },
      { label: "License Key", maskedValue: "••••••••••••e14f" },
    ],
  },
];

/** F13-002 — unmatched/failed callback exceptions awaiting reconciliation review. */
export const RECONCILIATION_EXCEPTIONS: ReconciliationException[] = [
  {
    id: "RCX-0001",
    connectorId: "CONN-PGW",
    correlationRef: "GW-REF-88213",
    originatingRequestRef: "BKG-30001",
    status: "unmatched",
    occurredAt: "2026-07-23T14:12:00Z",
    detail: "Callback received with no matching payment intent.",
    evidence: [
      {
        id: "EV-0001-1",
        timestamp: "2026-07-23T14:12:00Z",
        actor: "System",
        action: "Callback received",
        note: "Gateway posted GW-REF-88213; no open payment intent matched BKG-30001.",
      },
    ],
  },
  {
    id: "RCX-0002",
    connectorId: "CONN-DIGILOCKER",
    correlationRef: "DL-REQ-33207",
    originatingRequestRef: "CONSENT-77410",
    status: "failed",
    occurredAt: "2026-07-21T09:47:00Z",
    detail: "Consent token expired before retrieval completed.",
    evidence: [
      {
        id: "EV-0002-1",
        timestamp: "2026-07-21T09:47:00Z",
        actor: "System",
        action: "Retrieval failed",
        note: "Consent token for CONSENT-77410 expired mid-retrieval.",
      },
    ],
  },
  {
    id: "RCX-0003",
    connectorId: "CONN-AADHAAR-EKYC",
    correlationRef: "EKYC-REQ-51190",
    originatingRequestRef: "VERIFY-90042",
    status: "failed",
    occurredAt: "2026-07-18T11:03:00Z",
    detail: "Provider returned an authenticity failure on status inquiry.",
    evidence: [
      {
        id: "EV-0003-1",
        timestamp: "2026-07-18T11:03:00Z",
        actor: "System",
        action: "Status inquiry failed",
        note: "Provider authenticity check failed for VERIFY-90042.",
      },
    ],
  },
];

/** F13-003 — permitted mapping: which document types DigiLocker is authorized to retrieve. Manual upload remains the mandatory baseline regardless of this setting. */
export const DIGILOCKER_PERMITTED_DOCUMENT_TYPES: DigiLockerPermittedDocumentType[] = [
  { id: "DOC-AADHAAR", label: "Aadhaar Card", permitted: true },
  { id: "DOC-PAN", label: "PAN Card", permitted: true },
  { id: "DOC-CASTE", label: "Caste Certificate", permitted: false },
  { id: "DOC-INCOME", label: "Income Certificate", permitted: false },
  { id: "DOC-ADDRESS", label: "Address Proof", permitted: true },
];

/** F13-003 — consent/outcome history for citizen-authorized DigiLocker retrievals. */
export const DIGILOCKER_CONSENT_RECORDS: DigiLockerConsentRecord[] = [
  {
    id: "DLC-0001",
    citizenRef: "CIT-3001",
    documentType: "Aadhaar Card",
    status: "retrieved",
    timestamp: "2026-07-22T10:15:00Z",
  },
  {
    id: "DLC-0002",
    citizenRef: "CIT-3014",
    documentType: "PAN Card",
    status: "retrieved",
    timestamp: "2026-07-21T16:40:00Z",
  },
  {
    id: "DLC-0003",
    citizenRef: "CIT-3022",
    documentType: "Address Proof",
    status: "failed",
    timestamp: "2026-07-21T09:47:00Z",
  },
  {
    id: "DLC-0004",
    citizenRef: "CIT-3030",
    documentType: "Aadhaar Card",
    status: "consent-pending",
    timestamp: "2026-07-20T12:05:00Z",
  },
];

/** F13-004 — eligible-purpose selection: which citizen journeys may trigger Aadhaar eKYC verification. Manual registration remains the baseline unless BDA formally approves otherwise. */
export const AADHAAR_EKYC_VERIFICATION_PURPOSES: AadhaarEkycVerificationPurpose[] = [
  { id: "PURPOSE-BOOKING", label: "Booking Identity Verification", permitted: true },
  { id: "PURPOSE-REGISTRATION", label: "Registration Identity Verification", permitted: true },
  { id: "PURPOSE-POSSESSION", label: "Possession Identity Verification", permitted: false },
];

/** F13-004 — consent/outcome history for citizen-authorized Aadhaar eKYC verifications. */
export const AADHAAR_EKYC_OUTCOME_RECORDS: AadhaarEkycOutcomeRecord[] = [
  {
    id: "EKC-0001",
    citizenRef: "CIT-3001",
    purpose: "Booking Identity Verification",
    status: "verified",
    timestamp: "2026-07-22T11:20:00Z",
  },
  {
    id: "EKC-0002",
    citizenRef: "CIT-3018",
    purpose: "Registration Identity Verification",
    status: "verified",
    timestamp: "2026-07-20T15:05:00Z",
  },
  {
    id: "EKC-0003",
    citizenRef: "CIT-3026",
    purpose: "Booking Identity Verification",
    status: "failed",
    timestamp: "2026-07-18T11:03:00Z",
  },
  {
    id: "EKC-0004",
    citizenRef: "CIT-3033",
    purpose: "Registration Identity Verification",
    status: "consent-pending",
    timestamp: "2026-07-17T09:30:00Z",
  },
];
