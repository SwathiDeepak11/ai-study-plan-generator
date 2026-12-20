import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api, { errorMessage } from "../api/axios";
import Alert from "../components/Alert";
import EmptyState from "../components/EmptyState";
import Loader from "../components/Loader";

export default function Notifications() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const response = await api.get("/api/notifications", { params: { tz_offset: -new Date().getTimezoneOffset() } });
      setData(response.data);
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const markRead = async (id) => {
    try {
      await api.patch(`/api/notifications/${id}/read`);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const markAll = async () => {
    try {
      await api.post("/api/notifications/read-all");
      await load();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  if (!data && !error) return <Loader label="Loading reminders..." />;

  return (
    <div className="stack">
      <div className="row between">
        <h1>Reminders</h1>
        <button className="btn" onClick={markAll} disabled={!data || data.unread_count === 0}>
          Mark all as read
        </button>
      </div>
      <Alert>{error}</Alert>
      {data && data.items.length === 0 && (
        <EmptyState title="Nothing to remind you about" text="Reminders about today's study, overdue work and flashcards appear here." />
      )}
      {data?.items.map((item) => (
        <div key={item.id} className={`notif ${item.is_read ? "" : "unread"}`}>
          <div className="topic-main">
            <div className="topic-title">{item.title}</div>
            <div className="muted small">
              {item.message} &middot; {new Date(`${item.created_at}Z`).toLocaleDateString()}
            </div>
          </div>
          {item.link && (
            <Link className="btn btn-sm" to={item.link}>
              Open
            </Link>
          )}
          {!item.is_read && (
            <button className="btn btn-sm" onClick={() => markRead(item.id)}>
              Mark as read
            </button>
          )}
        </div>
      ))}
    </div>
  );
}