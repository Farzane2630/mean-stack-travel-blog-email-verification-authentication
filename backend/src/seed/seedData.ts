import type { BudgetTier, PostStatus } from "../models/travelPost.model.js";
import type { UserRole } from "../models/user.model.js";

export interface SeedUser {
  key: string;
  name: string;
  email: string;
  role: UserRole;
  bio: string;
  avatarUrl: string;
}

export interface SeedPost {
  title: string;
  slug: string;
  summary: string;
  contentMarkdown: string;
  coverImageUrl: string;
  authorKey: string;
  country: string;
  city: string;
  region: string;
  coordinates?: { lat: number; lng: number };
  startDate: string;
  endDate: string;
  budgetTier: BudgetTier;
  tags: string[];
  status: PostStatus;
  publishedAt: string | null;
  likesCount: number;
  bookmarksCount: number;
  viewsCount: number;
}

export interface SeedComment {
  postSlug: string;
  authorKey: string;
  body: string;
}

export const SEED_USERS: SeedUser[] = [
  {
    key: "elena",
    name: "Elena Vance",
    email: "elena.vance@travelhub.example",
    role: "author",
    bio: "Architectural photographer and slow-rail correspondent covering East Asia and southern Europe.",
    avatarUrl: "/images/user.avif",
  },
  {
    key: "mateo",
    name: "Mateo Alverez",
    email: "mateo.alverez@travelhub.example",
    role: "author",
    bio: "Mountain guide and field essayist documenting backcountry routes across the Andes and Iberia.",
    avatarUrl: "/images/user.avif",
  },
  {
    key: "nadia",
    name: "Nadia Benali",
    email: "nadia.benali@travelhub.example",
    role: "reader",
    bio: "Urban sketcher collecting independent bookshops, tea houses, and neighborhood bakeries.",
    avatarUrl: "/images/user.avif",
  },
];

