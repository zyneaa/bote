export type Category = "KING" | "QUEEN" | "PRINCE" | "PRINCESS" | "SINGER" | "PERFORMANCE";

export interface Candidate {
  id: string;
  category: Category;
  name: string;
  song: string;
  photo: string;
  active: boolean;
  sort_order: number;
  created_at: string;
}

export interface Performance {
  id: string;
  name: string;
  photo: string;
  active: boolean;
  sort_order: number;
  created_at: string;
}

export interface PublicState {
  allow_vote_changes: boolean;
  categories: Category[];
  performances: Performance[];
  candidates: Candidate[];
  credits: Credit[];
  server_time: string;
}

export interface Credit {
  id: string;
  name: string;
  semester: string;
  job_title: string;
  sort_order: number;
  created_at: string;
}

export interface AdminUser {
  username: string;
  created_at: string;
  updated_at: string;
}

export interface Choices {
  [category: string]: string;
}

export interface ScanResponse {
  token: string;
  id: string;
  choices: Choices;
}

export interface ResultRow {
  category: Category;
  target_id: string;
  name: string;
  photo: string;
  votes: number;
}

export interface Paged<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

export interface VoterVote {
  category: Category;
  target_id: string;
  name: string;
  photo: string;
}

export interface Voter {
  student_id: string;
  name: string;
  nrc: string;
  odds: number;
  created_at: string;
  voter_hash: string;
}

/** One lucky-spin pool entry / winner. */
export interface SpinWinner {
  student_id: string;
  name: string;
  odds: number;
}

export interface LogEvent {
  id?: number;
  at: string;
  kind: "vote" | "change" | "noop" | "reject" | "flush" | "admin" | "voter";
  message: string;
  category?: string;
  target_id?: string;
  voter_hash?: string;
  actor?: string;
}

/** WebSocket URL for the live log stream (token goes in the query string). */
export function logsSocketURL(): string {
  const proto = location.protocol === "https:" ? "wss:" : "ws:";
  return `${proto}//${location.host}/api/admin/logs/ws?token=${encodeURIComponent(session.adminToken() || "")}`;
}

export interface ActivityPoint {
  t: string;
  votes: number;
}

export interface AdminOverview {
  allow_vote_changes: boolean;
  performances: Performance[];
  candidates: Candidate[];
  projects: Project[];
  esports_teams: EsportsTeam[];
  standings: Standing[];
  brackets: EsportsBracket[];
  credits: Credit[];
  students: number;
  votes: number;
}

export interface Project {
  id: string;
  name: string;
  cover_photo: string;
  description: string;
  team: string;
  members: string;
  photos: string[];
  active: boolean;
  sort_order: number;
  created_at: string;
}

export interface EsportsPlayer {
  name: string;
  real_name: string;
  role: string;
}

export interface EsportsTeam {
  id: string;
  name: string;
  logo: string;
  game: string;
  members: string;
  roster_photo: string;
  won: number;
  lost: number;
  points: number;
  commander: string;
  game_number: string;
  semester: string;
  role: string;
  real_name: string;
  players: EsportsPlayer[];
  league: string;
  active: boolean;
  sort_order: number;
  created_at: string;
}

export interface Standing {
  id: string;
  rank: number;
  team: string;
  game: string;
  stage: string;
  played: number;
  won: number;
  lost: number;
  points: number;
  game1: number;
  game2: number;
  game3: number;
  sort_order: number;
}

export interface EsportsBracket {
  id: string;
  game: string;
  league: string;
  side: string;
  round: number;
  slot: number;
  team_a: string;
  team_b: string;
  score_a: number;
  score_b: number;
  created_at: string;
}

/** Fixed e-sports games. Only MLBB is played as teams; the rest are solo. */
export const ESPORTS_GAMES = [
  { name: "Mobile Legends: Bang Bang", short: "MLBB", solo: false, logo: "/games/mlbb.png" },
  { name: "Magic Chess: Go Go", short: "Magic Chess", solo: true, logo: "/games/magic-chess.png" },
  { name: "eFootball", short: "eFootball", solo: true, logo: "/games/efootball.svg" },
] as const;

