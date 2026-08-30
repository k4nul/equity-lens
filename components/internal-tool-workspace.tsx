import Image from "next/image";
import {
  controlItems,
  impactOptions,
  navigationItems,
  operationsStats,
  ownerRoles,
  requestTypes,
  serviceWindows,
  shiftNotes,
  workLanes,
  workQueue,
} from "@/lib/internal-tool-content";

function safeTemplateHref(value: string | undefined, fallback = "#") {
  const trimmed = (value ?? "").trim();
  if (!trimmed || /\s/.test(trimmed)) return fallback;
  if (trimmed === "#" || /^#[A-Za-z0-9_.:-]+$/.test(trimmed)) return trimmed;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;
  if (/^(?:mailto|tel):[A-Za-z0-9+@._%:-]+$/i.test(trimmed)) return trimmed;

  try {
    const url = new URL(trimmed);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : fallback;
  } catch {
    return fallback;
  }
}

const priorityClassNames: Record<string, string> = {
  Critical: "priority critical",
  High: "priority high",
  Normal: "priority normal",
  Low: "priority low",
};

const statusClassNames: Record<string, string> = {
  New: "status new",
  Review: "status review",
  Ready: "status ready",
  Blocked: "status blocked",
};

export function InternalToolWorkspace() {
  return (
    <div className="tool-shell">
      <aside className="sidebar" aria-label="Internal tool navigation">
        <a className="brand" href="#overview" aria-label="Equity Lens 홈">
          <Image src="/internal-tool-mark.svg" alt="" width={42} height={42} priority />
          <span>
            <span className="brand-name">Equity Lens</span>
            <span className="brand-note">Investment research workspace</span>
          </span>
        </a>

        <nav aria-label="Primary navigation">
          <ul className="nav-list">
            {navigationItems.map((item) => (
              <li key={item.href}>
                <a href={safeTemplateHref(item.href)}>{item.label}</a>
              </li>
            ))}
          </ul>
        </nav>

        <section className="shift-panel" aria-labelledby="shift-title">
          <h2 id="shift-title">Shift Notes</h2>
          <ol>
            {shiftNotes.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ol>
        </section>
      </aside>

      <main className="workspace" id="overview">
        <section className="top-band" aria-labelledby="page-title">
          <div>
            <p className="eyebrow">Research dashboard</p>
            <h1 id="page-title">기업을 한 화면에서 읽는 투자 리서치</h1>
            <p className="intro-copy">
              시장 상태, 재무제표, 정량 지표, 기업 소식과 미국 거시경제를 한 화면에서
              확인하는 단일 사용자용 대시보드입니다.
            </p>
          </div>
          <div className="action-group" aria-label="Workspace actions">
            <button className="button secondary" type="button">
              Export queue
            </button>
            <button className="button primary" type="button">
              New request
            </button>
          </div>
        </section>

        <section className="stat-grid" aria-label="Operations summary">
          {operationsStats.map((stat) => (
            <article className="stat-card" key={stat.label}>
              <span>{stat.label}</span>
              <strong>{stat.value}</strong>
              <p>{stat.detail}</p>
            </article>
          ))}
        </section>

        <section className="queue-band" id="queue" aria-labelledby="queue-title">
          <div className="section-header">
            <div>
              <p className="eyebrow">Work queue</p>
              <h2 id="queue-title">Active Internal Requests</h2>
            </div>
            <label className="search-field" htmlFor="queue-search">
              <span>Search</span>
              <input id="queue-search" name="queue-search" type="search" placeholder="Filter work" />
            </label>
          </div>

          <div className="table-frame">
            <table>
              <thead>
                <tr>
                  <th scope="col">Work item</th>
                  <th scope="col">Lane</th>
                  <th scope="col">Priority</th>
                  <th scope="col">Status</th>
                  <th scope="col">Owner role</th>
                  <th scope="col">Due</th>
                </tr>
              </thead>
              <tbody>
                {workQueue.map((item) => (
                  <tr key={item.title}>
                    <td>
                      <strong>{item.title}</strong>
                    </td>
                    <td>{item.lane}</td>
                    <td>
                      <span className={priorityClassNames[item.priority]}>{item.priority}</span>
                    </td>
                    <td>
                      <span className={statusClassNames[item.status]}>{item.status}</span>
                    </td>
                    <td>{item.owner}</td>
                    <td>{item.due}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="intake-band" id="intake" aria-labelledby="intake-title">
          <div className="intake-copy">
            <p className="eyebrow">Request intake</p>
            <h2 id="intake-title">Classify new work before it enters the queue.</h2>
            <p>
              Capture enough context for assignment, review, and follow-up while keeping sensitive
              operational details out of starter content.
            </p>
          </div>

          <form className="intake-form" aria-label="Internal request form">
            <div className="field-grid">
              <label htmlFor="request-title">
                <span>Request title</span>
                <input id="request-title" name="request-title" type="text" defaultValue="Operations request" />
              </label>
              <label htmlFor="request-type">
                <span>Request type</span>
                <select id="request-type" name="request-type" defaultValue="Operational change">
                  {requestTypes.map((type) => (
                    <option value={type} key={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </label>
              <label htmlFor="impact">
                <span>Impact</span>
                <select id="impact" name="impact" defaultValue="Normal">
                  {impactOptions.map((option) => (
                    <option value={option} key={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
              <label htmlFor="owner-role">
                <span>Owner role</span>
                <select id="owner-role" name="owner-role" defaultValue="Operations role">
                  {ownerRoles.map((role) => (
                    <option value={role} key={role}>
                      {role}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label htmlFor="request-notes">
              <span>Review notes</span>
              <textarea
                id="request-notes"
                name="request-notes"
                rows={5}
                defaultValue="Summarize the request, decision needed, and next action."
              />
            </label>

            <div className="form-actions">
              <button className="button secondary" type="button">
                Save draft
              </button>
              <button className="button primary" type="button">
                Add to queue
              </button>
            </div>
          </form>
        </section>

        <section className="lanes-band" id="lanes" aria-labelledby="lanes-title">
          <div className="section-header">
            <div>
              <p className="eyebrow">Work lanes</p>
              <h2 id="lanes-title">Queue movement by operational state.</h2>
            </div>
          </div>
          <div className="lane-grid">
            {workLanes.map((lane) => (
              <article className={`lane-card ${lane.tone}`} key={lane.title}>
                <span>{lane.value}</span>
                <h3>{lane.title}</h3>
                <p>{lane.description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="controls-band" id="controls" aria-labelledby="controls-title">
          <div className="section-header">
            <div>
              <p className="eyebrow">Controls</p>
              <h2 id="controls-title">Operational checks and service windows.</h2>
            </div>
          </div>

          <div className="controls-layout">
            <div className="control-grid" aria-label="Operational controls">
              {controlItems.map((item) => (
                <article className="control-card" key={item.title}>
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                </article>
              ))}
            </div>

            <aside className="window-panel" aria-labelledby="window-title">
              <h3 id="window-title">Service Windows</h3>
              <ul>
                {serviceWindows.map((serviceWindow) => (
                  <li key={serviceWindow.label}>
                    <strong>{serviceWindow.label}</strong>
                    <span>{serviceWindow.coverage}</span>
                    <p>{serviceWindow.detail}</p>
                  </li>
                ))}
              </ul>
            </aside>
          </div>
        </section>

        <footer className="tool-footer">
          <span>Equity Lens v0.1.0</span>
          <span>모든 점수와 해석은 투자 권유가 아닌 정보 제공용입니다.</span>
        </footer>
      </main>
    </div>
  );
}
