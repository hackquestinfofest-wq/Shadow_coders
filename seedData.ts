import type { AwarenessAlert, CyberCase, SafetyTip, ScamGuide } from "../types/cyberresolve";

export const INITIAL_CASES: CyberCase[] = [
  {
    id: "CR-1042",
    title: "UPI Refund Helpdesk Impersonation",
    category: "UPI / Payment Fraud",
    reportedBy: "Asha Kulkarni (Pune)",
    language: "Marathi",
    incidentDate: "2026-12-08",
    amountInr: 14500,
    transactionIdTyped: "123456789013",
    transactionIdReceipt: "123456789012",
    hasTransactionMismatch: true,
    suspectUpi: "helpdesk.pay@okaxis",
    suspectPhone: "+91 98200 11142",
    suspectUrl: "http://refund-support-desk.in/claim",
    evidenceHash: "9f8a71b0c43e2219d8e5f102a74d8b30a45c91e6f2b384d1a09c7e41c2",
    evidenceFileName: "upi_payment_receipt_1042.png",
    narrative:
      "Caller posed as electricity bill support and sent a collect request to process a duplicate bill refund. Entered UPI PIN thinking money would be credited.",
    status: "Linked in Fraud DNA",
    createdAt: "2026-12-08T10:15:00Z",
  },
  {
    id: "CR-1058",
    title: "Fake Traffic Challan SMS Payment Link",
    category: "Fake Traffic Challan",
    reportedBy: "Ramesh Naik (Panaji)",
    language: "Konkani",
    incidentDate: "2026-12-09",
    amountInr: 2500,
    transactionIdTyped: "438910229841",
    transactionIdReceipt: "438910229841",
    hasTransactionMismatch: false,
    suspectUpi: "helpdesk.pay@okaxis",
    suspectPhone: "+91 98200 11142",
    suspectUrl: "http://echallan-parivahan-pay.co/fine",
    evidenceHash: "4c12e9b80d7a65c1e34f9201b5678a90c1d2e3f4a5b6c7d8e9f01234a1",
    evidenceFileName: "challan_sms_screenshot.jpg",
    narrative:
      "Received an SMS claiming pending court challan for over-speeding with an immediate payment link asking for UPI settlement within 2 hours.",
    status: "Linked in Fraud DNA",
    createdAt: "2026-12-09T14:40:00Z",
  },
  {
    id: "CR-1061",
    title: "Merchant Cashback Verification Scam",
    category: "UPI / Payment Fraud",
    reportedBy: "Sunita Deshmukh (Nagpur)",
    language: "Hindi",
    incidentDate: "2026-12-10",
    amountInr: 8999,
    transactionIdTyped: "601928374655",
    transactionIdReceipt: "601928374654",
    hasTransactionMismatch: true,
    suspectUpi: "helpdesk.pay@okaxis",
    suspectPhone: "+91 97654 33810",
    suspectUrl: "http://reward-claim-upi.net/verify",
    evidenceHash: "7d3e881a54f902c112ab4480e9123456f7890abc123def4567890abc11",
    evidenceFileName: "bank_debit_alert_1061.png",
    narrative:
      "Received a phone call promising festival cashback. Scammer asked to scan a QR code and approve a payment request.",
    status: "Public Alert Issued",
    createdAt: "2026-12-10T09:20:00Z",
  },
];

export const INITIAL_ALERTS: AwarenessAlert[] = [
  {
    id: "ALT-201",
    title: "Fake Traffic Challan & UPI Refund Cluster",
    category: "UPI & SMS Phishing",
    severity: "High",
    summary:
      "Multiple reports linked the same UPI handle (helpdesk.pay@okaxis) across bogus traffic e-challan SMS links and utility refund calls.",
    redFlags: [
      "Links using unofficial domains like .co or .in instead of parivahan.gov.in",
      "Urgent threats of immediate license suspension or court notice within 2 hours",
      "Asking you to enter your UPI PIN to receive a refund or verify an account",
    ],
    whatToDo:
      "Verify traffic fines only on echallan.parivahan.gov.in. If money is debited, call 1930 immediately.",
    publishedAt: "2026-12-10",
    linkedCaseCount: 3,
  },
  {
    id: "ALT-202",
    title: "Utility Bill Disconnection & Screen-Share Calls",
    severity: "Advisory",
    category: "Impersonation Fraud",
    summary:
      "Fraudsters send messages warning that electricity or gas will be cut off tonight, urging victims to call a mobile number and install remote support apps.",
    redFlags: [
      "Personal 10-digit mobile numbers listed as official electricity board helplines",
      "Requests to install AnyDesk, QuickSupport, or TeamViewer for bill updates",
    ],
    whatToDo:
      "Never install remote screen-sharing apps for strangers. Check your bill status only in your official provider app.",
    publishedAt: "2026-12-09",
    linkedCaseCount: 2,
  },
];

