export const BRAND = 'STAR INDUSTRIAL ACADEMY';

export const NAV_ITEMS = [
  { label: 'Programs', href: '#programs' },
  { label: 'Why Star', href: '#benefits' },
  { label: 'FAQs', href: '#faq' },
];

export const HERO = {
  eyebrow: 'CAREER-READY LEARNING',
  headline: 'Practical skills. Real industrial confidence.',
  paragraph:
    'Build foundational knowledge in quality, production and workplace operations through concise, instructor-led learning paths designed for growing professionals.',
  ribbon: [
    'Three practical pathways',
    'Flexible learning format',
    'Guided activities',
  ],
};

export const BENEFITS = [
  {
    title: 'Applied knowledge',
    description: 'Learn using structured scenarios drawn from manufacturing workflows.',
    mark: '01',
  },
  {
    title: 'Flexible pacing',
    description: 'Work through focused lessons around your schedule.',
    mark: '02',
  },
  {
    title: 'Progress you can track',
    description: 'Build skills through milestones and practice activities.',
    mark: '03',
  },
];

export const PROGRAMS = [
  {
    title: 'Quality Fundamentals',
    duration: '4 weeks',
    description: 'Inspection basics, checklists and problem-solving.',
  },
  {
    title: 'Production Operations',
    duration: '5 weeks',
    description: 'Workflow planning, shift coordination and production records.',
  },
  {
    title: 'Industrial Data Essentials',
    duration: '3 weeks',
    description: 'Spreadsheet reporting, key metrics and clean data habits.',
  },
];

export const PROGRAM_OPTIONS = PROGRAMS.map((program) => program.title);

export const STEPS = [
  { number: '01', title: 'Pick a program' },
  { number: '02', title: 'Share your interest' },
  { number: '03', title: 'Receive next-step information' },
];

export const REGISTRATION = {
  heading: 'Start your learning journey',
  paragraph:
    "Tell us which pathway interests you. We'll show a local confirmation when your request is accepted.",
  consentLabel:
    'I agree that my information may be used to respond to this interest request.',
  success:
    'Thanks for your interest. Your request has been recorded.',
  button: 'Submit Interest',
};

export const FAQS = [
  {
    question: 'Are programs suitable for beginners?',
    answer: 'Yes. Each pathway begins with core concepts and structured exercises.',
  },
  {
    question: 'Do I need prior manufacturing experience?',
    answer: 'No previous industrial work experience is required for the foundation pathways.',
  },
  {
    question: 'Does registration guarantee a seat?',
    answer: 'No. This form records interest; enrollment details are shared separately.',
  },
];

export const FOOTER = {
  brand: BRAND,
  tagline: 'Skills for the next shift.',
  copyright: '© 2026 Star Industrial Academy',
};

export const UI_COPY = {
  skipLink: 'Skip to main content',
  registerNavLabel: 'Register',
  menuLabel: 'Menu',
  openMenuLabel: 'Open navigation menu',
  closeMenuLabel: 'Close navigation menu',
  heroPrimaryCta: 'Explore Programs',
  heroSecondaryCta: 'Register Interest',
  benefitsHeading: 'Learn with a clear purpose',
  programsHeading: 'Choose your next learning path',
  programLink: 'Register interest',
  howItWorksHeading: 'A straightforward path to getting started',
  faqHeading: 'Frequently asked questions',
};
