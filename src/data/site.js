// Every string, link and asset on the page lives here.

const cdn = 'https://framerusercontent.com/images'

export const images = {
  profile: `${cdn}/qoOl321A37QIZfbMzYlvcGJWC1g.png?scale-down-to=1024`,
  shapes: {
    yellowCube: `${cdn}/jaVohrUAKzleX6rjxEEOPrqeysw.png?width=1024&height=1024`,
    redPyramid: `${cdn}/nSf6ya4FcQ5iCpFIBAboozmlgzA.png?scale-down-to=512`,
    blueCube: `${cdn}/fbDdTEyddMlUKyioryX3T3M3I.png?scale-down-to=512`,
    greenCylinder: `${cdn}/un1NlasO4xdJ3ogUjNzC5U3NsU.png?scale-down-to=512`,
    orangeSphere: `${cdn}/gshDWTLuPfNPn8ZUFpq49jhvIPk.png?scale-down-to=512`,
  },
}

export const nav = {
  links: [
    { label: 'Home', href: '#home' },
    { label: 'About', href: '#about' },
    { label: 'Expertise', href: '#expertise' },
    { label: 'Projects', href: '#projects' },
    { label: 'Contact', href: '#contact' },
  ],
}

export const hero = {
  name: 'Tejaswi Dubey',
  title: 'Brand Builder',
  subtitle: 'Design & Code',
  lede: 'shipping brands and production MVPs for high-growth startups, from the first sketch to launch day.',
  tools: [
    { id: 'mess', label: 'Messy desk' },
    { id: 'tidy', label: 'Cleaned-up mode' },
    { id: 'draw', label: 'Draw on the desk' },
  ],
  // The radio's stations. Files live in public/radio/ (Pixabay Content License,
  // free to use, no attribution needed). The dial cycles through them.
  stations: [
    { freq: '91.1', name: 'Lo-fi', title: 'Lofi Polaroids', artist: 'FASSounds', src: '/radio/lofi-polaroids.mp3' },
    { freq: '94.3', name: 'Chill', title: 'Lofi Chill', artist: 'danyvin', src: '/radio/lofi-chill.mp3' },
    { freq: '98.7', name: 'Jazz', title: 'Elegant Swing', artist: 'andriih', src: '/radio/swing-jazz.mp3' },
  ],
  // Optional link to your own playlist (YouTube Music or Spotify); null hides it.
  playlist: null,
  sticky: ['ideas → launch', 'in 21 days ✦'],
}

// "Currently cooking": what is on the stove right now.
export const cooking = {
  heading: 'Currently cooking',
  intro: 'Building something cool at',
  name: 'iCodejr Academy',
  text: 'On-device AI classrooms for young coders, with ESP32 robotics and a C++ toolchain that runs in the browser.',
  outro: 'Stay tuned for the launch. 🚀',
}

// The About block that closes the page, and the line of links under it.
export const aboutNote = {
  heading: 'About',
  paragraphs: [
    "I'm a brand builder and rapid MVP architect who turns ambitious ideas into products people remember, in weeks rather than months.",
    'My work sits where brand strategy, software engineering and AI meet: identity systems, production React builds, and LLM agents wired into real workflows.',
    'Right now I am an AI and full-stack engineer at iCodejr Academy, shipping a 23-agent Claude marketing system, AI classrooms and in-browser robotics.',
    'I build to make founders smile ☺.',
  ],
  links: [
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/tejaswi-dubey-b4a992227/' },
    { label: 'X (Twitter)', href: 'https://x.com/TejaswiDubey01' },
    { label: 'Resume', href: '/resume.pdf' },
    { label: 'E-mail: mailmeontejaswi@gmail.com', href: 'mailto:mailmeontejaswi@gmail.com' },
  ],
}

// The linocut stamps down both screen edges; each shows its note when clicked.
// shape: square | frame | diamond. icon: one of the drawings in DoodleRails.jsx.
export const doodles = [
  { icon: 'ta', shape: 'square', label: 'Tejaswi' },
  { icon: 'chai', shape: 'frame', label: 'Runs on cutting chai' },
  { icon: 'window', shape: 'square', label: 'Lives in the browser' },
  { icon: 'marigold', shape: 'square', label: 'Marigold mornings' },
  { icon: 'rocket', shape: 'diamond', label: 'Ships in 21 days' },
  { icon: 'kite', shape: 'diamond', label: 'Kite season' },
  { icon: 'moon', shape: 'square', label: 'Late-night builds' },
  { icon: 'lotus', shape: 'frame', label: 'Calm under deadlines' },
]

