import {
  BreakingNewsItem,
  CategoryItem,
  PromptSuggestionItem,
  Story,
  TopicTile,
  TrendingItem,
} from "./types";

export const CATEGORIES: CategoryItem[] = [
  { id: "todays-edition", label: "Today's Edition" },
  { id: "ai", label: "Artificial Intelligence" },
  { id: "startups", label: "Startups" },
  { id: "big-tech", label: "Big Tech" },
  { id: "gadgets", label: "Gadgets" },
  { id: "cybersecurity", label: "Cybersecurity" },
  { id: "science-space", label: "Science & Space" },
  { id: "evs-robotics", label: "EVs & Robotics" },
  { id: "my-feed", label: "My Feed" },
];

export const BREAKING_NEWS: BreakingNewsItem[] = [
  {
    id: "brk-1",
    label: "DEMO BRIEF",
    headline:
      "Next-gen multimodal reasoning models cut enterprise inference latency by 42% in early benchmarks",
    timestamp: "14m ago",
    storyId: "story-gemini-multimodal",
  },
  {
    id: "brk-2",
    label: "DEMO BRIEF",
    headline:
      "Bengaluru & Hyderabad deeptech corridors record $1.4B in Q4 seed and Series A commitments",
    timestamp: "38m ago",
    storyId: "story-india-deeptech",
  },
  {
    id: "brk-3",
    label: "DEMO BRIEF",
    headline:
      "NIST finalizes post-quantum migration timeline for cloud infrastructure providers",
    timestamp: "1h ago",
    storyId: "story-post-quantum",
  },
];

