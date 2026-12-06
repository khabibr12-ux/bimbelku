export function StatCard({
  label,
  value,
  detail,
  icon = "▦",
  tone = "icon-lavender",
}: {
  label: string;
  value: string | number;
  detail?: string;
  icon?: string;
  tone?: string;
}) {
  return (
    <article className="stat-card">
      <div className="stat-top"><span>{label}</span><span className={`stat-icon ${tone}`}>{icon}</span></div>
      <div className="stat-value">{value}</div>
      <div className="stat-foot">{detail}</div>
    </article>
  );
}
