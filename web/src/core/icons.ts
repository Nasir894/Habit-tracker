/** Icons a person can pick, by their Phosphor name. Saved by name, so both apps can draw them. */
export const ICON_GROUPS = [
  {
    name: "Body and sleep",
    icons: ["MoonStars", "Bed", "Alarm", "SunHorizon", "Barbell", "PersonSimpleRun", "PersonSimpleWalk", "Bicycle", "Sneaker", "Heartbeat", "Tooth", "Shower"],
  },
  {
    name: "Mind and faith",
    icons: ["Mosque", "HandsPraying", "BookOpen", "Brain", "Notebook", "PencilLine", "Plant", "Leaf", "Heart", "Sun"],
  },
  {
    name: "Staying away",
    icons: ["DeviceMobileSlash", "FilmReel", "Prohibit", "EyeSlash", "Television", "GameController", "InstagramLogo", "YoutubeLogo", "TiktokLogo", "CigaretteSlash", "Hamburger", "Cookie"],
  },
  {
    name: "Food",
    icons: ["Drop", "Carrot", "Orange", "ForkKnife", "Coffee"],
  },
  {
    name: "Work and study",
    icons: ["Briefcase", "Laptop", "Code", "GraduationCap", "Student", "Translate", "Target", "Timer", "Clock", "Lightning"],
  },
  {
    name: "Home and people",
    icons: ["House", "Broom", "PawPrint", "Users", "Phone", "ChatCircle", "Handshake", "PiggyBank", "Wallet"],
  },
  {
    name: "Rewards",
    icons: ["Gift", "ShoppingBag", "TShirt", "Headphones", "Watch", "Ticket", "FilmSlate", "Popcorn", "Pizza", "IceCream", "Airplane", "Car", "Camera", "MusicNotes", "Guitar", "PaintBrush", "Trophy", "Medal", "Star"],
  },
] as const;

/** Only used by badges, not offered to pick. */
export const BADGE_ICONS = ["CalendarCheck", "CheckSquare", "Fire", "Flag", "Flame", "Footprints", "Mountains", "Rows"] as const;

export type IconName = (typeof ICON_GROUPS)[number]["icons"][number] | (typeof BADGE_ICONS)[number];