export const STORIES: Story[] = [
  {
    id: "story-gemini-multimodal",
    slug: "next-gen-multimodal-reasoning-architecture",
    headline:
      "Next-Gen Multimodal Models Redefine Real-Time Agentic Reasoning",
    summary:
      "A new wave of native multimodal architectures pairs long-context memory with deterministic tool execution, shifting AI from chat interfaces to autonomous workflows.",
    category: "ai",
    categoryLabel: "Artificial Intelligence",
    author: "Aarav Mehta, Senior AI Correspondent",
    sourceName: "News of Tech Desk (Demo)",
    sourceUrl: "#demo-source",
    publishedAt: "Dec 12, 2026 · 08:30 IST",
    readingTime: "6 min read",
    posterImageUrl: "/images/hero-ai.svg",
    mediaType: "image",
    mediaAlt: "Abstract concentric neural architecture diagram",
    mediaAttribution: "Editorial Illustration · News of Tech Studio",
    mediaProvenance: "Original vector illustration",
    isAiGeneratedIllustration: false,
    quickRead:
      "Native multimodal models now process video, audio, and structured code in a single unified latent space, reducing handoff errors between perception and action by over 40%.",
    quickReadFacts: [
      "Unified latent space processes video, audio, and code together",
      "Enterprise inference latency reduced in early internal benchmarks",
      "Human-in-the-loop signoff remains standard for production deployments",
    ],
    whyItMatters:
      "Eliminating brittle multi-model pipelines lowers operational complexity and makes real-time agentic workflows viable for engineering teams.",
    sources: [
      { title: "News of Tech Research Brief (Demo)", publisher: "News of Tech", url: "#demo-source" },
    ],
    deepRead: [
      "For the past three years, enterprise AI deployments relied on brittle pipelines: one model to transcribe audio, another to parse documents, and a third to reason over text. Each handoff introduced latency and compounded error rates.",
      "The latest generation of unified multimodal architectures eliminates those seams. By training on interleaved streams of video frames, spatial coordinates, and executable code, these systems maintain state across complex multi-step tasks.",
      "Early adopters in semiconductor verification and logistics report that agentic loops—once limited to simple API calls—can now inspect visual dashboards, diagnose anomalies, and propose verified patches with human-in-the-loop signoff.",
    ],
    tags: ["Multimodal AI", "Agents", "Inference"],
    isFeatured: true,
  },
  {
    id: "story-spatial-compute",
    slug: "spatial-computing-lightweight-optics",
    headline: "Spatial Computing Moves Closer to All-Day Lightweight Optics",
    summary:
      "Micro-OLED waveguides and custom low-power silicon bring mixed-reality headsets under 180 grams.",
    category: "gadgets",
    categoryLabel: "Gadgets",
    author: "Elena Vance",
    sourceName: "Hardware Weekly (Demo)",
    sourceUrl: "#demo-source",
    publishedAt: "Dec 12, 2026 · 07:15 IST",
    readingTime: "4 min read",
    posterImageUrl: "/images/topic-gadgets.svg",
    mediaAttribution: "Editorial Illustration · News of Tech Studio",
    quickRead:
      "New waveguide manufacturing yields have crossed 85%, paving the way for sub-180g spatial glasses.",
    deepRead: [
      "Weight and thermal dissipation have been the primary barriers keeping spatial computing tethered to desks. New pancake-free waveguide optics dramatically shrink the front visor.",
    ],
    tags: ["Spatial Computing", "Optics", "Wearables"],
    isEditorsPick: true,
  },
  {
    id: "story-silicon-compute",
    slug: "custom-ai-silicon-rack-scale",
    headline: "Rack-Scale Custom Silicon Challenges Traditional GPU Clusters",
    summary:
      "Hyperscalers and chipmakers are co-designing optical interconnects to break the memory-bandwidth wall.",
    category: "big-tech",
    categoryLabel: "Big Tech",
    author: "Marcus Chen",
    sourceName: "Silicon Ledger (Demo)",
    sourceUrl: "#demo-source",
    publishedAt: "Dec 12, 2026 · 06:45 IST",
    readingTime: "5 min read",
    posterImageUrl: "/images/visual-chips.svg",
    mediaAttribution: "Editorial Illustration · News of Tech Studio",
    quickRead:
      "Optical interconnects inside the rack cut energy per token by 31% compared to copper backplanes.",
    deepRead: [
      "As model parameter counts plateau, memory bandwidth and inter-chip communication have become the defining bottlenecks of modern AI infrastructure.",
    ],
    tags: ["Semiconductors", "Compute", "Data Centers"],
    isEditorsPick: true,
    isLivingVisual: true,
    visualDuration: "0:48",
  },
  {
    id: "story-orbital-launch",
    slug: "reusable-heavy-lift-orbital-cadence",
    headline: "Reusable Heavy-Lift Vehicles Hit Weekly Orbital Launch Cadence",
    summary:
      "Rapid booster refurbishment turns heavy-lift spaceflight into a predictable logistics backbone.",
    category: "science-space",
    categoryLabel: "Science & Space",
    author: "Priya Nair",
    sourceName: "Orbital Dispatch (Demo)",
    sourceUrl: "#demo-source",
    publishedAt: "Dec 12, 2026 · 05:20 IST",
    readingTime: "4 min read",
    posterImageUrl: "/images/visual-space.svg",
    mediaAttribution: "Editorial Illustration · News of Tech Studio",
    quickRead:
      "Automated heat-shield inspection has cut turnaround time between heavy-lift launches to under six days.",
    deepRead: [
      "What once required months of manual tile-by-tile inspection is now handled by autonomous gantry drones and thermal imaging.",
    ],
    tags: ["Spaceflight", "Launchers", "Orbital"],
    isEditorsPick: true,
    isLivingVisual: true,
    visualDuration: "1:05",
  },
  {
    id: "story-physical-ai",
    slug: "why-next-decade-belongs-to-physical-ai",
    headline: "Why the Next Decade Belongs to Physical AI",
    summary:
      "From warehouse humanoids to autonomous surgical arms, foundation models are finally mastering real-world physics and tactile feedback.",
    category: "evs-robotics",
    categoryLabel: "EVs & Robotics",
    author: "Dr. Kabir Rao",
    sourceName: "News of Tech Analysis (Demo)",
    sourceUrl: "#demo-source",
    publishedAt: "Dec 11, 2026 · 21:00 IST",
    readingTime: "10 min read",
    posterImageUrl: "/images/visual-robotics.svg",
    mediaAttribution: "Editorial Illustration · News of Tech Studio",
    quickRead:
      "Sim-to-real reinforcement learning now transfers dexterous manipulation policies to physical robots in hours rather than months.",
    deepRead: [
      "Digital intelligence was the warm-up act. The hardest engineering problems—and the largest economic unlocks—live in unstructured physical environments.",
      "By combining vision-language-action (VLA) models with high-frequency force-torque sensors, robots can now adapt to deformable objects, unexpected obstacles, and human collaborators.",
    ],
    tags: ["Robotics", "Physical AI", "Automation"],
    isInDepth: true,
    isLivingVisual: true,
    visualDuration: "1:15",
  },
  {
    id: "story-india-deeptech",
    slug: "india-deeptech-moment-startups-2027",
    headline: "India's DeepTech Moment: Startups to Watch in 2027",
    summary:
      "A new wave of founders in Bengaluru, Chennai, and Hyderabad is building sovereign silicon, space propulsion, and industrial robotics.",
    category: "startups",
    categoryLabel: "Startups",
    author: "Ananya Sharma",
    sourceName: "Venture & Frontier (Demo)",
    sourceUrl: "#demo-source",
    publishedAt: "Dec 11, 2026 · 18:30 IST",
    readingTime: "7 min read",
    posterImageUrl: "/images/indepth-india.svg",
    mediaAttribution: "Editorial Illustration · News of Tech Studio",
    quickRead:
      "Patient domestic capital and university spinouts have fueled a 3x surge in hardware and deeptech patents.",
    deepRead: [
      "For over a decade, India's startup narrative was dominated by consumer marketplaces and SaaS. Today, engineering talent from IITs and IISc is channeling into hard-tech.",
      "From electric-aviation drivetrains to RISC-V edge accelerators, these startups are designing for global export from day one.",
    ],
    tags: ["India", "DeepTech", "Startups"],
    isInDepth: true,
  },
  {
    id: "story-post-quantum",
    slug: "post-quantum-cryptography-enterprise-migration",
    headline: "The Quiet Race to Post-Quantum Enterprise Security",
    summary:
      "Security teams are auditing decades of TLS certificates and key-exchange protocols before quantum decryption becomes viable.",
    category: "cybersecurity",
    categoryLabel: "Cybersecurity",
    author: "Vikram Desai",
    sourceName: "Zero-Trust Review (Demo)",
    sourceUrl: "#demo-source",
    publishedAt: "Dec 11, 2026 · 15:10 IST",
    readingTime: "8 min read",
    posterImageUrl: "/images/indepth-cyber.svg",
    mediaAttribution: "Editorial Illustration · News of Tech Studio",
    quickRead:
      "Harvest-now, decrypt-later threats are pushing banks and cloud providers to deploy hybrid lattice-based cryptography today.",
    deepRead: [
      "Even though fault-tolerant quantum computers remain years away, sensitive data intercepted today can be stored and decrypted later.",
      "Modern crypto-agility frameworks allow organizations to rotate algorithms without rewriting application logic.",
    ],
    tags: ["Cybersecurity", "Post-Quantum", "Zero Trust"],
    isInDepth: true,
  },
];

