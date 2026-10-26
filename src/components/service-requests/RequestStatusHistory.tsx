export interface RequestStatusHistoryEntry {
  id: string;
  previous_status: string | null;
  new_status: string;
  actor_type: "user" | "system";
  changed_at: string;
}

interface RequestStatusHistoryProps {
  entries: RequestStatusHistoryEntry[];
  timeZone: string;
}

function formatDate(value: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone,
  }).format(new Date(value));
}

export function RequestStatusHistory({ entries, timeZone }: RequestStatusHistoryProps) {
  if (entries.length === 0) return <p>Status history is not available.</p>;

  return (
    <ol className="history-list">
      {entries.map((entry) => (
        <li key={entry.id}>
          <div>
            <strong>{entry.new_status}</strong>
            <p>
              {entry.actor_type === "system" ? "Plain system" : "Technician update"}
              {entry.previous_status && ` · Previous status: ${entry.previous_status}`}
            </p>
          </div>
          <time dateTime={entry.changed_at}>{formatDate(entry.changed_at, timeZone)}</time>
        </li>
      ))}
    </ol>
  );
}
