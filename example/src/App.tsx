import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { PortalAuthProvider, RequireGroup, usePortalAuth } from "react-auth-for-arcgis";
import {
  ADMIN_GROUP,
  APP_ID,
  EDITOR_GROUP,
  IS_MOCK,
  PORTAL_URL,
  POPUP_CALLBACK_URL,
  USE_POPUP,
} from "./config";

interface LogEntry {
  id: number;
  at: Date;
  kind: "status" | "error" | "info";
  text: string;
}

export function App() {
  const [log, setLog] = useState<LogEntry[]>([]);
  const nextId = useRef(0);
  const push = useCallback((kind: LogEntry["kind"], text: string) => {
    setLog((l) => [{ id: nextId.current++, at: new Date(), kind, text }, ...l].slice(0, 40));
  }, []);

  return (
    <PortalAuthProvider
      appId={APP_ID}
      portalUrl={PORTAL_URL}
      popup={USE_POPUP}
      popupCallbackUrl={POPUP_CALLBACK_URL}
      onError={(err) => {
        const e = err as { name?: string; message?: string };
        push("error", `onError → ${e.name ?? "Error"}: ${e.message ?? String(err)}`);
      }}
    >
      <Header />
      <main className="page">
        <Intro />
        <div className="grid">
          <StateCard />
          <GroupsCard />
          <GatesCard />
          <LogCard log={log} push={push} />
        </div>
      </main>
    </PortalAuthProvider>
  );
}

/* ---------------------------------------------------------------- header */

function Header() {
  return (
    <header className="topbar">
      <div className="brand">
        <span className="logo" aria-hidden>◆</span>
        <span>react-auth-for-arcgis</span>
        <span className={`pill ${IS_MOCK ? "pill-mock" : "pill-live"}`}>
          {IS_MOCK ? "Mock portal" : "Live portal"}
        </span>
      </div>
      <AuthButton />
    </header>
  );
}

function AuthButton() {
  const { status, user, signIn, signOut } = usePortalAuth();
  if (status === "loading") return <span className="muted small">Checking session…</span>;
  if (status === "signedOut") {
    return (
      <button className="btn btn-primary" onClick={signIn}>
        Sign in
      </button>
    );
  }
  return (
    <div className="who">
      <Avatar name={user?.fullName || user?.username || "?"} />
      <span className="who-name">{user?.fullName || user?.username}</span>
      <button className="btn" onClick={signOut}>
        Sign out
      </button>
    </div>
  );
}

function Avatar({ name }: { name: string }) {
  const initials = name
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return <span className="avatar" aria-hidden>{initials}</span>;
}

function Intro() {
  return (
    <section className="intro">
      <h1>Portal sign-in for React, in one provider</h1>
      <p>
        Everything on this page reads from <code>usePortalAuth()</code>.{" "}
        {IS_MOCK ? (
          <>
            No portal is configured, so <code>@arcgis/core</code>'s IdentityManager and Portal are
            swapped for in-memory fakes. The provider code itself is unchanged. Sign in as different
            demo users to see the gates below change, then reload: the session is restored
            through <code>checkSignInStatus</code>.
          </>
        ) : (
          <>
            Connected to <code>{PORTAL_URL}</code> using the{" "}
            {USE_POPUP ? "popup" : "full-page redirect"} OAuth flow.
          </>
        )}
      </p>
    </section>
  );
}

/* ---------------------------------------------------------- state card */

