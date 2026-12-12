export type AppView = "landing" | "auth" | "citizen" | "investigator" | "awareness";

export type CaseStatus =
  | "Submitted"
  | "Receipt Checked"
  | "Linked in Fraud DNA"
  | "Public Alert Issued"
  | "Resolved";

export interface CyberCase {
  id: string;
  title: string;
  category: string;
  reportedBy: string;
  language: "English" | "Hindi" | "Marathi" | "Konkani";
  incidentDate: string;
  amountInr: number;
  transactionIdTyped: string;
  transactionIdReceipt: string;
  hasTransactionMismatch: boolean;
  suspectUpi: string;
  suspectPhone: string;
  suspectUrl: string;
  evidenceHash: string;
  evidenceFileName: string;
  narrative: string;
  status: CaseStatus;
  createdAt: string;
}

export interface AwarenessAlert {
  id: string;
  title: string;
  category: string;
  severity: "High" | "Advisory";
  summary: string;
  redFlags: string[];
  whatToDo: string;
  publishedAt: string;
  linkedCaseCount: number;
}

export interface ScamGuide {
  id: string;
  title: string;
  audienceNote: string;
  howItWorks: string;
  warningSigns: string[];
  safeAction: string;
}

export interface SafetyTip {
  id: string;
  quote: string;
  context: string;
}
