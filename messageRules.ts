import type {
  MessageAnalysisResult,
  MessageWarningRuleMatch,
} from "../types/awareness";

interface MessageRuleDefinition {
  id: string;
  titleKey: string;
  explanationKey: string;
  fallbackTitle: string;
  fallbackExplanation: string;
  test: (text: string) => boolean;
}

const SAFE_NEGATION_OTP =
  /(?:never|do not|don't|avoid)\s+(?:share|disclose|tell|give|forward)\s+(?:your\s+|any\s+)?(?:otp|password|upi\s*pin|pin)/i;

const MESSAGE_RULES: MessageRuleDefinition[] = [
  {
    id: "electricity_threat",
    titleKey: "messageChecker.rules.electricityThreat.title",
    explanationKey: "messageChecker.rules.electricityThreat.explanation",
    fallbackTitle: "Threatening language — Creates fear.",
    fallbackExplanation:
      "Threatens power disconnection unless you act immediately. Electricity boards do not ask you to call personal numbers or install files.",
    test: (text) =>
      /(electricity|power|meter|bijli|mseb|ged)\b/i.test(text) &&
      /(disconnect|cut\s*off|suspend|terminated|stopped)/i.test(text),
  },
  {
    id: "arrest_threat",
    titleKey: "messageChecker.rules.arrestThreat.title",
    explanationKey: "messageChecker.rules.arrestThreat.explanation",
    fallbackTitle: "Threatening authority claim — Creates fear.",
    fallbackExplanation:
      "Threatens arrest, police action, or a court warrant. Law enforcement never conducts 'Digital Arrest' or demands money over phone or video calls.",
    test: (text) =>
      /(digital\s*arrest|arrest\s*warrant|police\s*case|cbi|ncb|customs\s*seized|court\s*notice|legal\s*action|warrant\s*issued)/i.test(
        text
      ),
  },
  {
    id: "account_suspension",
    titleKey: "messageChecker.rules.accountSuspension.title",
    explanationKey: "messageChecker.rules.accountSuspension.explanation",
    fallbackTitle: "Account suspension threat — Creates panic.",
    fallbackExplanation:
      "Claims your bank account, PAN, KYC, or SIM card will be blocked or suspended unless you verify right away.",
    test: (text) =>
      /(account|bank|kyc|sim|card|pan|aadhaar|wallet|license)\b/i.test(text) &&
      /(suspend|blocked|freeze|frozen|deactivat|expir|closed|terminate)/i.test(text),
  },
  {
    id: "artificial_urgency",
    titleKey: "messageChecker.rules.artificialUrgency.title",
    explanationKey: "messageChecker.rules.artificialUrgency.explanation",
    fallbackTitle: "Urgent deadline — Pressures you to act quickly.",
    fallbackExplanation:
      "Uses tight deadlines like 'tonight', 'immediately', or 'within minutes' so you do not stop to verify.",
    test: (text) =>
      /\b(immediately|urgent|tonight|today\s*only|within\s*\d+\s*(min|mins|minute|minutes|hr|hrs|hour|hours)|last\s*warning|final\s*notice|act\s*now)\b/i.test(
        text
      ),
  },
  {
    id: "unknown_apk",
    titleKey: "messageChecker.rules.unknownApk.title",
    explanationKey: "messageChecker.rules.unknownApk.explanation",
    fallbackTitle: "Unknown application — Could be dangerous.",
    fallbackExplanation:
      "Asks you to install an APK or external file. Unknown APK files can steal OTPs, banking credentials, and device access.",
    test: (text) =>
      /(\.apk\b|attached\s*(apk|app|application)|install\s*(the\s*)?(attached|apk|app\s*file)|download\s*(the\s*)?(apk|app\s*from\s*link))/i.test(
        text
      ),
  },
  {
    id: "remote_access",
    titleKey: "messageChecker.rules.remoteAccess.title",
    explanationKey: "messageChecker.rules.remoteAccess.explanation",
    fallbackTitle: "Remote-access app request — Gives full phone control.",
    fallbackExplanation:
      "Asks you to install AnyDesk, TeamViewer, QuickSupport, or RustDesk so a stranger can view or control your screen.",
    test: (text) =>
      /\b(anydesk|teamviewer|quicksupport|rustdesk|screen\s*share|remote\s*(access|support)\s*app)\b/i.test(
        text
      ),
  },
  {
    id: "upi_pin_receive",
    titleKey: "messageChecker.rules.upiPinReceive.title",
    explanationKey: "messageChecker.rules.upiPinReceive.explanation",
    fallbackTitle: "UPI PIN trap — PIN is never needed to receive money.",
    fallbackExplanation:
      "Asks you to enter your UPI PIN, scan a QR code, or accept a collect request to receive a refund, cashback, or prize.",
    test: (text) =>
      (/(upi\s*pin|pin|scan\s*(this\s*)?qr|accept\s*(the\s*)?(request|collect))/i.test(text) &&
        /(receive|credit|refund|cashback|prize|claim|get\s*money|deposit)/i.test(text)) ||
      /(share|enter|send|confirm)\s+(your\s+)?upi\s*pin/i.test(text),
  },
  {
    id: "otp_request",
    titleKey: "messageChecker.rules.otpRequest.title",
    explanationKey: "messageChecker.rules.otpRequest.explanation",
    fallbackTitle: "Requests sensitive OTP — Never share OTPs.",
    fallbackExplanation:
      "Asks you to tell, forward, enter on a link, or share an OTP. Genuine support never asks for your OTP.",
    test: (text) => {
      if (SAFE_NEGATION_OTP.test(text)) return false;
      return /(share|send|tell|give|provide|enter|forward|submit|verify)\s+(your\s+|the\s+|me\s+)?(6[-\s]?digit\s+)?otp\b/i.test(
        text
      ) || /\botp\b.{0,30}(share|send|verify\s*on\s*link|required\s*to\s*stop)/i.test(text);
    },
  },
  {
    id: "password_request",
    titleKey: "messageChecker.rules.passwordRequest.title",
    explanationKey: "messageChecker.rules.passwordRequest.explanation",
    fallbackTitle: "Requests password or card CVV — High risk.",
    fallbackExplanation:
      "Asks for your banking password, ATM PIN, or card CVV. Official institutions never ask for these details.",
    test: (text) => {
      if (SAFE_NEGATION_OTP.test(text)) return false;
      return /(share|send|enter|provide|submit|update|verify)\s+(your\s+|the\s+)?(password|netbanking\s*pin|atm\s*pin|cvv|card\s*pin)/i.test(
        text
      );
    },
  },
  {
    id: "unrealistic_investment",
    titleKey: "messageChecker.rules.unrealisticInvestment.title",
    explanationKey: "messageChecker.rules.unrealisticInvestment.explanation",
    fallbackTitle: "Unrealistic financial return — Common investment scam sign.",
    fallbackExplanation:
      "Promises guaranteed daily profits, doubled money, or risk-free high returns through Telegram, WhatsApp, or private groups.",
    test: (text) =>
      /(guaranteed\s*(profit|return|income)|double\s*your\s*money|\b(100|200|300)%\s*(return|profit)|daily\s*profit|risk[-\s]?free\s*return|earn\s*₹?\s*\d[\d,]*\s*daily)/i.test(
        text
      ),
  },
  {
    id: "advance_payment",
    titleKey: "messageChecker.rules.advancePayment.title",
    explanationKey: "messageChecker.rules.advancePayment.explanation",
    fallbackTitle: "Advance fee request — Verify before paying.",
    fallbackExplanation:
      "Demands an upfront registration, processing, tax, or release fee before granting a loan, job, parcel, or prize.",
    test: (text) =>
      /(processing\s*fee|registration\s*fee|advance\s*(payment|fee|deposit)|customs\s*fee|release\s*charge|security\s*deposit\s*(first|to\s*claim))/i.test(
        text
      ),
  },
  {
    id: "refund_instruction",
    titleKey: "messageChecker.rules.refundInstruction.title",
    explanationKey: "messageChecker.rules.refundInstruction.explanation",
    fallbackTitle: "Suspicious refund instruction — Could deduct money.",
    fallbackExplanation:
      "Gives unusual steps to claim a refund, such as opening a payment app, tapping Pay, or calling a mobile helpline.",
    test: (text) =>
      /(refund\s*(approved|pending|claim|desk)|claim\s*(your\s*)?refund)/i.test(text) &&
      /(call|tap\s*accept|click|http|upi|pay|link)/i.test(text),
  },
  {
    id: "misleading_url",
    titleKey: "messageChecker.rules.misleadingUrl.title",
    explanationKey: "messageChecker.rules.misleadingUrl.explanation",
    fallbackTitle: "Suspicious or unverified web link — Check carefully.",
    fallbackExplanation:
      "Contains a shortened link, unencrypted http:// link, or lookalike domain rather than a verified official domain.",
    test: (text) =>
      /(http:\/\/\S+|bit\.ly\/|tinyurl\.com\/|rb\.gy\/|cutt\.ly\/|t\.co\/|[a-z0-9-]+-(pay|kyc|verify|update|claim|challan)\.(co|in|net|xyz|top|site|click))/i.test(
        text
      ),
  },
];

export function analyzeSuspiciousMessage(rawText: string): MessageAnalysisResult {
  const text = rawText.trim();
  if (!text || text.length < 4) {
    return {
      status: "unable",
      statusKey: "messageChecker.status.unable",
      matches: [],
      recommendedActionKey: "messageChecker.action.unable",
      fallbackAction:
        "Please paste a complete message (at least a few words) so the rule checker can inspect it.",
    };
  }

  const matches: MessageWarningRuleMatch[] = MESSAGE_RULES.filter((rule) =>
    rule.test(text)
  ).map((rule) => ({
    id: rule.id,
    titleKey: rule.titleKey,
    explanationKey: rule.explanationKey,
    fallbackTitle: rule.fallbackTitle,
    fallbackExplanation: rule.fallbackExplanation,
  }));

  const hasApk = matches.some((m) => m.id === "unknown_apk");
  const hasElectricity = matches.some((m) => m.id === "electricity_threat");

  if (matches.length >= 2) {
    let recommendedActionKey = "messageChecker.action.multiple";
    let fallbackAction =
      "Do not reply, click links, install files, or send money. Verify independently using official numbers or websites.";

    if (hasApk && hasElectricity) {
      recommendedActionKey = "messageChecker.action.electricityApk";
      fallbackAction =
        "Do not install the application. Contact your electricity provider through its official contact information.";
    } else if (hasApk) {
      recommendedActionKey = "messageChecker.action.apk";
      fallbackAction =
        "Do not install any application from this message. Delete the message and verify via official channels.";
    }

    return {
      status: "multiple",
      statusKey: "messageChecker.status.multiple",
      matches,
      recommendedActionKey,
      fallbackAction,
    };
  }

  if (matches.length === 1) {
    return {
      status: "some",
      statusKey: "messageChecker.status.some",
      matches,
      recommendedActionKey: "messageChecker.action.some",
      fallbackAction:
        "Pause and verify this request independently through an official app, printed statement, or trusted helpline before taking action.",
    };
  }

  return {
    status: "none",
    statusKey: "messageChecker.status.none",
    matches: [],
    recommendedActionKey: "messageChecker.action.none",
    fallbackAction:
      "No common scam patterns triggered here, but rule-based checking cannot guarantee a message is genuine. Never share OTPs, passwords, or UPI PINs.",
  };
}