function StateCard() {
  const auth = usePortalAuth();
  const { status, isAuthenticated, user, role, token, credential, groups } = auth;

  const rows: [string, ReactNode][] = [
    ["status", <StatusBadge status={status} />],
    ["isAuthenticated", <Bool value={isAuthenticated} />],
    ["user.username", user?.username ?? <Null />],
    ["user.fullName", user?.fullName ?? <Null />],
    ["role", role ?? <Null />],
    ["groups.length", groups.length],
    ["token", token ? <code title={token}>{truncate(token)}</code> : <Null />],
    [
      "credential.expires",
      credential?.expires ? new Date(credential.expires).toLocaleTimeString() : <Null />,
    ],
  ];

  return (
    <Card title="usePortalAuth()" subtitle="Live context value">
      <dl className="kv">
        {rows.map(([k, v]) => (
          <div key={k} className="kv-row">
            <dt>
              <code>{k}</code>
            </dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

function StatusBadge({ status }: { status: string }) {
  return <span className={`status status-${status}`}>{status}</span>;
}
const Bool = ({ value }: { value: boolean }) => (
  <span className={value ? "yes" : "no"}>{String(value)}</span>
);
const Null = () => <span className="muted">null</span>;
const truncate = (t: string) => (t.length > 18 ? `${t.slice(0, 10)}…${t.slice(-6)}` : t);

/* --------------------------------------------------------- groups card */

function GroupsCard() {
  const { status, groups, hasGroup } = usePortalAuth();
  const [query, setQuery] = useState(EDITOR_GROUP);
  const result = query.trim() ? hasGroup(query.trim()) : null;

  return (
    <Card title="Groups" subtitle="groups · hasGroup(idOrTitle)">
      {status !== "signedIn" ? (
        <p className="muted empty">Sign in to load group memberships.</p>
      ) : groups.length === 0 ? (
        <p className="muted empty">This user isn't in any groups.</p>
      ) : (
        <ul className="groups">
          {groups.map((g) => (
            <li key={g.id}>
              <span>{g.title}</span>
              <button className="id" title="Check this ID" onClick={() => setQuery(g.id ?? "")}>
                {g.id}
              </button>
            </li>
          ))}
        </ul>
      )}

      <label className="check">
        <span className="small muted">Try hasGroup()</span>
        <div className="check-row">
          <code className="fn">hasGroup(</code>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="group ID or exact title"
            spellCheck={false}
          />
          <code className="fn">)</code>
          <span className="arrow">→</span>
          {result === null ? <Null /> : <Bool value={result} />}
        </div>
      </label>
    </Card>
  );
}

/* ---------------------------------------------------------- gates card */

function GatesCard() {
  return (
    <Card title="<RequireGroup>" subtitle="Declarative UI gating by group ID" wide>
      <div className="gates">
        <Gate
          label="Editing tools"
          code={`<RequireGroup group={EDITORS}>`}
          group={EDITOR_GROUP}
          unlocked="Editing tools are available. Members of Field Editors see this."
        />
        <Gate
          label="Admin console"
          code={`<RequireGroup group={ADMINS}>`}
          group={ADMIN_GROUP}
          unlocked="Admin console is available. Only GIS Admins see this."
        />
        <Gate
          label="Reviewer queue"
          code={`<RequireGroup group={[EDITORS, ADMINS]}>`}
          group={[EDITOR_GROUP, ADMIN_GROUP]}
          unlocked="Any match grants access: editors or admins."
        />
      </div>
      <p className="footnote">
        Client-side checks only control what's rendered. Enforce the same rule on the server.
      </p>
    </Card>
  );
}

function Gate({
  label,
  code,
  group,
  unlocked,
}: {
  label: string;
  code: string;
  group: string | string[];
  unlocked: string;
}) {
  const { status } = usePortalAuth();
  return (
    <div className="gate">
      <div className="gate-head">
        <strong>{label}</strong>
        <code className="small">{code}</code>
      </div>
      <RequireGroup
        group={group}
        loading={<div className="gate-body gate-loading">Checking access…</div>}
        fallback={
          <div className="gate-body gate-locked">
            <span aria-hidden>🔒</span>{" "}
            {status === "signedOut" ? "Sign in to check access." : "You're not a member of this group."}
          </div>
        }
      >
        <div className="gate-body gate-open">
          <span aria-hidden>✓</span> {unlocked}
        </div>
      </RequireGroup>
    </div>
  );
}

/* ------------------------------------------------------------- log card */

function LogCard({ log, push }: { log: LogEntry[]; push: (k: LogEntry["kind"], t: string) => void }) {
  const { status, user } = usePortalAuth();
  const lastStatus = useRef<string | null>(null);

  useEffect(() => {
    // Log transitions only (StrictMode re-runs effects on mount).
    if (lastStatus.current === status) return;
    lastStatus.current = status;
    push("status", status === "signedIn" ? `status → signedIn (${user?.username})` : `status → ${status}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  return (
    <Card
      title="Event log"
      subtitle={IS_MOCK ? "Try cancelling the popup, or “Simulate server error”" : "Status changes and onError"}
      wide
    >
      <ol className="log">
        {log.map((e) => (
          <li key={e.id} className={`log-${e.kind}`}>
            <time>{e.at.toLocaleTimeString()}</time>
            <span>{e.text}</span>
          </li>
        ))}
      </ol>
      <p className="footnote">
        Closing the popup is treated as a no-op (no <code>onError</code>). Real failures are reported.
      </p>
    </Card>
  );
}

/* ------------------------------------------------------------------ ui */

function Card({
  title,
  subtitle,
  wide,
  children,
}: {
  title: string;
  subtitle?: string;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <section className={`card${wide ? " card-wide" : ""}`}>
      <header>
        <h2>
          <code>{title}</code>
        </h2>
        {subtitle && <p className="muted small">{subtitle}</p>}
      </header>
      {children}
    </section>
  );
}