export const about = {
  heading: 'About',
  paragraphs: [
    "I don't just build websites — I build brands and launch production MVPs people remember. My work sits at the intersection of Brand Strategy, Software Engineering, and Artificial Intelligence.",
    'As a trusted partner for founders and enterprises, I transform ambitious ideas into market-ready digital products in weeks, not months. Every interface is designed to captivate users while maintaining lightning-fast performance.',
    'Engineered for 60 FPS interaction performance, accessibility, GPU acceleration, and edge-delivered AI integration across any industry.',
  ],
  cv: { label: 'View Resume', href: '/resume.pdf' },
}

export const experience = {
  heading: 'Experience',
  items: [
    {
      role: 'AI & Full-Stack Software Engineer',
      company: 'iCodejr Academy',
      period: '2026 - Present',
      description:
        'Shipping a 23-agent Claude marketing system on Google Cloud, iCodejr Studio with on-device AI classrooms, ESP32 robotics with an in-browser WebAssembly C++ toolchain, and core operations.',
      shape: 'yellowCube',
    },
  ],
}

export const expertise = {
  heading: 'Expertise',
  items: [
    {
      number: '01',
      title: 'Brand Building & Identity',
      shape: 'yellowCube',
      description:
        'Crafting iconic visual identities, logo mark systems, design tokens, custom 3D assets, and digital brand guidelines built to scale.',
    },
    {
      number: '02',
      title: 'Rapid 0-to-1 MVP Engineering',
      shape: 'redPyramid',
      description:
        'Building production-ready MVPs in 21 days: React/Next.js, TypeScript, database architecture, API pipelines, and edge deployment.',
    },
    {
      number: '03',
      title: 'AI Systems & LLM Agents',
      shape: 'greenCylinder',
      description:
        'Interfaces that think: Autonomous AI Agents, RAG vector pipelines, voice interfaces, vision models, MCP protocol, and structured outputs.',
    },
    {
      number: '04',
      title: 'Creative 3D & WebGL',
      shape: 'blueCube',
      description:
        'Building experiences impossible with templates: Three.js, React Three Fiber, GLSL, WebGL, WebGPU, Shaders, Post Processing, Physics.',
    },
    {
      number: '05',
      title: 'Fullstack & Cloud Infrastructure',
      shape: 'orangeSphere',
      description:
        'Robust backend & edge infrastructure: Node.js, FastAPI, PostgreSQL, Supabase, Redis, Docker, Vercel Edge, and CI/CD pipelines.',
    },
  ],
}

