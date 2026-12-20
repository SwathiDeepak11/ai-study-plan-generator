import { useCallback, useEffect, useState } from "react";
import api, { errorMessage } from "../api/axios";
import Alert from "../components/Alert";
import EmptyState from "../components/EmptyState";
import Loader from "../components/Loader";
import { formatMinutes } from "../utils/dates";

function clock(milliseconds) {
  const total = Math.max(0, Math.floor(milliseconds / 1000));
  return [Math.floor(total / 3600), Math.floor((total % 3600) / 60), total % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}

export default function StudySession() {
  const [courses, setCourses] = useState([]);
  const [topics, setTopics] = useState([]);
  const [active, setActive] = useState(null);
  const [recent, setRecent] = useState([]);
  const [courseId, setCourseId] = useState("");
  const [topicId, setTopicId] = useState("");
  const [notes, setNotes] = useState("");
  const [now, setNow] = useState(Date.now());
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    try {
      const [coursesRes, activeRes, recentRes] = await Promise.all([
        api.get("/api/courses"),
        api.get("/api/sessions/active"),
        api.get("/api/sessions"),
      ]);
      setCourses(coursesRes.data);
      setActive(activeRes.data);
      setRecent(recentRes.data);
      setCourseId((current) => current || String(coursesRes.data[0]?.id ?? ""));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Load the topics of the chosen course.
  useEffect(() => {
    setTopicId("");
    if (!courseId) {
      setTopics([]);
      return;
    }
    api
      .get(`/api/courses/${courseId}/topics`)
      .then((response) => setTopics(response.data))
      .catch(() => setTopics([]));
  }, [courseId]);

  // Tick every second while a session is running.
  useEffect(() => {
    if (!active) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [active]);

  async function run(action, success = "") {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
      if (success) setNotice(success);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const start = () =>
    run(async () => {
      const { data } = await api.post("/api/sessions/start", {
        course_id: Number(courseId),
        topic_id: topicId ? Number(topicId) : null,
      });
      setNow(Date.now());
      setActive(data);
    });

  const finish = () =>
    run(async () => {
      const { data } = await api.post(`/api/sessions/${active.id}/end`, { notes });
      setActive(null);
      setNotes("");
      setNotice(`Well done! ${data.minutes} minute(s) saved.`);
      await load();
    });

  const remove = (session) => {
    if (!window.confirm("Delete this study session?")) return;
    run(async () => {
      await api.delete(`/api/sessions/${session.id}`);
      await load();
    });
  };

  if (loading) return <Loader label="Loading..." />;
  if (courses.length === 0 && !active) {
    return <EmptyState title="Add a course first" text="You need a course before you can start a study session." />;
  }

  // The server sends times in UTC without a "Z", so we add it.
  const elapsed = active ? now - Date.parse(`${active.started_at}Z`) : 0;

  return (
    <div className="stack">
      <h1>Study session</h1>
      <Alert>{error}</Alert>
      <Alert type="success">{notice}</Alert>

      {active ? (
        <section className="card stack" aria-live="polite">
          <p className="muted">
            Studying <strong>{active.course_title}</strong>
            {active.topic_title ? ` - ${active.topic_title}` : ""}
          </p>
          <div className="timer">{clock(elapsed)}</div>
          <div className="field">
            <label htmlFor="notes">Notes about this session (optional)</label>
            <textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} />
          </div>
          <button className="btn btn-primary" onClick={finish} disabled={busy}>
            {busy ? "Saving..." : "End session"}
          </button>
        </section>
      ) : (
        <section className="card stack">
          <div className="form-row">
            <div className="field">
              <label htmlFor="course">Course</label>
              <select id="course" value={courseId} onChange={(e) => setCourseId(e.target.value)}>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="topic">Topic (optional)</label>
              <select id="topic" value={topicId} onChange={(e) => setTopicId(e.target.value)}>
                <option value="">Whole course</option>
                {topics.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <button className="btn btn-primary" onClick={start} disabled={busy || !courseId}>
              Start session
            </button>
          </div>
        </section>
      )}

      <section className="card">
        <h2>Recent sessions</h2>
        {recent.length === 0 ? (
          <p className="muted">No finished sessions yet.</p>
        ) : (
          recent.map((s) => (
            <div key={s.id} className="topic-row">
              <div className="topic-main">
                <div className="topic-title">
                  {s.course_title}
                  {s.topic_title ? ` - ${s.topic_title}` : ""}
                </div>
                <div className="muted small">
                  {new Date(`${s.started_at}Z`).toLocaleString()} {s.notes ? `- ${s.notes}` : ""}
                </div>
              </div>
              <span className="badge badge-amber">{formatMinutes(s.minutes)}</span>
              <button className="btn btn-sm btn-danger" onClick={() => remove(s)} disabled={busy}>
                Delete
              </button>
            </div>
          ))
        )}
      </section>
    </div>
  );
}