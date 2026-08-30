export const navigationItems = [
  { label: "Overview", href: "#overview" },
  { label: "Queue", href: "#queue" },
  { label: "Intake", href: "#intake" },
  { label: "Lanes", href: "#lanes" },
  { label: "Controls", href: "#controls" },
];

export const operationsStats = [
  { label: "Open work", value: "12", detail: "Across active lanes" },
  { label: "Review items", value: "04", detail: "Waiting on role approval" },
  { label: "Cycle health", value: "92%", detail: "Static readiness score" },
  { label: "SLA risk", value: "01", detail: "Needs owner attention" },
];

export const shiftNotes = [
  "Review newly classified requests before owner assignment.",
  "Check blocked work for missing decision context.",
  "Prepare daily summary after the queue is reconciled.",
];

export const workQueue = [
  {
    title: "Access review packet",
    lane: "Compliance",
    priority: "High",
    status: "Review",
    owner: "Reviewer role",
    due: "Cycle day 1",
  },
  {
    title: "Policy update draft",
    lane: "Operations",
    priority: "Normal",
    status: "Ready",
    owner: "Operations role",
    due: "Cycle day 2",
  },
  {
    title: "Support escalation summary",
    lane: "Support",
    priority: "High",
    status: "Blocked",
    owner: "Coordinator role",
    due: "Cycle day 2",
  },
  {
    title: "Asset request intake",
    lane: "Facilities",
    priority: "Low",
    status: "New",
    owner: "Intake role",
    due: "Cycle day 3",
  },
  {
    title: "Quarterly checklist refresh",
    lane: "Operations",
    priority: "Normal",
    status: "Review",
    owner: "Admin role",
    due: "Cycle day 4",
  },
];

export const requestTypes = [
  "Access review",
  "Operational change",
  "Content update",
  "Support follow-up",
  "Facilities request",
];

export const impactOptions = ["Low", "Normal", "High", "Critical"];

export const ownerRoles = [
  "Intake role",
  "Operations role",
  "Reviewer role",
  "Coordinator role",
  "Admin role",
];

export const workLanes = [
  {
    title: "Intake",
    value: "5",
    tone: "blue",
    description: "Requests waiting for classification and owner assignment.",
  },
  {
    title: "Review",
    value: "4",
    tone: "amber",
    description: "Prepared work that needs role-based approval.",
  },
  {
    title: "Execution",
    value: "2",
    tone: "green",
    description: "Approved items moving through the active work cycle.",
  },
  {
    title: "Blocked",
    value: "1",
    tone: "rose",
    description: "Items waiting on a decision, document, or clarified scope.",
  },
];

export const controlItems = [
  {
    title: "Queue hygiene",
    description: "Each work item keeps lane, status, priority, role owner, and cycle timing visible.",
  },
  {
    title: "Decision trail",
    description: "Review notes separate intake context from the next required action.",
  },
  {
    title: "Scope control",
    description: "Local starter records stay generic until project-specific systems are approved.",
  },
];

export const serviceWindows = [
  {
    label: "Morning triage",
    coverage: "Intake role",
    detail: "Classify new work and flag missing context.",
  },
  {
    label: "Review block",
    coverage: "Reviewer role",
    detail: "Approve prepared work and clear pending decisions.",
  },
  {
    label: "Daily close",
    coverage: "Operations role",
    detail: "Reconcile queue state and prepare a summary note.",
  },
];
