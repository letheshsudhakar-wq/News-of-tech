import type { CategoryItem, PromptSuggestionItem } from "./types";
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
