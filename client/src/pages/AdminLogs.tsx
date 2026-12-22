import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { DatabaseZap, Loader2, Pause, Play, Search, Shield, User, Vote, X } from "lucide-react";
import { api, logsSocketURL, type LogEvent } from "../lib/api";

const KIND_STYLE: Record<LogEvent["kind"], { label: string; cls: string; icon: typeof Vote }> = {
  vote: { label: "VOTE", cls: "border-acid text-accent", icon: Vote },
  change: { label: "CHANGE", cls: "border-cyan text-accent", icon: Vote },
  noop: { label: "NOOP", cls: "border-fg/60 text-fg/40", icon: Vote },
  reject: { label: "REJECT", cls: "border-danger text-danger", icon: X },
  flush: { label: "DB PUSH", cls: "border-magenta text-magenta", icon: DatabaseZap },
  admin: { label: "ADMIN", cls: "border-fg/90 text-fg/70", icon: Shield },
  voter: { label: "VOTER", cls: "border-fg/90 text-fg/70", icon: User },
};

const MAX_ROWS = 400;

export default function AdminLogs() {
  const [live, setLive] = useState(true);
  const [connected, setConnected] = useState(false);
  const [events, setEvents] = useState<LogEvent[]>([]);
  const [q, setQ] = useState("");
  const [loadingHistory, setLoadingHistory] = useState(true);
  const wsRef = useRef<WebSocket | null>(null);
  const liveRef = useRef(true);

  // Seed from persisted history so the panel isn't empty before the first event.
  const loadHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      setEvents(await api.admin.logs(q));
    } catch {
      /* ignore */
    } finally {
      setLoadingHistory(false);
    }
  }, [q]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  // Live WebSocket stream.
  useEffect(() => {
    if (!live) {
      wsRef.current?.close();
      wsRef.current = null;
      setConnected(false);
      return;
    }
    let closed = false;
    let retry: ReturnType<typeof setTimeout>;

    const connect = () => {
      const ws = new WebSocket(logsSocketURL());
      wsRef.current = ws;
      ws.onopen = () => !closed && setConnected(true);
      ws.onclose = () => {
        setConnected(false);
        if (!closed && liveRef.current) retry = setTimeout(connect, 1500);
      };
      ws.onerror = () => ws.close();
      ws.onmessage = (msg) => {
        try {
          const e = JSON.parse(msg.data) as LogEvent;
          setEvents((prev) => [e, ...prev].slice(0, MAX_ROWS));
        } catch {
          /* ignore malformed */
        }
      };
    };
    connect();

    return () => {
      closed = true;
      clearTimeout(retry);
      wsRef.current?.close();
    };
  }, [live]);

  useEffect(() => {
    liveRef.current = live;
  }, [live]);

  const filtered = q
    ? events.filter((e) =>
        [e.message, e.category, e.voter_hash, e.actor].filter(Boolean).join(" ").toLowerCase().includes(q.toLowerCase()),
      )
    : events;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 border-3 border-fg bg-base p-2">
        <span className={`flex items-center gap-1.5 px-2 py-1 text-[9px] font-extrabold uppercase tracking-[0.15em] ${connected ? "bg-acid text-fg" : "border-2 border-fg/60 text-fg/40"}`}>
          <span className={`h-2 w-2 rounded-full ${connected ? "bg-base" : "bg-fg/40"}`} />
          {connected ? "LIVE" : live ? "CONNECTING" : "PAUSED"}
        </span>
        <button
          onClick={() => setLive((v) => !v)}
          className="flex items-center gap-1.5 border-3 border-fg/80 px-2.5 py-1.5 text-[9px] font-extrabold uppercase tracking-[0.15em] text-fg/70 hover:border-fg"
        >
          {live ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
          {live ? "Pause" : "Resume"}
        </button>
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-fg/30" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="FILTER NAME / NRC / HASH / CATEGORY"
            className="w-full border-3 border-fg bg-base py-1.5 pl-7 pr-2 text-[10px] font-bold uppercase outline-none transition-[box-shadow,border-color] placeholder:text-fg/20 focus:border-fg/40 focus:shadow-hard-acid"
          />
        </div>
        <span className="tabular-nums text-[9px] font-bold uppercase tracking-[0.15em] text-fg/40">{filtered.length}</span>
      </div>

      <div className="border-3 border-fg bg-base">
        {loadingHistory && !events.length && (
          <div className="flex justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        )}
        {!loadingHistory && !filtered.length && (
          <p className="py-10 text-center text-[10px] font-bold uppercase tracking-[0.25em] text-fg/30">NO EVENTS</p>
        )}
        <ul className="max-h-[65vh] divide-y divide-fg/5 overflow-y-auto">
          {filtered.map((e, i) => {
            const style = KIND_STYLE[e.kind] ?? KIND_STYLE.admin;
            const Icon = style.icon;
            return (
              <motion.li
                key={(e.id ?? "ws") + "-" + e.at + "-" + i}
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                className="flex items-start gap-2 px-2.5 py-2"
              >
                <span className={`mt-0.5 flex shrink-0 items-center gap-1 border-2 px-1.5 py-0.5 text-[8px] font-extrabold uppercase tracking-[0.1em] ${style.cls}`}>
                  <Icon className="h-2.5 w-2.5" /> {style.label}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="break-words text-[11px] font-bold uppercase text-fg/80">{e.message}</p>
                  <p className="truncate font-mono text-[9px] text-fg/30">
                    {new Date(e.at).toLocaleTimeString()}
                    {e.actor ? ` · ${e.actor}` : ""}
                    {e.voter_hash ? ` · ${e.voter_hash.slice(0, 16)}…` : ""}
                  </p>
                </div>
              </motion.li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
