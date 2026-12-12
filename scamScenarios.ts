import type { ScamScenarioItem } from "../types/awareness";

export const SCAM_SCENARIOS: ScamScenarioItem[] = [
  {
    id: "scen-qr-refund",
    topic: "Fake QR refund requests",
    prompt:
      "Someone sends you a QR code and says scanning it will help you receive ₹5,000.",
    options: [
      {
        id: "a",
        label: "Scan and authorize the payment.",
        isSafe: false,
        feedback: "Unsafe action — scanning and authorizing a payment QR code sends money out of your account.",
      },
      {
        id: "b",
        label: "Verify the request independently.",
        isSafe: true,
        feedback: "Safe action — you never scan a QR code or enter a UPI PIN to receive money.",
      },
      {
        id: "c",
        label: "Share my UPI PIN.",
        isSafe: false,
        feedback: "Unsafe action — never share your UPI PIN with anyone under any circumstance.",
      },
    ],
    correctResponse: "Verify the request independently.",
    explanation:
      "UPI QR codes initiate payments from the person scanning them. Receiving money never requires scanning a QR code or typing your UPI PIN.",
    precaution:
      "Decline QR codes sent for refunds or advances and verify any genuine refund directly in your bank or merchant app.",
  },
  {
    id: "scen-police-video",
    topic: "Fake police video calls",
    prompt:
      "A person in a police uniform on WhatsApp video says your Aadhaar is in a crime case and tells you not to hang up while transferring ₹40,000 for 'verification'.",
    options: [
      {
        id: "a",
        label: "Transfer the money quickly so they clear my name.",
        isSafe: false,
        feedback: "Unsafe action — real police never demand verification money over a video call.",
      },
      {
        id: "b",
        label: "Disconnect the call, talk to family, and verify via official police helpline or 1930.",
        isSafe: true,
        feedback: "Safe action — 'Digital Arrest' is a common fear-based scam tactic.",
      },
      {
        id: "c",
        label: "Stay silent on video and show my bank passbook.",
        isSafe: false,
        feedback: "Unsafe action — never share bank details or stay isolated on suspicious video calls.",
      },
    ],
    correctResponse:
      "Disconnect the call, talk to family, and verify via official police helpline or 1930.",
    explanation:
      "Law enforcement agencies do not conduct arrests, interrogations, or bail/verification transfers via WhatsApp or Skype video calls.",
    precaution:
      "Hang up calmly, inform a family member or guardian, and report the caller via 1930.",
  },
  {
    id: "scen-otp",
    topic: "OTP requests",
    prompt:
      "A caller claiming to be from your bank says a ₹19,999 charge is happening right now and asks for the 6-digit OTP just sent to your phone to cancel it.",
    options: [
      {
        id: "a",
        label: "Read the OTP aloud so they can block the payment.",
        isSafe: false,
        feedback: "Unsafe action — sharing the OTP completes the fraudster's payment or login.",
      },
      {
        id: "b",
        label: "Hang up and call the official customer care number printed on the back of my bank card.",
        isSafe: true,
        feedback: "Safe action — genuine bank staff never ask you for an OTP.",
      },
      {
        id: "c",
        label: "Forward the SMS to their WhatsApp number.",
        isSafe: false,
        feedback: "Unsafe action — forwarding an OTP SMS gives away your authorization code.",
      },
    ],
    correctResponse:
      "Hang up and call the official customer care number printed on the back of my bank card.",
    explanation:
      "An OTP authorizes a debit or login. No bank representative ever needs your OTP to cancel a transaction.",
    precaution:
      "Never share OTPs over calls, SMS, or links. Always dial official bank numbers yourself.",
  },
  {
    id: "scen-electricity",
    topic: "Fake electricity bill SMS messages",
    prompt:
      "You get an SMS: 'Your electricity connection will be disconnected tonight. Install the attached APK immediately or call 98XXX-XXXXX.'",
    options: [
      {
        id: "a",
        label: "Install the APK so my power is not cut off.",
        isSafe: false,
        feedback: "Unsafe action — unknown APK files can read your SMS OTPs and steal banking access.",
      },
      {
        id: "b",
        label: "Call the mobile number in the SMS and follow their screen-share steps.",
        isSafe: false,
        feedback: "Unsafe action — scammers use screen-sharing apps to watch your banking PINs.",
      },
      {
        id: "c",
        label: "Ignore the APK and check my bill directly on the official electricity provider website or printed office contact.",
        isSafe: true,
        feedback: "Safe action — verifying directly avoids malware and fear-based pressure.",
      },
    ],
    correctResponse:
      "Ignore the APK and check my bill directly on the official electricity provider website or printed office contact.",
    explanation:
      "Electricity utilities do not threaten sudden midnight disconnection via personal mobile numbers or ask customers to install APK files.",
    precaution:
      "Check bill status only inside official provider apps or customer care desks.",
  },
  {
    id: "scen-challan",
    topic: "Fake traffic challans",
    prompt:
      "An SMS claims you have an unpaid ₹2,500 traffic challan and links to http://echallan-parivahan-pay.co/fine with a 2-hour deadline.",
    options: [
      {
        id: "a",
        label: "Open the link and pay with my debit card immediately.",
        isSafe: false,
        feedback: "Unsafe action — the link is not an official .gov.in portal.",
      },
      {
        id: "b",
        label: "Type echallan.parivahan.gov.in directly into my browser to verify if any fine exists.",
        isSafe: true,
        feedback: "Safe action — official Indian government traffic portals end in .gov.in.",
      },
      {
        id: "c",
        label: "Reply to the SMS with my license number and bank details.",
        isSafe: false,
        feedback: "Unsafe action — never reply with personal or banking information.",
      },
    ],
    correctResponse:
      "Type echallan.parivahan.gov.in directly into my browser to verify if any fine exists.",
    explanation:
      "Lookalike domains such as .co or .in imitate government portals to capture card and UPI credentials.",
    precaution:
      "Always inspect the domain carefully and navigate to official .gov.in portals yourself.",
  },
  {
    id: "scen-whatsapp",
    topic: "WhatsApp impersonation",
    prompt:
      "An unknown mobile number showing your cousin's photo messages: 'My phone fell in water, please UPI ₹15,000 urgently to this friend's ID, I'll return tonight.'",
    options: [
      {
        id: "a",
        label: "Send ₹15,000 quickly since the profile photo looks like my cousin.",
        isSafe: false,
        feedback: "Unsafe action — anyone can copy a profile photo onto a new number.",
      },
      {
        id: "b",
        label: "Call my cousin on their previously saved number to confirm before sending any money.",
        isSafe: true,
        feedback: "Safe action — a quick phone call on their known number exposes impersonation immediately.",
      },
      {
        id: "c",
        label: "Send half the amount first without calling.",
        isSafe: false,
        feedback: "Unsafe action — even partial transfers to an unverified account can be lost.",
      },
    ],
    correctResponse:
      "Call my cousin on their previously saved number to confirm before sending any money.",
    explanation:
      "Profile photos are easy to copy. Scammers create urgency so you pay before calling the real family member.",
    precaution:
      "Verify every urgent money request by calling the person on their saved phone number.",
  },
  {
    id: "scen-investment",
    topic: "Fake investment websites",
    prompt:
      "A WhatsApp group shows screenshots of 'guaranteed 20% weekly profit' and sends a link to deposit ₹25,000 into a special trading app.",
    options: [
      {
        id: "a",
        label: "Deposit ₹25,000 so I don't miss guaranteed returns.",
        isSafe: false,
        feedback: "Unsafe action — guaranteed high stock/crypto returns are a classic scam sign.",
      },
      {
        id: "b",
        label: "Decline the group, avoid the link, and verify any investment service with official SEBI registries.",
        isSafe: true,
        feedback: "Safe action — legitimate investments carry market risk and never promise guaranteed fast profits on chat groups.",
      },
      {
        id: "c",
        label: "Share the group link with friends so we can test it together.",
        isSafe: false,
        feedback: "Unsafe action — sharing unverified investment groups puts friends at risk too.",
      },
    ],
    correctResponse:
      "Decline the group, avoid the link, and verify any investment service with official SEBI registries.",
    explanation:
      "Fraudulent investment apps display fake growing balances and later block withdrawals behind bogus 'tax' or 'processing' demands.",
    precaution:
      "Use only SEBI-registered brokers and never trust unsolicited chat investment groups.",
  },
  {
    id: "scen-hotel",
    topic: "Fake hotel booking requests",
    prompt:
      "You find a Goa beach villa advertised at 70% off. The agent asks you to leave the booking portal, chat on WhatsApp, and UPI ₹22,000 to a personal handle right now.",
    options: [
      {
        id: "a",
        label: "Transfer ₹22,000 immediately before someone else books it.",
        isSafe: false,
        feedback: "Unsafe action — steep holiday discounts with off-platform UPI pressure are high risk.",
      },
      {
        id: "b",
        label: "Verify the property using an independently found contact number and check the link/UPI in CyberResolve Shield.",
        isSafe: true,
        feedback: "Safe action — confirming directly with the real property protects your money.",
      },
      {
        id: "c",
        label: "Pay ₹10,000 advance without verifying the villa.",
        isSafe: false,
        feedback: "Unsafe action — never pay unfamiliar recipients before confirming the booking independently.",
      },
    ],
    correctResponse:
      "Verify the property using an independently found contact number and check the link/UPI in CyberResolve Shield.",
    explanation:
      "Scammers clone real Goa resort photos and use urgency plus large discounts to collect off-platform UPI transfers.",
    precaution:
      "Confirm the official hotel website and contact the property independently before paying.",
  },
  {
    id: "scen-shopping",
    topic: "Online shopping fraud",
    prompt:
      "An unfamiliar website advertises a ₹45,000 smartphone for ₹8,500 if paid immediately by UPI, with no customer phone number or return policy.",
    options: [
      {
        id: "a",
        label: "Pay by UPI quickly before the flash sale ends.",
        isSafe: false,
        feedback: "Unsafe action — impossible prices on unknown prepaid-only sites rarely deliver real goods.",
      },
      {
        id: "b",
        label: "Avoid paying and check the website URL using 'Check a Suspicious Link' or stick to verified retailers.",
        isSafe: true,
        feedback: "Safe action — checking seller credibility prevents prepaid shopping fraud.",
      },
      {
        id: "c",
        label: "Enter my debit card PIN on their checkout form.",
        isSafe: false,
        feedback: "Unsafe action — never enter an ATM/debit PIN on an online webpage.",
      },
    ],
    correctResponse:
      "Avoid paying and check the website URL using 'Check a Suspicious Link' or stick to verified retailers.",
    explanation:
      "Scam stores lure shoppers with extreme discounts and disappear as soon as UPI payments are collected.",
    precaution:
      "Shop on trusted storefronts and verify domain details before entering payment information.",
  },
  {
    id: "scen-identity",
    topic: "Identity theft",
    prompt:
      "An unknown caller says you won a festival prize and asks you to send photos of your Aadhaar, PAN card, and a selfie plus ₹1,200 processing fee on WhatsApp.",
    options: [
      {
        id: "a",
        label: "Send Aadhaar, PAN, and ₹1,200 to claim the prize.",
        isSafe: false,
        feedback: "Unsafe action — you lose both ₹1,200 and your identity documents, which can be misused for fake loans or SIMs.",
      },
      {
        id: "b",
        label: "Refuse to send documents or fees, block the sender, and never pay to claim a prize.",
        isSafe: true,
        feedback: "Safe action — genuine awards never ask for upfront fees or WhatsApp ID uploads.",
      },
      {
        id: "c",
        label: "Send only my PAN and Aadhaar without the money.",
        isSafe: false,
        feedback: "Unsafe action — sharing full ID photos with strangers still risks identity theft.",
      },
    ],
    correctResponse:
      "Refuse to send documents or fees, block the sender, and never pay to claim a prize.",
    explanation:
      "Combining advance fee demands with ID document collection exposes victims to both immediate financial loss and identity misuse.",
    precaution:
      "Never share Aadhaar, PAN, or selfies with unverified contacts.",
  },
];