// Five concept sites, one per kind of business. Each is a real page in this
// build — its entry is work/<slug>/index.html and its source src/sites/<slug>/ —
// so `liveUrl` is a path inside the portfolio rather than an external link.
// Card art lives in public/previews/<slug>-desktop.webp and -phone.webp.
export const projects = {
  heading: 'Recently made',
  glyph: '▶',
  hint: 'Hover a project to peek inside. Click to try it live.',
  intro:
    'Five concept sites for five kinds of business, each designed and built from an empty file. None of them is a mock-up: open one and book the table, reserve the room, plan the trip.',
  cardCta: 'Preview live',
  previewCta: 'Preview here',
  visitCta: 'Open full site',
  note: 'Concept work. The businesses are fictional, nothing you submit leaves your browser, and the photography is from Unsplash.',
  items: [
    {
      slug: 'marigold',
      short: 'Menu, table booking and a pickup tray',
      industry: 'Restaurant & café',
      title: 'Marigold Canteen',
      tagline:
        'An all-day South Indian canteen with the volume up: a searchable menu, table reservations, and a pickup order that adds itself up.',
      year: '2026',
      accent: '#ff4100',
      stage: '#ffc700',
      liveUrl: 'work/marigold/',
      tryThis: [
        'Book a table: choose guests, a date and a time. Slots that are full are greyed out.',
        'Filter the menu to vegan or gluten-free, or search it by name.',
        'Add dishes to the tray and watch packing, GST and the total follow.',
        'Build a filter coffee at the Kaapi bar and see the tumbler change.',
      ],
      design: {
        idea: 'Poster-loud and completely flat. Condensed capitals over bands of orange, yellow and pink, plates cut into circles, blue used only for outlines, and not a single shadow.',
        type: ['Anton', 'Archivo'],
        palette: ['#ff4100', '#ffc700', '#fdbeba', '#1573dd', '#292a2c'],
      },
      build: ['React 19', 'Framer Motion', 'Hand-written CSS', 'Variable fonts', 'Calendar (.ics) export', 'localStorage'],
    },
    {
      slug: 'kurinji',
      short: 'Booking engine with nightly rates',
      industry: 'Hotel & homestay',
      title: 'Kurinji House',
      tagline:
        'A five-room planter’s bungalow in the Nilgiris with a complete booking engine: nightly rates on the calendar, rooms, extras, and a booking you can look up again.',
      year: '2026',
      accent: '#eac486',
      stage: '#193741',
      liveUrl: 'work/kurinji/',
      tryThis: [
        'Pick dates on the two-month calendar. Every night shows its own rate and sold-out nights cannot be crossed.',
        'Choose a room, add a station transfer, and watch the total re-price with tax.',
        'Finish the booking, then find it under “Manage a booking” in the footer and cancel it.',
        'Open any room for its bed, view and floor area.',
      ],
      design: {
        idea: 'Quiet and photographic. Deep teal and linen, a bookish serif for anything said aloud, and gold kept strictly for ornament so the one outlined button always reads as the action.',
        type: ['Newsreader', 'Nunito Sans'],
        palette: ['#193741', '#ebe7e1', '#eac486', '#ffffff'],
      },
      build: ['React 19', 'Framer Motion', 'Seasonal rate engine', 'Focus-trapped dialogs', 'Print stylesheet', 'localStorage'],
    },
    {
      slug: 'stillwater',
      short: 'Treatment booking and an apothecary shop',
      industry: 'Spa & boutique',
      title: 'Stillwater',
      tagline:
        'A bathhouse and apothecary on the Goa coast. Build a visit from treatments, choose a therapist and an hour, and shop the shelf.',
      year: '2026',
      accent: '#a3bfdb',
      stage: '#d5e0ea',
      liveUrl: 'work/stillwater/',
      tryThis: [
        'Add treatments to “Your visit”, then book them with a therapist, a day and a time.',
        'Pick a day that is full and it offers the next free one.',
        'Tilt the gift card with your pointer, then write a name and a note on it.',
        'Fill the bag from the apothecary until delivery becomes free.',
      ],
      design: {
        idea: 'White, mist and one pale blue. A light serif at display sizes, square surfaces against pill buttons, and products set out like specimens on a shelf.',
        type: ['Cormorant Garamond', 'Figtree'],
        palette: ['#ffffff', '#d5e0ea', '#a3bfdb', '#134fc2', '#231f20'],
      },
      build: ['React 19', 'Framer Motion', 'Pointer-driven 3D card', 'Slot availability', 'Cart with thresholds', 'localStorage'],
    },
    {
      slug: 'ninefold',
      short: 'A 3D viewing room for a gallery',
      industry: 'Art gallery',
      title: 'Ninefold',
      tagline:
        'A contemporary gallery in Fort Kochi. Walk the current show in a 3D viewing room hung to scale, then shortlist works and enquire.',
      year: '2026',
      accent: '#ff7f41',
      stage: '#16181d',
      liveUrl: 'work/ninefold/',
      tryThis: [
        'Step into the viewing room: look around, walk closer, change the wall tone.',
        'Filter and sort the works, then open one and zoom in.',
        'Shortlist a few and send a single enquiry for all of them.',
        'Reserve a seat at a talk in the programme.',
      ],
      design: {
        idea: 'The site gets out of the way. Black on white, one typeface at one weight, hairline rules and square corners, with orange reserved for status. Every artwork is generated in code, so nothing here borrows a real artist’s work.',
        type: ['IBM Plex Sans'],
        palette: ['#ffffff', '#000000', '#ff7f41'],
      },
      build: ['React 19', 'CSS 3D transforms', 'Seeded generative SVG', 'Keyboard navigation', 'Framer Motion', 'localStorage'],
    },
    {
      slug: 'bonjour-pondy',
      short: 'Day-by-day trip planner with a live map',
      industry: 'Travel & trip planning',
      title: 'Bonjour Pondy',
      tagline:
        'A trip planner for Pondicherry. Say how long you have and what you like, and it lays out each day by hour and distance on a map you can rearrange.',
      year: '2026',
      accent: '#ffd400',
      stage: '#0a66ff',
      liveUrl: 'work/bonjour-pondy/',
      tryThis: [
        'Build a trip, then shuffle it or change the pace from easy to packed.',
        'Move, swap or remove a stop. Arrival times and walking distances recalculate.',
        'Switch the map to 3D and the pins stand up.',
        'Check the month you are travelling in, and what the trip will cost.',
      ],
      design: {
        idea: 'Sun yellow, sea blue and ink, with pink for the one thing you press. A town drawn in flat shapes along the curve of the horizon, and a map in the same hand.',
        type: ['Changa One', 'Instrument Sans'],
        palette: ['#ffd400', '#0a66ff', '#1d1d1b', '#e0106f', '#fff7d6'],
      },
      build: ['React 19', 'Itinerary engine', 'Leaflet satellite map', 'CSS 3D tilt', 'Print stylesheet', 'localStorage'],
    },
  ],
}

