/* ============================================================================
   ui — interface micro-copy (not portfolio content)
   ----------------------------------------------------------------------------
   Buttons, aria labels, the command palette, the assistant, the dock. ENGLISH
   ONLY — the Arabic for every string here lives in curated.ar.ts or ar.json.
   Portfolio *facts* live in the content dictionary; only chrome lives here.
   ========================================================================== */

export interface UiStrings {
  // global chrome
  skipToContent: string;
  languageName: string; // label of the *other* language on the toggle
  switchLanguage: string; // aria-label for the toggle
  brandSub: string;

  // CV
  downloadCv: string;
  cvShort: string;

  // search / command palette
  search: string;
  searchOpen: string;
  searchClose: string;
  kbdCtrl: string;
  kbdEsc: string;
  palettePlaceholder: string;
  paletteSections: string;
  paletteProjects: string;
  paletteActions: string;
  paletteLinks: string;
  /** {q} is the reader's query */
  paletteEmpty: string;
  paletteMove: string;
  paletteOpen: string;
  paletteClose: string;
  actionCopyEmail: string;
  actionWriteEmail: string;
  actionCall: string;
  actionTop: string;
  actionAllProjects: string;
  emailCopied: string;

  // chat widget
  chatOpen: string;
  chatClose: string;
  chatFab: string;
  chatTitle: string;
  chatSubtitle: string;
  chatPlaceholder: string;
  chatSend: string;
  chatGreeting: string;
  chatError: string;
  chatBusy: string;
  chatDownloadCv: string;
  chatSuggest1: string;
  chatSuggest2: string;
  chatSuggest3: string;
  chatDisclaimer: string;

  // landmarks & aria labels
  navHome: string;
  navPrimary: string;
  navMobile: string;
  navFooter: string;
  dockLabel: string;
  breadcrumb: string;
  menuOpen: string;
  menuClose: string;
  filterProjects: string;
  technologies: string;
  /** Placeholder template — {subject} is substituted at render time, so the
   *  translator is free to move it to the position Arabic grammar needs. */
  technologiesOf: string;

  // loading / error routes
  loading: string;
  notFoundKicker: string;
  notFoundTitle: string;
  backHome: string;

  // decorative overlays
  loaderEyebrow: string;
  conceptualOverlay: string;

  // document <head>
  docTitle: string;
  docDescription: string;
}

export const uiEn: UiStrings = {
  skipToContent: 'Skip to content',
  languageName: 'العربية',
  switchLanguage: 'Switch language to Arabic',
  brandSub: 'Embedded · IoT',

  downloadCv: 'Download CV',
  cvShort: 'CV',

  search: 'Search',
  searchOpen: 'Search the portfolio',
  searchClose: 'Close search',
  kbdCtrl: 'Ctrl',
  kbdEsc: 'Esc',
  palettePlaceholder: 'Search projects, technologies, sections…',
  paletteSections: 'Sections',
  paletteProjects: 'Projects',
  paletteActions: 'Actions',
  paletteLinks: 'Elsewhere',
  paletteEmpty: 'Nothing matches “{q}”.',
  paletteMove: 'to move',
  paletteOpen: 'to open',
  paletteClose: 'to close',
  actionCopyEmail: 'Copy email address',
  actionWriteEmail: 'Write an email',
  actionCall: 'Call',
  actionTop: 'Back to the top',
  actionAllProjects: 'Browse all projects',
  emailCopied: 'Email address copied',

  chatOpen: 'Open assistant',
  chatClose: 'Close assistant',
  chatFab: 'Ask AI',
  chatTitle: 'Ask about Owais',
  chatSubtitle: 'AI assistant · grounded in this portfolio',
  chatPlaceholder: 'Ask about experience, projects, skills…',
  chatSend: 'Send',
  chatGreeting:
    "Hi — I'm the assistant for this portfolio. Ask me about Owais's embedded and IoT work, experience, or skills. I can also generate his CV.",
  chatError: 'Sorry, I could not reach the assistant. Please try again in a moment.',
  chatBusy:
    'The assistant has reached its request limit for now. Please try again later, or email owais1.iqbal@gmail.com.',
  chatDownloadCv: 'Download CV',
  chatSuggest1: 'What does Owais do?',
  chatSuggest2: 'Tell me about the MYMO2 tracker',
  chatSuggest3: 'What is his experience with BLE?',
  chatDisclaimer: 'Answers are based only on this portfolio.',

  navHome: 'Home — Muhammad Owais Iqbal',
  navPrimary: 'Primary',
  navMobile: 'Site menu',
  navFooter: 'Footer',
  dockLabel: 'Quick actions',
  breadcrumb: 'Breadcrumb',
  menuOpen: 'Open menu',
  menuClose: 'Close menu',
  filterProjects: 'Filter projects',
  technologies: 'Technologies',
  technologiesOf: '{subject} technologies',

  loading: 'Loading…',
  notFoundKicker: '404 — Not found',
  notFoundTitle: 'This page left the lab.',
  backHome: '← Back to home',

  loaderEyebrow: 'Engineered Reality',
  conceptualOverlay: 'CONCEPTUAL · ILLUSTRATIVE OVERLAY',

  docTitle: 'Muhammad Owais Iqbal — Embedded Systems & IoT Engineer',
  docDescription:
    'Muhammad Owais Iqbal Malik — Embedded Systems and IoT Engineer in Riyadh. Firmware, wireless communication, device-to-cloud systems, and real-world deployment. I build systems that leave the lab.',
};

/** The `languageName` / `switchLanguage` values are deliberately the *other*
 *  language's label, so their Arabic counterparts live in curated.ar.ts like
 *  any other pair. */
