/* ============================================================================
   copy — editorial / section interface strings (bilingual)
   ----------------------------------------------------------------------------
   Section eyebrows, titles, inline labels and connective words that are
   authored in the components (not in the content data model). Kept here so the
   whole site flips language from one place. ENGLISH ONLY — the Arabic for
   every string here lives in curated.ar.ts (hand-written) or ar.json
   (`npm run translate`). Portfolio *facts* still live in the content
   dictionary; this is presentation chrome only.

   Strings with {placeholders} are filled at render time with useFormat(), so
   the Arabic is free to put the value where Arabic grammar wants it.
   ========================================================================== */

export interface Copy {
  hero: { viewWork: string; contact: string; scroll: string };
  impact: { eyebrow: string };
  work: {
    eyebrow: string;
    title: string;
    role: string;
    context: string;
    status: string;
    ownership: string;
    stack: string;
    catProduction: string;
    catAcademic: string;
    read: string;
    tagConcept: string;
    viewAll: string;
    dragHint: string;
    liveModel: string;
    liveIllustrative: string;
    countLine: string;
    details: string;
    lessDetails: string;
    chapters: string;
    moreTitle: string;
    moreIntro: string;
    viewAllCount: string;
  };
  allProjects: {
    eyebrow: string;
    title: string;
    intro: string;
    filterAll: string;
    filterProduction: string;
    filterAcademic: string;
    read: string;
    searchLabel: string;
    searchPlaceholder: string;
    showing: string;
    empty: string;
    model3d: string;
    clear: string;
  };
  featured: {
    eyebrow: string; // "Featured System — " prefix
    headline: string;
    inside: string; // "Inside {name}"
    facts: { platform: string; updates: string; cloud: string; config: string };
    factValues: { platform: string; updates: string; cloud: string; config: string };
    schematic: {
      caption: string;
      configTitle: string;
      configSub: string;
      provisioning: string;
      tuning: string;
      monitoring: string;
      trackerTitle: string;
      gps: string;
      lte: string;
      power: string;
      backendTitle: string;
      ingestion: string;
      gcp: string;
      bleLink: string;
      lteLink: string;
      telemetry: string;
      gnss: string;
      gpsFix: string;
    };
  };
  capabilities: { eyebrow: string; title: string; evidence: string };
  experience: {
    eyebrow: string;
    title: string;
    additional: string;
    chartTitle: string;
    chartCore: string;
    chartAdditional: string;
    now: string;
    showMore: string;
    showLess: string;
  };
  recognition: {
    eyebrow: string;
    title: string;
    education: string;
    degreeConnector: string; // "in" / "في"
    cgpa: string; // "CGPA /"
    awardsLabel: string;
    certsLabel: string;
  };
  credentials: { verify: string };
  philosophy: { eyebrow: string };
  opportunities: { also: string };
  contact: {
    eyebrow: string;
    copy: string;
    copied: string;
    email: string;
    phone: string;
    linkedin: string;
    github: string;
    openTo: string;
    localTime: string;
    ask: string;
    direct: string;
  };
  footer: { backToTop: string; note: string };
  caseStudy: {
    role: string;
    context: string;
    status: string;
    category: string;
    challenge: string;
    ownership: string;
    conceptual: string;
    conceptualViz: string;
    explodeHint: string;
    dragHint: string;
    illustrative: string;
    techStack: string;
    disclaimerNeeds: string;
    disclaimerNormal: string;
    discuss: string;
    brief: string;
    contents: string;
    previous: string;
    next: string;
    moreProjects: string;
    sequence: string;
  };
  /** The scrolled sequence on the shooting-range case study. One caption per
   *  beat of the choreography in three/bench/range/rangePath.ts. */
  rangeSequence: {
    hint: string;
    beats: { title: string; body: string }[];
  };
}

