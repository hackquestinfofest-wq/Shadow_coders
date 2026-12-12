import type { AwarenessCardItem } from "../types/awareness";

export const AWARENESS_CARDS: AwarenessCardItem[] = [
  {
    id: "card-digital-arrest",
    title: "Digital Arrest Scams",
    shortSummary: "Fake police or court video calls demanding urgent transfers.",
    whatIsIt:
      "Scammers pretend to be police, CBI, customs, or telecom officers on a video call and claim you are under 'Digital Arrest' until you pay verification money.",
    howItHappens:
      "They say a parcel or SIM in your name is linked to a crime, keep you isolated on video, show fake warrants, and demand transfers to 'safe accounts'.",
    howToRecognize: [
      "Demands you stay on a WhatsApp or Skype video call and tell nobody.",
      "Shows fake uniforms, logos, or scanned arrest warrants.",
      "Asks you to transfer savings for 'account verification'.",
    ],
    howToProtect: [
      "Know that 'Digital Arrest' does not exist in Indian law.",
      "Hang up calmly and call a trusted family member or 1930.",
    ],
    ifVictim:
      "Stop talking immediately, save call logs and transaction slips, notify your bank, and call 1930 right away.",
    fictionalExample:
      "Fictional example: Ramesh in Mapusa received a video call claiming a Mumbai parcel had his Aadhaar. When asked to transfer ₹50,000 for verification, he hung up and checked with his son.",
  },
  {
    id: "card-bank-otp",
    title: "Bank & OTP Fraud",
    shortSummary: "Calls or texts tricking you into sharing one-time passwords.",
    whatIsIt:
      "Fraudsters pose as bank staff claiming your KYC expired or an unauthorized charge happened, and ask for your OTP to 'cancel' or 'update' it.",
    howItHappens:
      "While you are on the call, they initiate a real payment or login and read out a fake excuse so you share the 6-digit OTP.",
    howToRecognize: [
      "Caller asks you to read out an OTP, CVV, or netbanking password.",
      "SMS threatens account freeze tonight unless you click a link.",
    ],
    howToProtect: [
      "Never read out an OTP to anyone, even if they know your name or card digits.",
      "Call the official number printed on the back of your debit/credit card.",
    ],
    ifVictim:
      "Block your card and netbanking via your bank's official helpline immediately and call 1930.",
    fictionalExample:
      "Fictional example: Meena got an SMS saying her KYC would block in 30 minutes. Instead of tapping the link, she walked into her local branch and confirmed her account was fine.",
  },
  {
    id: "card-upi-qr",
    title: "UPI & QR Code Fraud",
    shortSummary: "Tricks claiming you must scan a QR or enter PIN to receive money.",
    whatIsIt:
      "Scammers send a QR code or 'Collect' payment request claiming they are sending you a refund, deposit, or cashback.",
    howItHappens:
      "They instruct you to scan the QR and enter your UPI PIN, which actually authorizes sending money from your account to theirs.",
    howToRecognize: [
      "The screen says 'Sending money' or asks for your UPI PIN.",
      "Caller claims scanning a QR code is needed to receive money.",
    ],
    howToProtect: [
      "Remember: You never need a UPI PIN or QR scan to receive money.",
      "Always scan suspicious QR codes in CyberResolve Shield first.",
    ],
    ifVictim:
      "Take a screenshot of the UPI transaction and UTR number, alert your bank, and call 1930 immediately.",
    fictionalExample:
      "Fictional example: A buyer offered ₹5,000 advance for a second-hand table and sent a QR code. Checking it showed 'Payment Request Detected — Sending money', so the seller declined.",
  },
  {
    id: "card-whatsapp",
    title: "WhatsApp Impersonation",
    shortSummary: "Fake urgent requests using a relative's or colleague's photo.",
    whatIsIt:
      "A scammer creates a WhatsApp profile with a photo of your family member, friend, or senior colleague and asks for urgent money.",
    howItHappens:
      "They message from an unknown number claiming their phone broke or they are stuck in an emergency and need a fast UPI transfer.",
    howToRecognize: [
      "Message arrives from an unfamiliar phone number.",
      "Refuses voice verification and asks you to transfer to an unknown UPI ID.",
    ],
    howToProtect: [
      "Always phone the real person on their previously saved number before transferring.",
      "Enable WhatsApp Two-Step Verification in Settings.",
    ],
    ifVictim:
      "Report the number in WhatsApp, warn your contacts, notify your bank, and call 1930 if money was sent.",
    fictionalExample:
      "Fictional example: Sunita received a WhatsApp message with her nephew's photo asking for ₹12,000. Calling her nephew's saved number revealed his account had been impersonated.",
  },
  {
    id: "card-electricity",
    title: "Fake Electricity Bills",
    shortSummary: "Threats of power disconnection tonight unless you call or install apps.",
    whatIsIt:
      "Fake SMS or WhatsApp warnings threaten your electricity meter will be cut off tonight due to an unpaid bill.",
    howItHappens:
      "The message gives a personal mobile number or asks you to install an unknown APK or screen-sharing app to 'verify bill status'.",
    howToRecognize: [
      "Asks you to install AnyDesk, TeamViewer, or a .apk attachment.",
      "Threatens power disconnection within hours unless you call a mobile number.",
    ],
    howToProtect: [
      "Verify bills only through official utility apps, websites, or printed office helplines.",
      "Never install APK files sent over chat or SMS.",
    ],
    ifVictim:
      "Disconnect internet, uninstall the unknown app, change banking passwords from another safe device, alert your bank, and call 1930.",
    fictionalExample:
      "Fictional example: An SMS warned power would disconnect at 9 PM and attached 'BillUpdate.apk'. Checking it in CyberResolve Shield flagged fear language and a dangerous APK.",
  },
  {
    id: "card-challan",
    title: "Fake Traffic Challans",
    shortSummary: "Lookalike SMS links claiming unpaid traffic fines.",
    whatIsIt:
      "Messages claim your vehicle has an overdue traffic challan and include a web link or APK attachment for immediate payment.",
    howItHappens:
      "The link leads to a lookalike payment form or malware APK designed to steal card details and SMS OTPs.",
    howToRecognize: [
      "Link does not end in official .gov.in (echallan.parivahan.gov.in).",
      "Sent from a personal 10-digit number or urges payment within 2 hours.",
    ],
    howToProtect: [
      "Open echallan.parivahan.gov.in directly in your browser to check real fines.",
      "Never tap payment links inside unexpected SMS alerts.",
    ],
    ifVictim:
      "Notify your bank immediately, uninstall any downloaded file, preserve SMS screenshots, and call 1930.",
    fictionalExample:
      "Fictional example: An SMS for vehicle GA07X0000 linked to http://echallan-parivahan-pay.co/fine. Checking the domain showed it was not a .gov.in portal.",
  },
  {
    id: "card-investment",
    title: "Investment Fraud",
    shortSummary: "Fake stock/crypto groups promising guaranteed daily profits.",
    whatIsIt:
      "Online groups or ads promise unusually high, guaranteed returns through special trading apps or 'VIP stock tips'.",
    howItHappens:
      "Early small withdrawals build trust; once you deposit larger savings, the app blocks withdrawals and demands extra 'tax' or 'margin fees'.",
    howToRecognize: [
      "Promises guaranteed or risk-free double returns.",
      "Asks you to deposit into rotating personal bank accounts or unknown UPI IDs.",
    ],
    howToProtect: [
      "Never pay upfront fees to withdraw profits.",
      "Verify advisors and platforms with SEBI registrations before investing.",
    ],
    ifVictim:
      "Stop sending additional 'release fees', collect all chat and receipt logs, and report immediately on 1930 and cybercrime.gov.in.",
    fictionalExample:
      "Fictional example: A Telegram group offered '200% monthly returns'. When asked to pay ₹25,000 'withdrawal tax', the user stopped and sought help.",
  },
  {
    id: "card-hotel",
    title: "Fake Hotel Booking Scams",
    shortSummary: "Fake Goa resort/villa deals requesting off-platform UPI advances.",
    whatIsIt:
      "Scammers copy photos of popular resorts or villas in Goa, advertise huge discounts, and take advance deposits via direct UPI transfers.",
    howItHappens:
      "Victims pay an advance to a personal UPI handle or fake website and discover on arrival that no booking exists.",
    howToRecognize: [
      "Offers 60–80% discounts during peak holiday dates.",
      "Pushes you to communicate on WhatsApp and pay 100% advance immediately.",
    ],
    howToProtect: [
      "Check the booking website and recipient UPI ID in our Website Checker and Community Scam Registry.",
      "Call the property via an independently verified phone number before sending money.",
    ],
    ifVictim:
      "Save the booking chat, website address, and payment receipt, inform your bank, and call 1930.",
    fictionalExample:
      "Fictional example: A family saw a Candolim villa at 70% off asking for ₹22,000 to demo@bank. Checking the UPI ID revealed multiple community reports.",
  },
  {
    id: "card-identity",
    title: "Identity Theft",
    shortSummary: "Misuse of leaked Aadhaar, PAN, or KYC documents.",
    whatIsIt:
      "Criminals collect photos of your Aadhaar, PAN, bank passbook, or selfies to open unauthorized loans, SIM cards, or bank accounts.",
    howItHappens:
      "Often starts with fake job offers, loan apps, prize claims, or KYC update links asking you to upload ID documents and selfies.",
    howToRecognize: [
      "Unverified apps or strangers ask for full Aadhaar/PAN photos plus live selfie.",
      "You receive SMS alerts for loans or SIMs you never applied for.",
    ],
    howToProtect: [
      "Only upload ID documents on verified portals; use masked Aadhaar where accepted.",
      "Review your credit report periodically for unfamiliar accounts.",
    ],
    ifVictim:
      "Lock Aadhaar biometrics on the official UIDAI portal, alert your bank, and report via cybercrime.gov.in.",
    fictionalExample:
      "Fictional example: A fake part-time job site asked for PAN, Aadhaar, and ₹2,000 registration deposit. Recognizing the upfront fee trap prevented document theft.",
  },
  {
    id: "card-shopping",
    title: "Online Shopping Fraud",
    shortSummary: "Too-good-to-be-true ads and fake marketplace delivery payments.",
    whatIsIt:
      "Fraudulent social media stores or marketplace buyers/sellers collect advance payments for goods that never arrive, or trick sellers with fake payment QR codes.",
    howItHappens:
      "Ads show luxury items or electronics at impossible prices with prepaid-only UPI checkout and no valid customer care.",
    howToRecognize: [
      "Newly created store website with no real return address or landline.",
      "Buyer sends a QR code asking the seller to scan to 'receive' payment.",
    ],
    howToProtect: [
      "Stick to trusted marketplaces or cash-on-delivery when trying unfamiliar sellers.",
      "Never scan a QR code to receive money for items you are selling.",
    ],
    ifVictim:
      "Save order screenshots, ad links, and UPI transaction IDs, notify your bank, and call 1930.",
    fictionalExample:
      "Fictional example: A social ad offered a branded phone for ₹6,000 prepaid only. Checking the website showed a newly minted multi-hyphen domain with no address.",
  },
];
