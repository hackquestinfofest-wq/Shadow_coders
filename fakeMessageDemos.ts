import type { FakeMessageDemoItem } from "../types/awareness";

export const FAKE_MESSAGE_DEMOS: FakeMessageDemoItem[] = [
  {
    id: "demo-whatsapp",
    channel: "WhatsApp Message",
    senderLabel: "+91 90000 00112 (Unknown Number)",
    timestampLabel: "10:42 AM",
    bodyText:
      "Congratulations! Our VIP stock group offers guaranteed 200% profit in 7 days. Reply YES and deposit Rs. 15,000 today using this special portal or miss out!",
    nonFunctionalLinkLabel: "https://vip-returns-demo.example.invalid/join",
    hotspots: [
      {
        id: "wa-sender",
        label: "Unknown sender (+91 90000 00112)",
        category: "Unknown sender",
        snippet: "+91 90000 00112",
        explanation:
          "Unsolicited investment offers from unknown numbers are a major red flag. Never trust strangers adding you to investment groups.",
      },
      {
        id: "wa-offer",
        label: "Guaranteed 200% profit in 7 days",
        category: "Unrealistic financial offer",
        snippet: "guaranteed 200% profit in 7 days",
        explanation:
          "No legitimate investment guarantees doubled money or fixed huge returns in days.",
      },
      {
        id: "wa-link",
        label: "Unverified link (example.invalid)",
        category: "Suspicious link",
        snippet: "vip-returns-demo.example.invalid",
        explanation:
          "Unfamiliar third-party links often lead to fake profit dashboards designed to collect deposits.",
      },
    ],
  },
  {
    id: "demo-sms",
    channel: "SMS Message",
    senderLabel: "VM-DEMO-01 (Unverified Sender)",
    timestampLabel: "08:15 PM",
    bodyText:
      "URGENT: Your bank KYC expired. Your account will be BLOCKED tonight! Share your 6-digit OTP on the portal within 15 minutes to keep your balance safe.",
    nonFunctionalLinkLabel: "http://bank-kyc-demo.example.invalid/otp",
    hotspots: [
      {
        id: "sms-threat",
        label: "Account will be BLOCKED tonight!",
        category: "Threatening message",
        snippet: "BLOCKED tonight!",
        explanation:
          "Creates panic about losing access to your savings so you act before verifying.",
      },
      {
        id: "sms-urgency",
        label: "Within 15 minutes",
        category: "Artificial urgency",
        snippet: "within 15 minutes",
        explanation:
          "Tight deadlines discourage you from calling your branch or asking a family member.",
      },
      {
        id: "sms-otp",
        label: "Share your 6-digit OTP",
        category: "OTP request",
        snippet: "Share your 6-digit OTP",
        explanation:
          "Banks never ask customers to enter or share OTPs to keep an account active.",
      },
    ],
  },
  {
    id: "demo-payment",
    channel: "Payment Request",
    senderLabel: "Refund Support Desk (demo@bank)",
    timestampLabel: "02:20 PM",
    bodyText:
      "Electricity duplicate bill refund of Rs. 4,500 approved. Tap 'Pay / Accept' below and enter your UPI PIN right now to receive the money into your bank.",
    nonFunctionalLinkLabel: "Non-functional demo button: [Accept ₹4,500 Request]",
    hotspots: [
      {
        id: "pay-pin",
        label: "Enter your UPI PIN to receive money",
        category: "UPI PIN request",
        snippet: "enter your UPI PIN right now to receive",
        explanation:
          "A UPI PIN is ONLY ever required when sending money out of your account, never to receive a refund.",
      },
      {
        id: "pay-urgency",
        label: "Right now deadline",
        category: "Artificial urgency",
        snippet: "right now",
        explanation:
          "Scammers rush victims during live phone calls so they miss the 'Paying' screen warning.",
      },
    ],
  },
  {
    id: "demo-apk",
    channel: "Suspicious Application Attachment",
    senderLabel: "+91 90000 00999 (Unverified Number)",
    timestampLabel: "09:10 PM",
    bodyText:
      "Your electricity connection will be disconnected tonight. Install the attached APK immediately to update your meter status.",
    attachmentLabel: "Meter_Bill_Update_Demo.apk (Non-functional demo file)",
    hotspots: [
      {
        id: "apk-threat",
        label: "Connection will be disconnected tonight",
        category: "Threatening message",
        snippet: "disconnected tonight",
        explanation:
          "Utility companies do not send sudden same-night disconnection warnings from personal phone numbers.",
      },
      {
        id: "apk-file",
        label: "Attached file: Meter_Bill_Update_Demo.apk",
        category: "Unknown attachment",
        snippet: "Meter_Bill_Update_Demo.apk",
        explanation:
          "Installing APK files outside official app stores can allow criminals to read SMS OTPs and steal bank access.",
      },
    ],
  },
  {
    id: "demo-gov",
    channel: "Fake Government Notification",
    senderLabel: "Cyber Cell Notice (Fake Profile)",
    timestampLabel: "11:05 AM",
    bodyText:
      "FINAL NOTICE: Your Aadhaar is flagged in a parcel case. Join WhatsApp video immediately for Digital Arrest clearance or an arrest warrant executes in 30 mins. Verify via link below.",
    nonFunctionalLinkLabel: "http://gov-clearance-demo.example.invalid/case",
    hotspots: [
      {
        id: "gov-threat",
        label: "Digital Arrest / Arrest warrant",
        category: "Threatening message",
        snippet: "Digital Arrest",
        explanation:
          "Indian police and courts never conduct arrests or demand clearances over WhatsApp video calls.",
      },
      {
        id: "gov-link",
        label: "Unofficial link (not .gov.in)",
        category: "Suspicious link",
        snippet: "gov-clearance-demo.example.invalid",
        explanation:
          "Genuine government portals use verified .gov.in or .nic.in domains, never random links.",
      },
      {
        id: "gov-urgency",
        label: "In 30 mins",
        category: "Artificial urgency",
        snippet: "in 30 mins",
        explanation:
          "Fear plus a 30-minute countdown is engineered to stop you from consulting family or calling 1930.",
      },
    ],
  },
];