export const copyEn: Copy = {
  hero: { viewWork: 'View Selected Work', contact: 'Contact', scroll: 'Scroll' },
  impact: { eyebrow: 'Engineering impact' },
  work: {
    eyebrow: 'Selected Systems',
    title: 'Systems built to leave the lab.',
    role: 'Role',
    context: 'Context',
    status: 'Status',
    ownership: 'Ownership',
    stack: 'Stack',
    catProduction: 'Production system',
    catAcademic: 'Academic project',
    read: 'View case study',
    tagConcept: 'Conceptual visualization',
    viewAll: 'View all projects',
    dragHint: 'Drag to look around',
    liveModel: 'Live 3D · reconstruction',
    liveIllustrative: 'Live 3D · illustrative scene',
    countLine: '{featured} featured systems · {all} projects in the full index',
    details: 'Details',
    lessDetails: 'Less',
    chapters: 'Chapters',
    moreTitle: 'More builds',
    moreIntro:
      'Products, freelance builds and academic projects beyond the featured six — each with its own case study.',
    viewAllCount: 'Open the full index · {n} projects',
  },
  allProjects: {
    eyebrow: 'Full Index',
    title: 'Every system, every build.',
    intro:
      'The complete catalogue — production systems, freelance builds, and academic projects — each with its own case study.',
    filterAll: 'All',
    filterProduction: 'Production',
    filterAcademic: 'Academic',
    read: 'Read case study →',
    searchLabel: 'Filter projects by name or technology',
    searchPlaceholder: 'Search by name or technology — e.g. BLE, LoRa, PyTorch',
    showing: 'Showing {n} of {total}',
    empty: 'No project matches that search.',
    model3d: '3D model',
    clear: 'Clear',
  },
  featured: {
    eyebrow: 'Featured System — ',
    headline: 'A tracker that has to stay found — after it leaves the building.',
    inside: 'Inside',
    facts: { platform: 'Platform', updates: 'Updates', cloud: 'Cloud', config: 'Config' },
    factValues: {
      platform: 'EC200U · QuecOpen SDK',
      updates: 'HTTP FOTA · rollback-safe',
      cloud: 'AWS EC2 / S3 dashboard',
      config: 'Cross-platform BLE',
    },
    schematic: {
      caption:
        'Simplified schematic of the components described in the case study — not a capture of live traffic.',
      configTitle: 'BLE configurator',
      configSub: 'PC · mobile',
      provisioning: 'Provisioning',
      tuning: 'Parameter tuning',
      monitoring: 'Status monitoring',
      trackerTitle: 'Tracker unit',
      gps: 'GPS fix acquisition',
      lte: 'LTE connectivity',
      power: 'Memory & power states',
      backendTitle: 'Backend',
      ingestion: 'Telemetry ingestion',
      gcp: 'Secondary pipelines · GCP',
      bleLink: 'BLE GATT · custom services',
      lteLink: 'LTE · HTTP',
      telemetry: 'Telemetry',
      gnss: 'GNSS',
      gpsFix: 'Position fix',
    },
  },
  capabilities: {
    eyebrow: 'Engineering Capabilities',
    title: 'From the register on the chip to the row in the database.',
    evidence: 'Proven in',
  },
  experience: {
    eyebrow: 'Experience',
    title: 'Where the systems were built.',
    additional: 'Additional experience',
    chartTitle: 'Career span',
    chartCore: 'Core roles',
    chartAdditional: 'Additional',
    now: 'Now',
    showMore: 'Show {n} more',
    showLess: 'Show less',
  },
  recognition: {
    eyebrow: 'Education, Recognition & Credentials',
    title: 'The record behind the work.',
    education: 'Education',
    degreeConnector: 'in',
    cgpa: 'CGPA /',
    awardsLabel: 'Recognition',
    certsLabel: 'Selected credentials',
  },
  credentials: { verify: 'Verify credential' },
  philosophy: { eyebrow: 'Engineering Philosophy' },
  opportunities: { also: 'Also' },
  contact: {
    eyebrow: 'Contact',
    copy: 'Copy',
    copied: 'Copied ✓',
    email: 'Email',
    phone: 'Phone',
    linkedin: 'LinkedIn',
    github: 'GitHub',
    openTo: 'Open to',
    localTime: '{time} in Riyadh',
    ask: 'Ask the AI assistant',
    direct: 'Direct lines',
  },
  footer: {
    backToTop: 'Back to top ↑',
    note: 'Every object on the bench is generated in code and rendered live in WebGL.',
  },
  caseStudy: {
    role: 'Role',
    context: 'Context',
    status: 'Status',
    category: 'Category',
    challenge: 'The challenge',
    ownership: 'Engineering ownership',
    conceptual: 'Conceptual',
    conceptualViz: 'Conceptual visualization',
    explodeHint: 'Scroll to separate',
    dragHint: 'Drag to rotate',
    illustrative: 'Illustrative diagram',
    techStack: 'Technology stack',
    disclaimerNeeds:
      'This case study is a placeholder. It makes no performance claim and contains no invented results — real role, architecture, dataset, model, and outcomes need to be supplied before publishing.',
    disclaimerNormal:
      'Conceptual visualizations on this page are clearly labelled and are not documentary screenshots or captured production data. Everything else reflects the work as recorded in the source portfolio.',
    discuss: 'Discuss this project →',
    brief: 'Brief',
    contents: 'Contents',
    previous: 'Previous',
    next: 'Next',
    moreProjects: 'More case studies',
    sequence: 'The sequence',
  },
  rangeSequence: {
    hint: 'Scroll to run the lane',
    beats: [
      {
        title: 'The lane',
        body: 'An indoor bay, one rail down the centre of it, and a target that has to arrive exactly where the operator asked — every time, without anyone walking downrange.',
      },
      {
        title: 'The command',
        body: 'The operator picks a target and a distance. The console frames the request, addresses that unit, and puts it on the air as an XBee API packet.',
      },
      {
        title: 'Away',
        body: 'Nothing moves until the acknowledgement comes back. Then the driver comes up, the pinion takes the rack, and the carriage ramps off the near stop.',
      },
      {
        title: 'Downrange',
        body: 'Encoder counts, limit-switch handling and a speed ramp the firmware owns. The carriage knows where it is for the whole of the run, not just at the ends.',
      },
      {
        title: 'Inside the case',
        body: 'The sealed controller that rides with it: the ATSAME70 board, the motor driver, the battery and fuse block, and the radio the whole thing is commanded over.',
      },
      {
        title: 'Home',
        body: 'Return, park on the stop, report position — and take the next command, or a new firmware image, over the same link.',
      },
    ],
  },
};
