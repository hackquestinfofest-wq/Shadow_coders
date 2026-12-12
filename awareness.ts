export type ShieldLanguage = "en" | "hi" | "mr" | "kok";

export type AwarenessTab =
  | "check"
  | "alerts"
  | "guardian"
  | "learn"
  | "emergency";

export type CheckToolId = "qr" | "upi" | "message" | "website";

export type IdentifierType = "upi" | "phone" | "website" | "email";

export type RegistryRiskStatus =
  | "No Known Reports"
  | "Caution"
  | "Elevated Concern"
  | "Official Warning"
  | "Unable to Verify";

export type ScannerInputSource = "camera" | "image" | "link" | "manual";

export type DetectedScannerInputKind =
  | "upi_qr"
  | "website_qr"
  | "upi_link"
  | "manual_upi"
  | "http_url"
  | "plain_text"
  | "dangerous_payload"
  | "invalid";

export type QrSafetyTier = "green" | "yellow" | "red" | "grey";

export type QrSafetyLabel =
  | "No Known Threats Detected"
  | "Suspicious QR Code"
  | "Dangerous QR Code"
  | "Unable to Verify";

export interface UpiPaymentDetails {
  rawInput: string;
  inputKind: DetectedScannerInputKind;
  detectedInputLabelKey: string;
  isValidPaymentRequest: boolean;
  recipientUpiId: string | null;
  recipientName: string | null;
  requestedAmount: number | null;
  amountFormatted: string;
  currency: string | null;
  transactionNote: string | null;
  transactionRef: string | null;
  extractedUrl: string | null;
  extractedPhone?: string | null;
  extractedEmail?: string | null;
  plainTextSubtype?: "wifi" | "email" | "phone" | "text" | null;
  duplicateParams?: string[];
  scheme?: string | null;
  isProhibitedPayload?: boolean;
  securityReasons?: string[];
  inconsistencyFlags?: string[];
  parseErrorKey: string | null;
}

export interface ScamRegistryRecord {
  id: string;
  identifierType: IdentifierType;
  identifier: string;
  normalizedIdentifier: string;
  scamCategory: string;
  reportedLossInr: number;
  location: string;
  incidentDate: string;
  description: string;
  riskStatus: Exclude<
    RegistryRiskStatus,
    "No Known Reports" | "Official Warning" | "Unable to Verify"
  >;
  isUserSubmittedDemo?: boolean;
}

export interface RegistrySearchSummary {
  query: string;
  identifierType: IdentifierType;
  records: ScamRegistryRecord[];
  totalReports: number;
  deduplicatedIncidentCount?: number;
  combinedLossInr: number;
  locations: string[];
  categories: string[];
  lastReportedDate: string | null;
  status: RegistryRiskStatus;
  guidanceKey: string;
  verificationSource?: string;
  errorMessage?: string | null;
}

export interface NewScamReportInput {
  identifierType: IdentifierType;
  identifier: string;
  scamCategory: string;
  amountLostInr: number;
  location: string;
  incidentDate: string;
  description: string;
  screenshotName?: string;
}

export type MessageCheckStatus =
  | "none"
  | "some"
  | "multiple"
  | "unable";

export interface MessageWarningRuleMatch {
  id: string;
  titleKey: string;
  explanationKey: string;
  fallbackTitle: string;
  fallbackExplanation: string;
}

export interface MessageAnalysisResult {
  status: MessageCheckStatus;
  statusKey: string;
  matches: MessageWarningRuleMatch[];
  recommendedActionKey: string;
  fallbackAction: string;
}

export interface WebsiteWarningIndicator {
  id: string;
  titleKey: string;
  explanationKey: string;
  fallbackTitle: string;
  fallbackExplanation: string;
}

export interface WebsiteAnalysisResult {
  isValidFormat: boolean;
  enteredAddress: string;
  extractedDomain: string | null;
  usesHttps: boolean;
  indicators: WebsiteWarningIndicator[];
  registrySummary: RegistrySearchSummary | null;
  recommendationsKeys: string[];
  errorKey: string | null;
}

export type UrlReputationVerdict =
  | "No Known Threats Detected"
  | "Suspicious Link"
  | "Known Dangerous Link"
  | "Unable to Verify";

export interface UrlReputationProviderInfo {
  provider: "google_safe_browsing" | "google_web_risk";
  configured: boolean;
  verified: boolean;
  threatTypes: string[];
  cached: boolean;
  checkedAt: string;
  statusCode: number;
  error: string | null;
}

export interface UrlReputationCheckResponse {
  status: UrlReputationVerdict;
  enteredAddress: string;
  extractedDomain: string | null;
  usesHttps: boolean;
  sensitiveWarning?: boolean;
  requiresSensitiveConsent?: boolean;
  structural: WebsiteAnalysisResult;
  registry: RegistrySearchSummary | null;
  provider: UrlReputationProviderInfo;
  verificationSource: string;
  recommendations: string[];
  error: string | null;
}

export interface GuardianMember {
  id: string;
  displayName: string;
  relationship: string;
  contactHint: string;
  status: "pending" | "linked";
  invitedAt: string;
  isMockAccount: true;
}

export interface GuardianNotificationPrefs {
  highRiskQr: boolean;
  registryMatches: boolean;
  urgentChecks: boolean;
}

export type GuardianResponseChoice =
  | "pending"
  | "recommend_stop"
  | "recommend_verify"
  | "contact_me"
  | "reviewed";

export interface GuardianAssistanceRequest {
  id: string;
  userDisplayName: string;
  guardianId: string;
  guardianName: string;
  category: string;
  requestedAmountInr: number | null;
  maskedIdentifier: string;
  warningReason: string;
  requestedAt: string;
  responseStatus: GuardianResponseChoice;
  isSimulated: true;
}

export interface GoaCommunityAlert {
  id: string;
  scamName: string;
  category: string;
  affectedLocation: string;
  publishedAt: string;
  shortDescription: string;
  warningSigns: string[];
  safetyPrecautions: string[];
  verificationStatus: "Demonstration Alert — Not an Official Warning";
  source: string;
}

export interface AwarenessCardItem {
  id: string;
  title: string;
  shortSummary: string;
  whatIsIt: string;
  howItHappens: string;
  howToRecognize: string[];
  howToProtect: string[];
  ifVictim: string;
  fictionalExample: string;
}

export interface ScamScenarioOption {
  id: string;
  label: string;
  isSafe: boolean;
  feedback: string;
}

export interface ScamScenarioItem {
  id: string;
  topic: string;
  prompt: string;
  options: ScamScenarioOption[];
  correctResponse: string;
  explanation: string;
  precaution: string;
}

export interface FakeMessageHotspot {
  id: string;
  label: string;
  category: string;
  snippet: string;
  explanation: string;
}

export interface FakeMessageDemoItem {
  id: string;
  channel:
    | "WhatsApp Message"
    | "SMS Message"
    | "Payment Request"
    | "Suspicious Application Attachment"
    | "Fake Government Notification";
  senderLabel: string;
  timestampLabel: string;
  bodyText: string;
  attachmentLabel?: string;
  nonFunctionalLinkLabel?: string;
  hotspots: FakeMessageHotspot[];
}

export interface DailySafetyTipItem {
  id: string;
  context: string;
  text: string;
}

export interface AwarenessVideoItem {
  id: string;
  topic: string;
  title: string;
  description: string;
  duration: string;
  language: string;
  subtitlesAvailable: boolean;
  sourceAttribution: string;
  videoAssetUrl: string | null;
  subtitles: Array<{ time: string; text: string }>;
  transcript: string[];
  textLessonPoints: string[];
}
