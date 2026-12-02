export function StatusBadge({ status, labels }: { status: string; labels: Record<string, string> }) {
  return <span className={`badge badge-${status}`}>{labels[status] ?? status}</span>
}