export type EsportsGame = (typeof ESPORTS_GAMES)[number]["name"];

export interface Showcase {
  projects: Project[];
  esports_teams: EsportsTeam[];
  standings: Standing[];
  brackets: EsportsBracket[];
}

const TOKEN_KEY = "voter_token";
const ADMIN_KEY = "admin_token";

/**
 * Downscale large photos in the browser before upload (max 1600px, JPEG). Phone
 * cameras produce 5-10MB images that stall on slow links / hit timeouts; this
 * keeps uploads fast and reliable. Falls back to the original file on any error.
 */
async function shrinkImage(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/svg+xml" || file.type === "image/gif") return file;
  const MAX = 1600;
  let w = 0;
  let h = 0;
  let src: CanvasImageSource | null = null;
  try {
    if (typeof createImageBitmap === "function") {
      const bm = await createImageBitmap(file);
      w = bm.width;
      h = bm.height;
      src = bm;
    }
  } catch {
    /* try the <img> path below */
  }
  if (!src) {
    try {
      const url = URL.createObjectURL(file);
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const im = new Image();
        im.onload = () => resolve(im);
        im.onerror = () => reject(new Error("decode failed"));
        im.src = url;
      });
      URL.revokeObjectURL(url);
      w = img.naturalWidth;
      h = img.naturalHeight;
      src = img;
    } catch {
      return file;
    }
  }
  if (!w || !h) return file;
  const scale = Math.min(1, MAX / Math.max(w, h));
  if (scale === 1 && file.size <= 600 * 1024) return file;
  const cw = Math.max(1, Math.round(w * scale));
  const ch = Math.max(1, Math.round(h * scale));
  const canvas = document.createElement("canvas");
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext("2d");
  if (!ctx) return file;
  ctx.drawImage(src, 0, 0, cw, ch);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.86));
  if (!blob || blob.size >= file.size) return file;
  const base = file.name.replace(/\.[^.]+$/, "") || "photo";
  return new File([blob], `${base}.jpg`, { type: "image/jpeg" });
}

export const session = {
  voterToken: () => localStorage.getItem(TOKEN_KEY),
  setVoter: (t: string) => localStorage.setItem(TOKEN_KEY, t),
  clearVoter: () => localStorage.removeItem(TOKEN_KEY),
  adminToken: () => localStorage.getItem(ADMIN_KEY),
  setAdmin: (t: string) => localStorage.setItem(ADMIN_KEY, t),
  clearAdmin: () => localStorage.removeItem(ADMIN_KEY),
};

async function request<T>(path: string, opts: RequestInit = {}, admin = false): Promise<T> {
  const headers: Record<string, string> = {};
  if (!(opts.body instanceof FormData)) headers["Content-Type"] = "application/json";
  const tok = admin ? session.adminToken() : session.voterToken();
  if (tok) headers.Authorization = `Bearer ${tok}`;

  const res = await fetch(path, { ...opts, headers: { ...headers, ...(opts.headers || {}) } });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(body.error || `request failed (${res.status})`) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  return body as T;
}

