import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/axios";

// A small card on the dashboard that shows your newest unread reminders.
export default function Reminders() {
  const [items, setItems] = useState([]);

  useEffect(() => {
    api
      .get("/api/notifications", { params: { tz_offset: -new Date().getTimezoneOffset() } })
      .then((response) => setItems(response.data.items.filter((n) => !n.is_read).slice(0, 3)))
      .catch(() => {});
  }, []);

  if (items.length === 0) return null;

  return (
    <section className="card stack" aria-labelledby="reminders-title">
      <div className="row between">
        <h2 id="reminders-title">Reminders</h2>
        <Link to="/notifications" className="small">
          See all
        </Link>
      </div>
      {items.map((item) => (
        <div key={item.id}>
          <strong>{item.title}</strong>
          <div className="muted small">
            {item.message} {item.link && <Link to={item.link}>Open</Link>}
          </div>
        </div>
      ))}
    </section>
  );
}