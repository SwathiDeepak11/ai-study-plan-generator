import { useEffect, useState } from "react";
import api, { errorMessage } from "../api/axios";
import { downloadFile } from "../api/download";
import Alert from "../components/Alert";
import Loader from "../components/Loader";

export default function Calendar() {
  const [courses, setCourses] = useState(null);
  const [times, setTimes] = useState({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");

  useEffect(() => {
    api
      .get("/api/courses")
      .then((response) => setCourses(response.data))
      .catch((err) => setError(errorMessage(err)));
  }, []);

  const download = async (key, url, filename, params, success) => {
    setBusy(key);
    setError("");
    setNotice("");
    try {
      await downloadFile(url, filename, params);
      setNotice(success);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy("");
    }
  };

  if (!courses && !error) return <Loader label="Loading..." />;

  return (
    <div className="stack">
      <h1>Calendar export</h1>
      <p className="muted">
        Download an .ics file, then import it into Google Calendar (Settings, then Import and export), Outlook or Apple Calendar.
      </p>
      <Alert>{error}</Alert>
      <Alert type="success">{notice}</Alert>

      <section className="card stack">
        <h2>Study plans</h2>
        {courses?.length === 0 && <p className="muted">Add a course and generate a study plan first.</p>}
        {courses?.map((course) => (
          <div key={course.id} className="row between">
            <strong>{course.title}</strong>
            <div className="row">
              <label className="row small" htmlFor={`time-${course.id}`}>
                Start time
                <input
                  id={`time-${course.id}`}
                  type="time"
                  style={{ width: "auto" }}
                  value={times[course.id] || "18:00"}
                  onChange={(e) => setTimes({ ...times, [course.id]: e.target.value })}
                />
              </label>
              <button
                className="btn btn-primary btn-sm"
                disabled={busy !== ""}
                onClick={() =>
                  download(
                    `plan-${course.id}`,
                    `/api/calendar/plan/${course.id}.ics`,
                    `study-plan-${course.id}.ics`,
                    { start_time: times[course.id] || "18:00" },
                    `Downloaded the study plan for ${course.title}.`
                  )
                }
              >
                {busy === `plan-${course.id}` ? "Preparing..." : "Download plan (.ics)"}
              </button>
            </div>
          </div>
        ))}
      </section>

      <section className="card stack">
        <h2>Study sessions</h2>
        <p className="muted small">Every finished session becomes a calendar event.</p>
        <div>
          <button
            className="btn btn-primary"
            disabled={busy !== ""}
            onClick={() => download("sessions", "/api/calendar/sessions.ics", "study-sessions.ics", undefined, "Downloaded your study sessions.")}
          >
            {busy === "sessions" ? "Preparing..." : "Download sessions (.ics)"}
          </button>
        </div>
      </section>
    </div>
  );
}