// "Other work": where else to find me. Cards after the projects.
export const elsewhere = {
  heading: 'Other work',
  glyph: '⁕',
  items: [
    {
      title: 'LinkedIn',
      meta: 'Career · case notes',
      text: 'Where the longer write-ups live: what shipped, how long it took, and what I learned.',
      href: 'https://www.linkedin.com/in/tejaswi-dubey-b4a992227/',
      mark: 'in',
      color: '#0a66c2',
    },
    {
      title: 'X (Twitter)',
      meta: 'Building in public',
      text: 'Work in progress, small experiments and the occasional thread on AI products.',
      href: 'https://x.com/TejaswiDubey01',
      mark: '𝕏',
      color: '#111111',
    },
    {
      title: 'Book a call',
      meta: 'Calendly · 30 min',
      text: 'Have an idea that needs to exist in three weeks? Grab a slot and bring the napkin sketch.',
      href: 'https://calendly.com/mailmeontejaswi/30min',
      mark: '☎',
      color: '#ff6a3d',
    },
    {
      title: 'Resume',
      meta: 'PDF · one page',
      text: 'Experience, stack and selected launches on one page.',
      href: '/resume.pdf',
      mark: 'CV',
      color: '#4f7d5c',
    },
  ],
}

export const footer = {
  // The card that opens the footer; the hero's button lands here.
  deal: {
    heading: "What's my deal?",
    text: [
      'I build brands and production MVPs for founders who would rather launch than wait.',
      'Strategy, design and engineering in one pair of hands, so nothing gets lost in a hand-off.',
    ],
    email: 'mailmeontejaswi@gmail.com',
    lookingHeading: 'What I look for',
    looking: ['Founders who want to ship fast', 'Brands with a story worth telling', 'AI products people actually use'],
    cta: { label: "let's chat!", href: 'https://calendly.com/mailmeontejaswi/30min' },
    rocket: 'click to launch',
  },
  ticker: ['Idea → brand → MVP → launch', 'Currently booking sprints', 'Design and code, one pair of hands', 'Ships in 21 days', 'Built with care'],
  columns: [
    {
      heading: 'Capabilities',
      links: [
        { label: 'Rapid MVP Sprint', href: '#expertise' },
        { label: 'Brand Building', href: '#expertise' },
        { label: 'AI Engineering', href: '#expertise' },
        { label: 'Creative 3D Dev', href: '#expertise' },
      ],
    },
    {
      heading: 'Navigation',
      links: [
        { label: 'Home', href: '#home' },
        { label: 'About', href: '#about' },
        { label: 'Elsewhere', href: '#elsewhere' },
        { label: 'Projects', href: '#projects' },
      ],
    },
    {
      heading: 'Social',
      links: [
        { label: 'X (Twitter)', href: 'https://x.com/TejaswiDubey01' },
        { label: 'LinkedIn', href: 'https://www.linkedin.com/in/tejaswi-dubey-b4a992227/' },
        { label: 'Resume (PDF)', href: '/resume.pdf' },
      ],
    },
  ],
  copyright: { prefix: '© Copyright', year: '2026' },
  credits: { text: 'Brand Builder & Rapid MVP Architect for Startups' },
}
