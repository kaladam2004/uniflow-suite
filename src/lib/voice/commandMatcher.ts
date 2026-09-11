import type { SmartSidebarItem } from "@/components/smart";

/** Cyrillic → latin transliteration so tg/ru/en commands compare on one alphabet. */
const CYR_MAP: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", ғ: "g", д: "d", е: "e", ё: "yo", ж: "j",
  з: "z", и: "i", ӣ: "i", й: "y", к: "k", қ: "k", л: "l", м: "m", н: "n",
  о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ӯ: "u", ф: "f", х: "h",
  ҳ: "h", ц: "ts", ч: "ch", ҷ: "j", ш: "sh", щ: "sh", ъ: "", ы: "i", ь: "",
  э: "e", ю: "yu", я: "ya",
};

export function translit(input: string): string {
  return input
    .toLowerCase()
    .split("")
    .map((ch) => (CYR_MAP[ch] !== undefined ? CYR_MAP[ch] : ch))
    .join("")
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Strip common Tajik/Russian grammatical endings so "донишҷӯёнро" ≈ "донишҷӯ". */
function stem(word: string): string {
  let w = word;
  for (const suffix of ["horo", "yonro", "onro", "hoi", "ho", "yon", "ro", "ov", "ami", "ov", "ie", "iy", "ov", "ы", "ov"]) {
    if (w.length > suffix.length + 2 && w.endsWith(suffix)) {
      w = w.slice(0, -suffix.length);
      break;
    }
  }
  return w;
}

function tokens(text: string): string[] {
  return translit(text)
    .split(" ")
    .filter((w) => w.length > 1)
    .map(stem);
}

/** Words that carry no routing meaning. */
const STOP = new Set([
  "kusho", "kushoed", "kusho", "boz", "kun", "kuned", "otkroy", "otkri", "otkroyte",
  "open", "pokaji", "pokaji", "pokajite", "show", "menyu", "sahifa", "sahifai",
  "stranitsa", "stranitsu", "page", "mero", "man", "ba", "dar", "the", "va", "i",
]);

export interface VoiceRouteMatch {
  item: SmartSidebarItem;
  score: number;
}

/** Levenshtein distance for short words (ASR + grammar endings tolerance). */
function distance(a: string, b: string): number {
  if (a === b) return 0;
  const prev = new Array(b.length + 1).fill(0).map((_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let last = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, last + (a[i - 1] === b[j - 1] ? 0 : 1));
      last = tmp;
    }
  }
  return prev[b.length];
}

/** Score how well a command matches one navigation item. */
function scoreItem(cmdWords: string[], item: SmartSidebarItem): number {
  const targetWords = new Set(
    [...tokens(item.label), ...tokens(item.labelRu ?? ""), ...tokens(item.to.replace(/[/-]/g, " "))],
  );
  let score = 0;
  for (const w of cmdWords) {
    if (STOP.has(w)) continue;
    for (const t of targetWords) {
      if (t === w) { score += 3; break; }
      if (t.length > 3 && w.length > 3 && (t.startsWith(w) || w.startsWith(t))) { score += 2; break; }
      if (t.length > 4 && w.length > 4 && distance(t, w) <= 2) { score += 2; break; }
    }
  }
  return score;
}


/** Best local (offline) match of a spoken command against the role's menu. */
export function matchRoute(command: string, items: SmartSidebarItem[]): VoiceRouteMatch | null {
  const cmdWords = tokens(command).filter((w) => !STOP.has(w));
  if (cmdWords.length === 0 || items.length === 0) return null;

  let best: VoiceRouteMatch | null = null;
  for (const item of items) {
    const score = scoreItem(cmdWords, item);
    if (score > 0 && (!best || score > best.score)) best = { item, score };
  }
  return best && best.score >= 2 ? best : null;
}

/** Role words a command can ask to filter by (users page etc.). */
const ROLE_WORDS: Record<string, string[]> = {
  teacher: ["omuzgor", "muallim", "prepodavatel", "uchitel", "teacher", "omuzgoron"],
  student: ["donishju", "student", "studentov", "studenti"],
  curator: ["kurator", "curator"],
  parent: ["volidayn", "roditel", "parent"],
  dean: ["dekan", "dean"],
  vice_dean: ["muovin", "zamdekan"],
  head_of_department: ["mudir", "zaveduyush", "hod"],
  registrar: ["registrator", "registrar"],
  librarian: ["kitobdor", "bibliotekar", "librarian"],
  dormitory_manager: ["hobgoh", "komendant", "obshejit"],
  rector: ["rektor", "rector"],
  super_admin: ["administrator", "admin"],
};

const STATUS_WORDS: Record<string, string[]> = {
  active: ["faol", "aktiv", "active", "deystvuyush"],
  blocked: ["basta", "blok", "blocked", "zablokirov"],
};

/** Extract filter parameters (role / status / free-text query) from a command. */
export function extractFilters(command: string): Record<string, string> {
  const words = tokens(command);
  const params: Record<string, string> = {};

  for (const [role, variants] of Object.entries(ROLE_WORDS)) {
    if (words.some((w) => variants.some((v) => v.startsWith(w) || w.startsWith(v)))) {
      params.role = role;
      break;
    }
  }
  for (const [status, variants] of Object.entries(STATUS_WORDS)) {
    if (words.some((w) => variants.some((v) => v.startsWith(w) || w.startsWith(v)))) {
      params.status = status;
      break;
    }
  }

  // Explicit search: "ҷустуҷӯ ...", "поиск ...", "search ..."
  const m = command.match(/(?:ҷустуҷӯ|чустучу|ҷӯст|поиск|найди|search|find)\s+(.{2,40})$/i);
  if (m) params.q = m[1].trim();

  return params;
}
