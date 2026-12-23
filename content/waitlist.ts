export interface WaitlistFormFields {
  fullNameLabel: string;
  fullNamePlaceholder: string;
  emailLabel: string;
  emailPlaceholder: string;
  phoneLabel: string;
  phonePlaceholder: string;
  countryLabel: string;
  countryPlaceholder: string;
  interestLabel: string;
  interestPlaceholder: string;
  intentLabel: string;
  travelerIntent: string;
  partnerIntent: string;
  partnerInterestLabel: string;
  submitLabel: string;
  compactSubmitLabel: string;
  submittingLabel: string;
  privacyNote: string;
}

export interface WaitlistContent {
  badge: string;
  title: string;
  description: string;
  benefits: string[];
  form: WaitlistFormFields;
  success: {
    heading: string;
    body: string;
    travelerBody: string;
    partnerBody: string;
    emailNote: string;
    nextStepsTitle: string;
    nextSteps: string[];
    channelCta: string;
    tripsCta: string;
    shareTitle: string;
    shareBody: string;
    shareCta: string;
    copyLinkCta: string;
    copiedCta: string;
    exploreCta: string;
  };
  duplicate: {
    heading: string;
    rejoinHeading: string;
    rejoinBody: string;
    body: string;
    shareTitle: string;
    shareBody: string;
    shareCta: string;
    copyLinkCta: string;
    copiedCta: string;
    exploreCta: string;
  };
  error: {
    unknown: string;
    rateLimited: string;
  };
}

export const waitlistContent: WaitlistContent = {
  badge: "TransVista Family",

  title: "Join the TransVista Family",

  description:
    "Hear about our group trips first: dates, prices and what is included, sent to you as soon as they are confirmed.",

  benefits: [
    "New trip dates and prices sent to you first",
    "Only trips that match where and when you like to travel",
    "Day trips and weekends across Volta, Eastern, Central and more",
    "Meet friendly people who love exploring Ghana",
  ],

  form: {
    fullNameLabel: "Full Name",
    fullNamePlaceholder: "Your full name",

    emailLabel: "Email Address",
    emailPlaceholder: "you@example.com",

    phoneLabel: "WhatsApp number (optional, for trip updates)",
    phonePlaceholder: "+233 XX XXX XXXX",

    countryLabel: "Country",
    countryPlaceholder: "Select your country",

    interestLabel: "I am a…",
    interestPlaceholder: "Select your interest",

    intentLabel: "I am joining as",
    travelerIntent: "Traveler",
    partnerIntent: "Partner",
    partnerInterestLabel: "What kind of partner?",

    submitLabel: "Join the TransVista Family",
    compactSubmitLabel: "Get our trips first",
    submittingLabel: "Joining…",
    privacyNote:
      "We only use your details for TransVista trips. Unsubscribe any time.",
  },

  success: {
    heading: "Welcome to the TransVista Family.",
    body: "Thank you for joining the TransVista Family. We’ll send you our group trips as soon as dates and prices are confirmed.",
    travelerBody:
      "You’re in. When a trip opens, you’ll hear about it first, with dates, prices and what’s included.",
    partnerBody:
      "You’re in as a partner. To start working with us, send a full application at transvistaafrica.com/partners and we’ll call you within 2 working days.",
    emailNote:
      "Your welcome email couldn’t be delivered right now, but we’ve saved your details. We’ll reach out soon.",
    nextStepsTitle: "What happens next",
    nextSteps: [
      "Check your inbox for a short welcome from TransVista.",
      "When a trip that suits you opens, we’ll email you (and WhatsApp you if you gave a number).",
      "Want news even sooner? Follow our WhatsApp Channel.",
    ],
    channelCta: "Follow our WhatsApp Channel",
    tripsCta: "See upcoming trips",
    shareTitle: "Know someone exploring Ghana?",
    shareBody: "Invite a friend to the Family. Group trips are better with friends.",
    shareCta: "Share on WhatsApp",
    copyLinkCta: "Copy link",
    copiedCta: "Link copied",
    exploreCta: "Explore Ghana",
  },

  duplicate: {
    heading: "You’re already in the Family",
    rejoinHeading: "Check your inbox",
    rejoinBody: "You unsubscribed before, so we’ve emailed you a link to confirm you want our emails again.",
    body: "This email is already part of the TransVista Family. There’s nothing else you need to do — we’ll keep you posted.",
    shareTitle: "Bring a friend along",
    shareBody: "If someone you know wants to explore Ghana, invite them to join.",
    shareCta: "Share on WhatsApp",
    copyLinkCta: "Copy link",
    copiedCta: "Link copied",
    exploreCta: "Explore Ghana",
  },

  error: {
    unknown:
      "We couldn’t complete your request at the moment. Please try again in a few moments.",
    rateLimited:
      "You’ve sent several sign-ups in a short time. Please wait a few minutes and try again.",
  },
};