export const DAILY_SAFETY_TIPS: SafetyTip[] = [
  {
    id: "tip-1",
    quote:
      "Never enter your UPI PIN to receive money. A PIN is only required when money leaves your account.",
    context: "UPI & Digital Payments",
  },
  {
    id: "tip-2",
    quote:
      "Police, CBI, or customs officers never conduct a 'Digital Arrest' or ask for bail transfers over WhatsApp video calls.",
    context: "Impersonation Prevention",
  },
  {
    id: "tip-3",
    quote:
      "Official Indian government portals end in .gov.in or .nic.in. Never tap shortened links in urgent SMS messages.",
    context: "Link & SMS Hygiene",
  },
  {
    id: "tip-4",
    quote:
      "If you lose money to cyber fraud, the first 60 minutes are critical. Call the National Cybercrime Helpline 1930 immediately.",
    context: "Golden Hour Response",
  },
];

export const SCAM_GUIDES: ScamGuide[] = [
  {
    id: "guide-upi",
    title: "UPI Refund & QR Code Traps",
    audienceNote: "Plain-spoken guide for everyday digital payments",
    howItWorks:
      "Scammers pretend to send you a refund, cashback, or buyer advance. They send a 'Pay' or 'Collect' request or a QR code and claim you must enter your UPI PIN to receive the money.",
    warningSigns: [
      "The screen says 'You are paying' or asks for your 4/6-digit UPI PIN",
      "The caller keeps you on the phone and rushes you to tap Accept quickly",
      "A stranger offers to pay a deposit for something you listed online",
    ],
    safeAction:
      "Decline the request immediately. Receiving money on UPI never requires scanning a QR code or typing a PIN.",
  },
  {
    id: "guide-challan",
    title: "Fake Traffic Challan & Parcel SMS",
    audienceNote: "Spotting bogus delivery and fine notifications",
    howItWorks:
      "An SMS arrives claiming your vehicle has an unpaid fine or a courier package is held at customs, along with a clickable web link or APK file download.",
    warningSigns: [
      "Web address is not an official .gov.in website",
      "The message asks you to download an .apk Android file",
      "Sent from an ordinary 10-digit mobile number rather than a verified sender ID",
    ],
    safeAction:
      "Do not tap the link or install any file. Open the official Parivahan website directly in your browser.",
  },
  {
    id: "guide-arrest",
    title: "Digital Arrest & Authority Impersonation",
    audienceNote: "Protecting seniors and families from fear-based scams",
    howItWorks:
      "Fraudsters impersonate police, telecom officers, or courier staff, claiming your Aadhaar or SIM is linked to a crime and demanding you stay on a video call while transferring 'verification funds'.",
    warningSigns: [
      "Caller demands you stay isolated on Skype or WhatsApp video",
      "Demands money transfer to a 'RBI safe account' for verification",
      "Threatens immediate arrest unless paid within minutes",
    ],
    safeAction:
      "Hang up calmly. No law enforcement agency conducts video interrogations or clears your name via bank transfers. Call 1930 or talk to a family member.",
  },
  {
    id: "guide-kyc",
    title: "Bank KYC & SIM Suspension Warnings",
    audienceNote: "Verifying account alerts safely",
    howItWorks:
      "Messages warn that your bank account, PAN, or mobile SIM will be blocked today unless you update KYC through a link or share an OTP.",
    warningSigns: [
      "Asks for your 6-digit OTP, debit card CVV, or netbanking password",
      "Threatens account freeze at midnight",
    ],
    safeAction:
      "Visit your bank branch or call the customer care number printed on the back of your debit card.",
  },
];

export const SAMPLE_SUSPICIOUS_MESSAGES = [
  {
    label: "Traffic Challan SMS",
    text: "URGENT: Your vehicle MH12AB4421 has an unpaid court challan of Rs. 2,500. Pay immediately at http://echallan-parivahan-pay.co/fine or driving license will be suspended today.",
  },
  {
    label: "UPI Refund Call Text",
    text: "Your electricity bill refund of Rs. 1,450 is approved. Open your UPI app, tap Accept on helpdesk.pay@okaxis and enter your UPI PIN to credit amount to your bank.",
  },
  {
    label: "Bank KYC Freeze Alert",
    text: "Dear Customer, your SBI YONO KYC expired today. Update PAN & share OTP at http://sbi-kyc-update-now.in/verify within 30 mins to avoid block.",
  },
];
