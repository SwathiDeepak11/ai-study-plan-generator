// A simple bar chart made with plain HTML and CSS. data = [{ label, value }]
export default function BarChart({ data, unit = "min", label }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div role="img" aria-label={label}>
      <div className="bars">
        {data.map((d, index) => (
          <div key={index} className="bar-col" title={`${d.title || d.label}: ${d.value} ${unit}`}>
            <span className="bar-value">{d.value || ""}</span>
            <div className="bar-track">
              <div className="bar" style={{ height: `${(d.value / max) * 100}%` }} />
            </div>
            <span className="bar-label">{d.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}