export const TRENDING_STORIES: TrendingItem[] = [
  {
    rank: 1,
    id: "tr-1",
    headline: "Autonomous coding agents enter production CI/CD pipelines",
    categoryLabel: "AI",
    readingTime: "4 min",
    storyId: "story-gemini-multimodal",
  },
  {
    rank: 2,
    id: "tr-2",
    headline: "Solid-state EV battery pilot lines hit 450 Wh/kg density",
    categoryLabel: "EVs",
    readingTime: "5 min",
    storyId: "story-physical-ai",
  },
  {
    rank: 3,
    id: "tr-3",
    headline: "Orbital refueling demonstration clears key safety review",
    categoryLabel: "Space",
    readingTime: "3 min",
    storyId: "story-orbital-launch",
  },
  {
    rank: 4,
    id: "tr-4",
    headline: "Bengaluru deeptech funds close $400M hardware-only vehicle",
    categoryLabel: "Startups",
    readingTime: "6 min",
    storyId: "story-india-deeptech",
  },
  {
    rank: 5,
    id: "tr-5",
    headline: "Browser-level passkey sync becomes default across major OSes",
    categoryLabel: "Security",
    readingTime: "4 min",
    storyId: "story-post-quantum",
  },
];

export const EXPLORE_TOPICS: TopicTile[] = [
  {
    id: "top-ai",
    slug: "ai",
    title: "Artificial Intelligence",
    subtitle: "Models · Agents · Safety",
    description: "Foundation models, multimodal reasoning, agentic workflows, and AI safety.",
    categoryId: "ai",
    imageUrl: "/images/hero-ai.svg",
  },
  {
    id: "top-startups",
    slug: "startups",
    title: "Startups",
    subtitle: "Funding · DeepTech · Founders",
    description: "Venture capital, sovereign deeptech, and emerging founder ecosystems.",
    categoryId: "startups",
    imageUrl: "/images/indepth-india.svg",
  },
  {
    id: "top-bigtech",
    slug: "big-tech",
    title: "Big Tech",
    subtitle: "Silicon · Cloud · Platforms",
    description: "Hyperscale infrastructure, custom silicon, and platform strategy.",
    categoryId: "big-tech",
    imageUrl: "/images/visual-chips.svg",
  },
  {
    id: "top-space",
    slug: "science-space",
    title: "Space",
    subtitle: "Launchers · Satellites · Science",
    description: "Reusable orbital launch systems, satellite constellations, and space science.",
    categoryId: "science-space",
    imageUrl: "/images/visual-space.svg",
  },
  {
    id: "top-robotics",
    slug: "evs-robotics",
    title: "Robotics",
    subtitle: "Physical AI · Humanoids · Lab",
    description: "Embodied intelligence, dexterous manipulation, and autonomous systems.",
    categoryId: "evs-robotics",
    imageUrl: "/images/visual-robotics.svg",
  },
  {
    id: "top-cyber",
    slug: "cybersecurity",
    title: "Cybersecurity",
    subtitle: "Zero Trust · Quantum · Defense",
    description: "Post-quantum cryptography, zero-trust architecture, and enterprise defense.",
    categoryId: "cybersecurity",
    imageUrl: "/images/indepth-cyber.svg",
  },
  {
    id: "top-ev",
    slug: "electric-vehicles",
    title: "Electric Vehicles",
    subtitle: "Batteries · Autonomy · Grid",
    description: "Solid-state battery chemistry, autonomous driving, and grid integration.",
    categoryId: "evs-robotics",
    imageUrl: "/images/topic-ev.svg",
  },
  {
    id: "top-gadgets",
    slug: "gadgets",
    title: "Consumer Technology",
    subtitle: "Spatial · Wearables · Audio",
    description: "Lightweight spatial optics, next-gen wearables, and personal computing.",
    categoryId: "gadgets",
    imageUrl: "/images/topic-gadgets.svg",
  },
];

export const PROMPT_SUGGESTIONS: PromptSuggestionItem[] = [
  {
    id: "p-1",
    label: "Latest AI breakthroughs",
    prompt: "Show me the latest AI breakthroughs.",
  },
  {
    id: "p-2",
    label: "Indian startups & funding",
    prompt: "Indian startups and funding news.",
  },
  {
    id: "p-3",
    label: "Cybersecurity",
    prompt: "Everything happening in cybersecurity.",
  },
  {
    id: "p-4",
    label: "Global tech, no gadgets",
    prompt: "Global technology news without gadgets.",
  },
  {
    id: "p-5",
    label: "5-minute tech briefing",
    prompt: "Give me a five-minute tech briefing.",
  },
];
