export type Category = "KING" | "QUEEN" | "PRINCE" | "PRINCESS" | "PERFORMANCE";

export interface Candidate {
  id: string;
  category: Category;
  name: string;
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
  server_time: string;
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
  created_at: string;
  voter_hash: string;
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
  students: number;
  votes: number;
}

const TOKEN_KEY = "voter_token";
const ADMIN_KEY = "admin_token";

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
  if (!res.ok) throw new Error(body.error || `request failed (${res.status})`);
  return body as T;
}

export const api = {
  state: () => request<PublicState>("/api/state"),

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

    createCandidate: (c: { category: Category; name: string; photo: string }) =>
      request<Candidate>("/api/admin/candidates", { method: "POST", body: JSON.stringify(c) }, true),
    updateCandidate: (id: string, patch: Partial<Pick<Candidate, "name" | "photo" | "active" | "sort_order">>) =>
      request<Candidate>(`/api/admin/candidates/${id}`, { method: "PUT", body: JSON.stringify(patch) }, true),
    deleteCandidate: (id: string, category: Category) =>
      request(`/api/admin/candidates/${id}?category=${category}`, { method: "DELETE" }, true),

    upload: async (file: File) => {
      const fd = new FormData();
      fd.append("file", file);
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
    voterVotes: (id: string) =>
      request<{ student_id: string; choices: VoterVote[] }>(
        `/api/admin/voters/${encodeURIComponent(id)}/votes`,
        {},
        true,
      ),
    createVoter: (v: { student_id: string; name: string; nrc: string }) =>
      request("/api/admin/voters", { method: "POST", body: JSON.stringify(v) }, true),
    deleteVoter: (id: string) =>
      request(`/api/admin/voters/${id}`, { method: "DELETE" }, true),
  },
};

export const categoryMeta: Record<Category, { label: string }> = {
  KING: { label: "King" },
  QUEEN: { label: "Queen" },
  PRINCE: { label: "Prince" },
  PRINCESS: { label: "Princess" },
  PERFORMANCE: { label: "Performance" },
};

export const ROLE_ORDER: Category[] = ["KING", "QUEEN", "PRINCE", "PRINCESS"];
