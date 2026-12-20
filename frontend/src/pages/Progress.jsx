import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api, { errorMessage } from "../api/axios";
import Alert from "../components/Alert";
import BarChart from "../components/BarChart";
import Loader from "../components/Loader";
import ProgressBar from "../components/ProgressBar";
import { formatMinutes } from "../utils/dates";

export default function Progress() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    // tz_offset tells the server how far your clock is ahead of UTC, so "today" is correct for you.
    api
      .get("/api/analytics/summary", { params: { tz_offset: -new Date().getTimezoneOffset() } })
      .then((response) => setData(response.data))
      .catch((err) => setError(errorMessage(err)));
  }, []);

  if (error) return <Alert>{error}</Alert>;
  if (!data) return <Loader label="Loading your progress..." />;

  const chart = data.daily.map((d) => ({
    label: String(new Date(`${d.date}T00:00:00`).getDate()),
    title: new Date(`${d.date}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" }),
    value: d.minutes,
  }));

  const stats = [
    ["Studied today", formatMinutes(data.today_minutes)],
    ["Last 7 days", formatMinutes(data.week_minutes)],
    ["Total study time", formatMinutes(data.total_minutes)],
    ["Current streak", `${data.current_streak} day${data.current_streak === 1 ? "" : "s"}`],
    ["Longest streak", `${data.longest_streak} day${data.longest_streak === 1 ? "" : "s"}`],
    ["Sessions", data.sessions_count],
  ];

  return (
    <div className="stack">
      <div className="row between">
        <h1>Your progress</h1>
        <Link className="btn btn-primary" to="/study">
          Start a session
        </Link>
      </div>

      <div className="grid">
        {stats.map(([label, value]) => (
          <div key={label} className="card">
            <div className="muted small">{label}</div>
            <div className="stat-value">{value}</div>
          </div>
        ))}
      </div>

      <section className="card stack">
        <h2>Minutes studied, last 14 days</h2>
        <BarChart data={chart} label="Minutes studied per day for the last 14 days" />
      </section>

      <section className="card stack">
        <h2>Course completion</h2>
        {data.courses.length === 0 && <p className="muted">Add a course to see its progress here.</p>}
        {data.courses.map((course) => (
          <div key={course.course_id}>
            <div className="row between">
              <Link to={`/courses/${course.course_id}`}>{course.title}</Link>
              <span className="muted small">
                {course.completed_topics} of {course.total_topics} topics &middot; {formatMinutes(course.minutes)} studied
              </span>
            </div>
            <ProgressBar value={course.percent} label={`${course.title} completion`} />
          </div>
        ))}
      </section>
    </div>
  );
}