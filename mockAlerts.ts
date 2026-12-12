import type { GoaCommunityAlert } from "../types/awareness";

export const MOCK_GOA_ALERTS: GoaCommunityAlert[] = [
  {
    id: "GOA-ALT-01",
    scamName: "Fake Beach Villa & Resort Advance Booking Links",
    category: "Fake hotel bookings",
    affectedLocation: "Calangute & Candolim",
    publishedAt: "2026-12-11",
    shortDescription:
      "Travellers searching for peak-season Goa stays report lookalike villa websites offering 60–75% discounts and insisting on instant UPI transfer before check-in.",
    warningSigns: [
      "Offers 60%+ discounts compared to official hotel websites",
      "Asks you to leave trusted booking platforms and pay on WhatsApp",
      "Shares personal UPI IDs instead of a verified resort merchant name",
    ],
    safetyPrecautions: [
      "Verify the property address and landline independently before paying.",
      "Call the hotel directly using numbers from official listings, not forwarded flyers.",
    ],
    verificationStatus: "Demonstration Alert — Not an Official Warning",
    source: "CyberResolve Shield Demo Registry",
  },
  {
    id: "GOA-ALT-02",
    scamName: "UPI Refund QR Code & Collect Request Calls",
    category: "UPI fraud",
    affectedLocation: "Panaji",
    publishedAt: "2026-12-10",
    shortDescription:
      "Residents receive calls claiming an extra bill payment or cashback is pending and are asked to scan a QR code and type their UPI PIN to receive funds.",
    warningSigns: [
      "Caller insists scanning a QR code is required to credit your bank account",
      "Payment screen shows 'Pay' or 'Sending money' with a pre-filled amount",
      "Caller rushes you on phone while asking for your UPI PIN",
    ],
    safetyPrecautions: [
      "Never scan a QR code or enter your UPI PIN to receive money.",
      "Close the payment app immediately if someone asks for a PIN to send a refund.",
    ],
    verificationStatus: "Demonstration Alert — Not an Official Warning",
    source: "CyberResolve Shield Demo Registry",
  },
  {
    id: "GOA-ALT-03",
    scamName: "Bogus E-Challan SMS With Unofficial Payment Links",
    category: "Fake traffic challans",
    affectedLocation: "Margao",
    publishedAt: "2026-12-09",
    shortDescription:
      "Motorists receive text messages claiming pending traffic fines with links ending in .co or .in instead of official .gov.in portals.",
    warningSigns: [
      "Domain is not echallan.parivahan.gov.in",
      "Threatens driving license suspension within 2 hours",
      "Attaches an .apk file labelled 'eChallan_Receipt.apk'",
    ],
    safetyPrecautions: [
      "Check pending traffic challans only by typing echallan.parivahan.gov.in directly.",
      "Never install APK files sent via SMS or WhatsApp.",
    ],
    verificationStatus: "Demonstration Alert — Not an Official Warning",
    source: "CyberResolve Shield Demo Registry",
  },
  {
    id: "GOA-ALT-04",
    scamName: "Tonight Power Disconnection & APK Support Scam",
    category: "Fake electricity bills",
    affectedLocation: "Vasco",
    publishedAt: "2026-12-08",
    shortDescription:
      "Messages warn that household electricity will be disconnected at 9:30 PM tonight and instruct users to call a 10-digit mobile number or install a support APK.",
    warningSigns: [
      "Threatens same-night power disconnection over an alleged unpaid bill",
      "Asks you to download an .apk file or screen-sharing app (AnyDesk / QuickSupport)",
      "Lists an ordinary personal mobile number as helpline",
    ],
    safetyPrecautions: [
      "Check your electricity account only through official utility portals or printed bill numbers.",
      "Do not install remote-control or APK applications from strangers.",
    ],
    verificationStatus: "Demonstration Alert — Not an Official Warning",
    source: "CyberResolve Shield Demo Registry",
  },
  {
    id: "GOA-ALT-05",
    scamName: "Video-Call 'Digital Arrest' Police Impersonation",
    category: "Digital arrest",
    affectedLocation: "Mapusa",
    publishedAt: "2026-12-07",
    shortDescription:
      "Senior citizens report intimidating video calls from actors wearing fake uniforms claiming Aadhaar or courier parcels are linked to crime and demanding 'verification deposits'.",
    warningSigns: [
      "Caller forbids you from hanging up or speaking to family members",
      "Claims you are under 'Digital Arrest' over WhatsApp or Skype video",
      "Demands urgent money transfers to clear your name",
    ],
    safetyPrecautions: [
      "Disconnect calmly — police never conduct arrests or bail checks on video calls.",
      "Speak immediately with a family member or call 1930.",
    ],
    verificationStatus: "Demonstration Alert — Not an Official Warning",
    source: "CyberResolve Shield Demo Registry",
  },
  {
    id: "GOA-ALT-06",
    scamName: "WhatsApp Relative / Boss Urgent Transfer Messages",
    category: "WhatsApp fraud",
    affectedLocation: "Ponda",
    publishedAt: "2026-12-06",
    shortDescription:
      "Messages from an unfamiliar number using a relative's or acquaintance's profile photo request urgent medical or travel UPI transfers claiming their main phone broke.",
    warningSigns: [
      "New unknown mobile number paired with a familiar profile picture",
      "Urgent plea to transfer money immediately without a voice call",
      "Gives a third-party UPI ID belonging to an unfamiliar name",
    ],
    safetyPrecautions: [
      "Always call your relative on their saved phone number before sending any money.",
      "Enable two-step verification on WhatsApp.",
    ],
    verificationStatus: "Demonstration Alert — Not an Official Warning",
    source: "CyberResolve Shield Demo Registry",
  },
  {
    id: "GOA-ALT-07",
    scamName: "Bank KYC Expiry & OTP Verification SMS",
    category: "OTP fraud",
    affectedLocation: "Panaji",
    publishedAt: "2026-12-05",
    shortDescription:
      "Fraudulent messages warn that bank netbanking or SIM cards will freeze today unless an OTP or card CVV is entered on a linked page.",
    warningSigns: [
      "Threatens account suspension within minutes",
      "Requests 6-digit OTP, password, or debit card details",
    ],
    safetyPrecautions: [
      "Never share OTPs or enter them on links from SMS messages.",
      "Visit your local bank branch or call the customer care number on your card.",
    ],
    verificationStatus: "Demonstration Alert — Not an Official Warning",
    source: "CyberResolve Shield Demo Registry",
  },
  {
    id: "GOA-ALT-08",
    scamName: "Guaranteed Daily Stock & Crypto Group Schemes",
    category: "Investment scams",
    affectedLocation: "Statewide (Goa)",
    publishedAt: "2026-12-04",
    shortDescription:
      "Private chat groups promise guaranteed 15–30% weekly returns through fake trading dashboards that show fictional profits until victims try to withdraw.",
    warningSigns: [
      "Promises risk-free or guaranteed daily/weekly returns",
      "Asks for extra 'tax' or 'release fee' to withdraw your own funds",
    ],
    safetyPrecautions: [
      "Invest only through SEBI-registered brokers and verified bank platforms.",
      "Be skeptical of unsolicited WhatsApp or Telegram investment groups.",
    ],
    verificationStatus: "Demonstration Alert — Not an Official Warning",
    source: "CyberResolve Shield Demo Registry",
  },
];

export const GOA_ALERT_CATEGORIES = [
  "All Categories",
  "Digital arrest",
  "UPI fraud",
  "OTP fraud",
  "Fake electricity bills",
  "Fake traffic challans",
  "WhatsApp fraud",
  "Investment scams",
  "Fake hotel bookings",
];

export const GOA_ALERT_LOCATIONS = [
  "All Locations",
  "Panaji",
  "Margao",
  "Vasco",
  "Mapusa",
  "Calangute & Candolim",
  "Ponda",
  "Statewide (Goa)",
];