export const api = {
  state: () => request<PublicState>("/api/state"),
  showcase: () => request<Showcase>("/api/showcase"),

  scan: (raw: string) =>
    request<ScanResponse>("/api/auth/scan", { method: "POST", body: JSON.stringify({ raw }) }),

  scanManual: (student_id: string, nrc: string) =>
    request<ScanResponse>("/api/auth/scan", {
      method: "POST",
      body: JSON.stringify({ student_id, nrc }),
    }),

  me: () => request<{ choices: Choices }>("/api/me"),

  vote: (category: Category, target_id: string) =>
    request<{ changed: boolean; choices: Choices }>("/api/vote", {
      method: "POST",
      body: JSON.stringify({ category, target_id }),
    }),

  admin: {
    login: (username: string, password: string) =>
      request<{ token: string; username: string }>("/api/admin/login", {
        method: "POST",
        body: JSON.stringify({ username, password }),
      }),
    logout: () => request("/api/admin/logout", { method: "POST" }, true),
    overview: () => request<AdminOverview>("/api/admin/overview", {}, true),
    setAllowChanges: (allow: boolean) =>
      request<{ allow_vote_changes: boolean }>(
        "/api/admin/settings",
        { method: "POST", body: JSON.stringify({ allow_vote_changes: allow }) },
        true,
      ),
    createPerf: (name: string, photo = "") =>
      request<Performance>("/api/admin/performances", { method: "POST", body: JSON.stringify({ name, photo }) }, true),
    updatePerf: (id: string, patch: Partial<Pick<Performance, "name" | "photo" | "active" | "sort_order">>) =>
      request<Performance>(`/api/admin/performances/${id}`, { method: "PUT", body: JSON.stringify(patch) }, true),
    deletePerf: (id: string) =>
      request(`/api/admin/performances/${id}`, { method: "DELETE" }, true),

    createCandidate: (c: { category: Category; name: string; song?: string; photo: string; sort_order?: number }) =>
      request<Candidate>("/api/admin/candidates", { method: "POST", body: JSON.stringify(c) }, true),
    updateCandidate: (id: string, patch: Partial<Pick<Candidate, "name" | "song" | "photo" | "active" | "sort_order">>) =>
      request<Candidate>(`/api/admin/candidates/${id}`, { method: "PUT", body: JSON.stringify(patch) }, true),
    deleteCandidate: (id: string, category: Category) =>
      request(`/api/admin/candidates/${id}?category=${category}`, { method: "DELETE" }, true),

    createProject: (p: Partial<Project>) =>
      request<Project>("/api/admin/projects", { method: "POST", body: JSON.stringify(p) }, true),
    updateProject: (id: string, patch: Partial<Project>) =>
      request<Project>(`/api/admin/projects/${id}`, { method: "PUT", body: JSON.stringify(patch) }, true),
    deleteProject: (id: string) =>
      request(`/api/admin/projects/${id}`, { method: "DELETE" }, true),

    createTeam: (t: Partial<EsportsTeam>) =>
      request<EsportsTeam>("/api/admin/teams", { method: "POST", body: JSON.stringify(t) }, true),
    updateTeam: (id: string, patch: Partial<EsportsTeam>) =>
      request<EsportsTeam>(`/api/admin/teams/${id}`, { method: "PUT", body: JSON.stringify(patch) }, true),
    deleteTeam: (id: string) =>
      request(`/api/admin/teams/${id}`, { method: "DELETE" }, true),

    createStanding: (s: Partial<Standing>) =>
      request<Standing>("/api/admin/standings", { method: "POST", body: JSON.stringify(s) }, true),
    updateStanding: (id: string, patch: Partial<Standing>) =>
      request<Standing>(`/api/admin/standings/${id}`, { method: "PUT", body: JSON.stringify(patch) }, true),
    deleteStanding: (id: string) =>
      request(`/api/admin/standings/${id}`, { method: "DELETE" }, true),

    createBracket: (b: Partial<EsportsBracket>) =>
      request<EsportsBracket>("/api/admin/brackets", { method: "POST", body: JSON.stringify(b) }, true),
    updateBracket: (id: string, patch: Partial<EsportsBracket>) =>
      request<EsportsBracket>(`/api/admin/brackets/${id}`, { method: "PUT", body: JSON.stringify(patch) }, true),
    deleteBracket: (id: string) =>
      request(`/api/admin/brackets/${id}`, { method: "DELETE" }, true),

    createCredit: (c: Partial<Credit>) =>
      request<Credit>("/api/admin/credits", { method: "POST", body: JSON.stringify(c) }, true),
    updateCredit: (id: string, patch: Partial<Credit>) =>
      request<Credit>(`/api/admin/credits/${id}`, { method: "PUT", body: JSON.stringify(patch) }, true),
    deleteCredit: (id: string) =>
      request(`/api/admin/credits/${id}`, { method: "DELETE" }, true),

    listAdmins: () => request<{ items: AdminUser[] }>("/api/admin/admins", {}, true),
    createAdmin: (username: string, password: string) =>
      request<{ username: string }>("/api/admin/admins", { method: "POST", body: JSON.stringify({ username, password }) }, true),
    updateAdmin: (username: string, password: string) =>
      request<{ username: string }>(`/api/admin/admins/${encodeURIComponent(username)}`, { method: "PUT", body: JSON.stringify({ password }) }, true),
    deleteAdmin: (username: string) =>
      request(`/api/admin/admins/${encodeURIComponent(username)}`, { method: "DELETE" }, true),

    purge: (resource: string, opts: { category?: string; game?: string } = {}) => {
      const q = new URLSearchParams();
      if (opts.category) q.set("category", opts.category);
      if (opts.game) q.set("game", opts.game);
      const qs = q.toString();
      return request<{ status: string }>(`/api/admin/purge/${resource}${qs ? `?${qs}` : ""}`, { method: "POST" }, true);
    },

    upload: async (file: File) => {
      const prepared = await shrinkImage(file);
      const fd = new FormData();
      fd.append("file", prepared);
      return request<{ photo: string }>("/api/admin/upload", { method: "POST", body: fd }, true);
    },

    flush: () => request<{ flushed: number; pending: number }>("/api/admin/flush", { method: "POST" }, true),
    reloadVoters: () =>
      request<{ reloaded: number; at: string }>("/api/admin/voters/reload", { method: "POST" }, true),
    activity: (minutes = 60, bucket = 300) =>
      request<{ bucket: number; minutes: number; points: ActivityPoint[] }>(
        `/api/admin/activity?minutes=${minutes}&bucket=${bucket}`,
        {},
        true,
      ),
    results: () => request<ResultRow[]>("/api/admin/results", {}, true),
    logs: (q = "", limit = 100) =>
      request<LogEvent[]>(`/api/admin/logs?q=${encodeURIComponent(q)}&limit=${limit}`, {}, true),
    searchVoters: (q: string, limit = 20, offset = 0) =>
      request<Paged<Voter>>(
        `/api/admin/voters?q=${encodeURIComponent(q)}&limit=${limit}&offset=${offset}`,
        {},
        true,
      ),
    votersRange: (prefix: string, from: number, to: number) =>
      request<{ items: { student_id: string; name: string; nrc: string }[] }>(
        `/api/admin/voters/range?prefix=${encodeURIComponent(prefix)}&from=${from}&to=${to}`,
        {},
        true,
      ),
    voterVotes: (id: string) =>
      request<{ student_id: string; choices: VoterVote[] }>(
        `/api/admin/voters/${encodeURIComponent(id)}/votes`,
        {},
        true,
      ),
    createVoter: (v: { student_id: string; name: string; nrc: string }) =>
      request("/api/admin/voters", { method: "POST", body: JSON.stringify(v) }, true),
    batchVoters: (b: {
      action: "add" | "delete";
      prefix: string;
      from: number;
      to: number;
      id_digits: number;
      nrc_start: number;
      nrc_digits: number;
    }) =>
      request<{ action: string; affected: number }>(
        "/api/admin/voters/batch",
        { method: "POST", body: JSON.stringify(b) },
        true,
      ),
    deleteVoter: (id: string) =>
      request(`/api/admin/voters/${id}`, { method: "DELETE" }, true),
    setOdds: (id: string, odds: number) =>
      request<{ student_id: string; odds: number }>(
        `/api/admin/voters/${encodeURIComponent(id)}/odds`,
        { method: "PUT", body: JSON.stringify({ odds }) },
        true,
      ),
    spin: () =>
      request<{ winner: SpinWinner; pool: SpinWinner[] }>("/api/admin/spin", { method: "POST" }, true),
    clearVotes: () => request<{ status: string }>("/api/admin/votes/clear", { method: "POST" }, true),
  },
};

export const categoryMeta: Record<Category, { label: string }> = {
  KING: { label: "King" },
  QUEEN: { label: "Queen" },
  PRINCE: { label: "Prince" },
  PRINCESS: { label: "Princess" },
  SINGER: { label: "Singer" },
  PERFORMANCE: { label: "Performance" },
};

export const ROLE_ORDER: Category[] = ["KING", "QUEEN", "PRINCE", "PRINCESS", "SINGER"];