export const SEED_POSTS: SeedPost[] = [
  {
    title: "Before the Lanterns Fade: Five Quiet Dawns in Kyoto",
    slug: "before-the-lanterns-fade-five-quiet-dawns-in-kyoto",
    summary:
      "Walking Gion, Philosopher's Path, and Arashiyama between 5:30 and 8:00 AM reveals a hush of cedar woodwork, rain-slick flagstones, and neighborhood tea counters.",
    contentMarkdown: `## Why Dawn Changes Everything in Kyoto

By 9:30 AM, Kyoto's best-known lanes belong to tour coaches and tripod queues. Step outside at 5:45 AM with a thermos of roasted hojicha, and the city feels entirely different: temple gates creak open to sweepers, delivery bicycles hum over damp cobbles, and mist clings to the cedar eaves of Higashiyama.

### Route 01 — Higashiyama to Kiyomizu Ridge
Begin at Yasaka Pagoda while the paper lanterns still hold an amber glow. Walk south along Ninenzaka before any shutter opens, taking time to notice the joinery and plaster walls that define Meiji-era machiya townhouses.

- **Start time**: 05:30 AM at Hanamikoji Lane
- **Distance**: 4.2 km easy cobblestone walk
- **Morning stop**: Any standing kissaten serving thick-cut toast and siphon coffee near Gojo

### Route 02 — Canal Walk & Moss Gardens
Take the Keihan line north to Demachiyanagi and trace the Takano River toward Nanzen-ji. Even in peak autumn, the northern edge of the Philosopher's Path stays calm until mid-morning, leaving the water channels and brick aqueduct in clear relief.

### Practical Notes on Pacing & Budget
Staying in a modest machiya guesthouse in Nakagyo keeps rail transfers under fifteen minutes while avoiding premium riverfront tariffs. Book temple garden slots only where strictly required; the richest hours in Kyoto remain un-ticketed neighborhood walks.`,
    coverImageUrl: "/images/story_kyoto_morning_1797354191699.jpg",
    authorKey: "elena",
    country: "Japan",
    city: "Kyoto",
    region: "Kansai",
    coordinates: { lat: 35.0037, lng: 135.7785 },
    startDate: "2026-04-04",
    endDate: "2026-04-09",
    budgetTier: "midrange",
    tags: ["japan", "slow-travel", "architecture", "walking"],
    status: "published",
    publishedAt: "2026-04-14T08:00:00.000Z",
    likesCount: 42,
    bookmarksCount: 19,
    viewsCount: 318,
  },
  {
    title: "Granite and Wind: Crossing the Fitz Roy Valley in Shoulder Season",
    slug: "granite-and-wind-crossing-the-fitz-roy-valley",
    summary:
      "An unhurried six-day trek out of El Chalten when autumn lenga forests turn crimson and the Patagonian steppe empties out before winter snow.",
    contentMarkdown: `## Shoulder Season on the Southern Ice Field Edge

Most trekkers pack into El Chalten between December and February. Arrive in late March instead and the trails quiet down immediately, trading long daylight for crisp morning frost and deep copper foliage across the lenga beech forests.

### Gear & Weather Discipline
Patagonian weather pivots in twenty minutes. Pack a reliable hardshell, trekking poles for steep scree approaches below Laguna de los Tres, and waterproof liners inside your daypack even when the dawn sky breaks cloudless.

- **Basecamp**: El Chalten village hostels and refugios
- **Key trail**: Laguna Torre to Madre e Hija link to Poincenot
- **Daily budget strategy**: Self-cater lunches at local bakeries and reserve sit-down stews for evening recovery

### Timing the Alpenglow
For the classic granite spire reflection, leave Poincenot camp ninety minutes before sunrise with a headlamp. The final 400-meter climb rewards early starters with fifty minutes of pink light before katabatic gusts pick up around 9:00 AM.`,
    coverImageUrl: "/images/story_patagonia_peaks_1797354191319.jpg",
    authorKey: "mateo",
    country: "Argentina",
    city: "El Chalten",
    region: "Patagonia",
    coordinates: { lat: -49.3315, lng: -72.8863 },
    startDate: "2026-03-20",
    endDate: "2026-03-26",
    budgetTier: "budget",
    tags: ["patagonia", "hiking", "mountains", "argentina"],
    status: "published",
    publishedAt: "2026-04-02T11:30:00.000Z",
    likesCount: 64,
    bookmarksCount: 31,
    viewsCount: 512,
  },
  {
    title: "Terracotta Hills and River Mist: Four Days on Foot in Alfama",
    slug: "terracotta-hills-and-river-mist-alfama-lisbon",
    summary:
      "Tracing Lisbon's oldest hillside quarter through neighborhood tascas, tiled stairways, and sunset miradouros overlooking the Tagus estuary.",
    contentMarkdown: `## Climbing Lisbon Without Checking a Map

Alfama resists rigid itineraries. Its Moorish street grid folds back on itself in narrow limestone staircases, laundry-strung balconies, and sudden terraces that open out to the Tagus river basin.

### Morning Rhythm Around Sao Vicente
Skip the crowded tram queue at Martim Moniz and ride uphill early toward Graca, then drift downward on foot. Stop at corner pastelarias for espresso and warm pastéis de nata before visiting the Tuesday and Saturday market at Campo de Santa Clara.

- **Neighborhood anchor**: Largo das Portas do Sol at first light
- **Afternoon refuge**: Tilework rooms inside the National Azulejo Museum
- **Dinner rule**: Follow chalkboard menus three streets back from the main viewpoints

### Crossing to Cacilhas
Before dusk, board the ten-minute ferry from Cais do Sodre to Cacilhas on the south bank. Watching Lisbon's limestone hills turn amber across the water gives the city's topography a clarity you never grasp from street level.`,
    coverImageUrl: "/images/story_lisbon_terracotta_1797354191961.jpg",
    authorKey: "elena",
    country: "Portugal",
    city: "Lisbon",
    region: "Estremadura",
    coordinates: { lat: 38.7117, lng: -9.1303 },
    startDate: "2026-05-02",
    endDate: "2026-05-06",
    budgetTier: "midrange",
    tags: ["portugal", "lisbon", "food", "city-walk"],
    status: "published",
    publishedAt: "2026-05-11T10:15:00.000Z",
    likesCount: 29,
    bookmarksCount: 14,
    viewsCount: 245,
  },
  {
    title: "Courtyard Geometry: Shade, Water, and Craft in Marrakech",
    slug: "courtyard-geometry-shade-water-and-craft-in-marrakech",
    summary:
      "How traditional riad architecture cools the medina, plus a slow itinerary linking zellige workshops, spice markets, and Atlas day trails.",
    contentMarkdown: `## Architecture Built Around Silence

Step through a heavy cedar door off a bustling derb in Marrakech and the acoustic shift is immediate. Thick rammed-earth walls, central orange trees, and a tiled fountain work together as passive climate engineering, dropping afternoon temperatures noticeably without mechanical noise.

### Craft Guilds Worth Visiting Respectfully
Spend a morning around the leather, brass, and cedar-carving alleys north of Ben Youssef Madrasa. Ask before photographing artisans at work, and look for cooperative workshops where pricing is transparent and craftsmanship stays local.

- **Quiet morning visit**: Jardin Majorelle at opening bell or Le Jardin Secret
- **Lunch ritual**: Slow-braised lamb or vegetable tangia near Rahba Kedima
- **Evening atmosphere**: Rooftop mint tea as the call to prayer carries across the Koutoubia skyline`,
    coverImageUrl: "/images/story_marrakech_riad_1797354192336.jpg",
    authorKey: "elena",
    country: "Morocco",
    city: "Marrakech",
    region: "Marrakech-Safi",
    coordinates: { lat: 31.6295, lng: -7.9811 },
    startDate: "2026-02-10",
    endDate: "2026-02-15",
    budgetTier: "luxury",
    tags: ["morocco", "architecture", "craft", "design"],
    status: "published",
    publishedAt: "2026-02-21T09:00:00.000Z",
    likesCount: 51,
    bookmarksCount: 27,
    viewsCount: 410,
  },
  {
    title: "Late-Night Bookshops and Espresso Bars of Buenos Aires",
    slug: "late-night-bookshops-and-espresso-bars-buenos-aires",
    summary:
      "From El Ateneo Grand Splendid to San Telmo antiques and midnight milongas, navigating a city whose cultural calendar truly starts after nine.",
    contentMarkdown: `## A Metropolis on Night Owls' Time

Buenos Aires rewards travelers who adjust their clocks. Cafes along Avenida de Mayo open quietly at breakfast, independent bookshops stay illuminated past midnight on Avenida Corrientes, and neighborhood parrillas rarely fill before 9:30 PM.

### Neighborhood Sequence
Pair a morning architectural walk in Recoleta with an afternoon in Palermo Viejo's courtyard bookshops, then take the Subte south to San Telmo for cobblestone plazas and historic bodegones.`,
    coverImageUrl: "/images/beunos-aires.jpg",
    authorKey: "mateo",
    country: "Argentina",
    city: "Buenos Aires",
    region: "Rio de la Plata",
    coordinates: { lat: -34.6037, lng: -58.3816 },
    startDate: "2026-01-12",
    endDate: "2026-01-17",
    budgetTier: "budget",
    tags: ["argentina", "culture", "books", "city-walk"],
    status: "published",
    publishedAt: "2026-01-25T15:00:00.000Z",
    likesCount: 23,
    bookmarksCount: 11,
    viewsCount: 184,
  },
  {
    title: "Winter Rail Notes:Crossing the Bernina Pass in Fresh Snow",
    slug: "winter-rail-notes-crossing-the-bernina-pass",
    summary:
      "Draft field notes on regional trains, alpine passes, and staying warm on a budget in Graubunden.",
    contentMarkdown: `## Work in Progress: Alpine Rail Dispatch

Tracing the Rhaetian Railway from Chur across the Landwasser Viaduct and up to Ospizio Bernina at 2,253 meters without paying luxury panoramic supplements — regional cars share the exact same tracks with opening windows for photography.`,
    coverImageUrl: "/images/best-story.jpg",
    authorKey: "elena",
    country: "Switzerland",
    city: "Pontresina",
    region: "Graubunden",
    coordinates: { lat: 46.4906, lng: 9.9036 },
    startDate: "2026-12-01",
    endDate: "2026-12-04",
    budgetTier: "midrange",
    tags: ["rail", "alps", "winter"],
    status: "draft",
    publishedAt: null,
    likesCount: 0,
    bookmarksCount: 0,
    viewsCount: 0,
  },
];

export const SEED_COMMENTS: SeedComment[] = [
  {
    postSlug: "before-the-lanterns-fade-five-quiet-dawns-in-kyoto",
    authorKey: "nadia",
    body: "The 5:30 AM start at Hanamikoji made all the difference on our spring trip—thank you for noting the Demachiyanagi river walk too.",
  },
  {
    postSlug: "granite-and-wind-crossing-the-fitz-roy-valley",
    authorKey: "elena",
    body: "March colors in the lenga forest look unbeatable. Did you need crampons on the final Laguna de los Tres ascent?",
  },
  {
    postSlug: "terracotta-hills-and-river-mist-alfama-lisbon",
    authorKey: "nadia",
    body: "Taking the ferry to Cacilhas at sunset is still my favorite memory of Lisbon.",
  },
];
