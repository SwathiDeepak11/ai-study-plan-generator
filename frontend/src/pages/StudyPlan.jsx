import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api, { errorMessage } from "../api/axios";
import Alert from "../components/Alert";
import CourseTabs from "../components/CourseTabs";
import EmptyState from "../components/EmptyState";
import Loader from "../components/Loader";
import ProgressBar from "../components/ProgressBar";
import { formatDay, formatMinutes, todayISO, tomorrowISO } from "../utils/dates";

export default function StudyPlan() {
  const { id } = useParams();
  const [course, setCourse] = useState(null);
  const [plan, setPlan] = useState(null);
  const [form, setForm] = useState({ exam_date: "", hours: 2, estimate: true });
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const [warning, setWarning] = useState("");

  const load = useCallback(async () => {
    try {
      const { data: courseData } = await api.get(`/api/courses/${id}`);
      setCourse(courseData);
      setForm((f) => ({ ...f, exam_date: courseData.exam_date || "", hours: courseData.daily_study_hours }));
      try {
        const { data: planData } = await api.get(`/api/courses/${id}/plan`);
        setPlan(planData);
      } catch (err) {
        if (err.response?.status !== 404) throw err;
        setPlan(null);
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const generate = async (event) => {
    event.preventDefault();
    if (plan && !window.confirm("This replaces your current plan and its progress. Continue?")) return;
    setGenerating(true);
    setError("");
    setWarning("");
    try {
      const { data } = await api.post(`/api/courses/${id}/plan/generate`, {
        exam_date: form.exam_date,
        daily_study_hours: Number(form.hours),
        estimate_with_ai: form.estimate,
      });
      setPlan(data);
      setWarning(data.warning || "");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setGenerating(false);
    }
  };

  // Every plan change returns the whole updated plan, so we just replace it.
  const change = async (request) => {
    setError("");
    try {
      const { data } = await request();
      setPlan(data);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const toggleItem = (item) => change(() => api.patch(`/api/plan-items/${item.id}/complete`, { is_completed: !item.is_completed }));
  const toggleDay = (day) => change(() => api.patch(`/api/plan-days/${day.id}/complete`, { is_completed: !day.is_completed }));
  const saveMinutes = (item, value) => {
    const minutes = Number(value);
    if (!Number.isInteger(minutes) || minutes < 5 || minutes > 480 || minutes === item.minutes) return;
    change(() => api.put(`/api/plan-items/${item.id}`, { minutes }));
  };
  const saveNotes = (day, value) => {
    if (value !== day.notes) change(() => api.put(`/api/plan-days/${day.id}`, { notes: value }));
  };

  if (loading) return <Loader label="Loading study plan..." />;
  if (!course) return <Alert>{error || "Course not found."}</Alert>;

  const today = todayISO();

  return (
    <div className="stack">
      <Link to="/courses" className="small">
        Back to courses
      </Link>
      <h1>{course.title}</h1>
      <CourseTabs courseId={id} />

      <Alert>{error}</Alert>
      <Alert type="warning">{warning}</Alert>

      <form className="card stack" onSubmit={generate}>
        <h2>{plan ? "Regenerate your plan" : "Create your study plan"}</h2>
        <div className="form-row">
          <div className="field">
            <label htmlFor="exam">Exam date</label>
            <input id="exam" type="date" min={tomorrowISO()} value={form.exam_date} onChange={(e) => setForm({ ...form, exam_date: e.target.value })} required />
          </div>
          <div className="field">
            <label htmlFor="hours">Study hours per day</label>
            <input id="hours" type="number" min="0.5" max="16" step="0.5" value={form.hours} onChange={(e) => setForm({ ...form, hours: e.target.value })} required />
          </div>
        </div>
        <label className="row">
          <input type="checkbox" checked={form.estimate} onChange={(e) => setForm({ ...form, estimate: e.target.checked })} />
          <span>Let AI estimate difficulty and study time for each topic</span>
        </label>
        <div>
          <button className="btn btn-primary" disabled={generating}>
            {generating ? "Building your plan..." : plan ? "Regenerate plan" : "Generate plan"}
          </button>
        </div>
        <p className="muted small">The plan covers topics that are not completed yet. The last days before the exam are kept for revision.</p>
      </form>

      {!plan ? (
        <EmptyState title="No plan yet" text="Pick your exam date and daily hours above, then generate your plan." />
      ) : (
        <>
          <div className="card stack">
            <div className="row between">
              <h2>Progress</h2>
              <span className="badge badge-green">{plan.progress_percent}% done</span>
            </div>
            <ProgressBar value={plan.progress_percent} label="Study plan progress" />
            <p className="muted small">
              {plan.days.length} days &middot; {formatMinutes(plan.total_minutes)} planned &middot; {formatMinutes(plan.completed_minutes)} completed
            </p>
            {plan.compressed && <Alert type="warning">Time is tight, so topic times were shortened. More daily hours or a later exam date gives a more relaxed plan.</Alert>}
          </div>

          <div className="timeline">
            {plan.days.map((day) => {
              const revisionOnly = day.items.length > 0 && day.items.every((i) => i.kind === "revision");
              const classes = ["card", "day-card", day.is_completed ? "done" : "", day.date === today ? "today" : "", revisionOnly ? "revision" : ""];
              return (
                <section key={day.id} className={classes.join(" ")} aria-label={formatDay(day.date)}>
                  <div className="row between">
                    <div className="row">
                      <h3 style={{ margin: 0 }}>{formatDay(day.date)}</h3>
                      {day.date === today && <span className="badge">Today</span>}
                      {revisionOnly && <span className="badge badge-pink">Revision</span>}
                      {day.is_completed && <span className="badge badge-green">Done</span>}
                    </div>
                    <span className="muted small">{day.items.length ? formatMinutes(day.planned_minutes) : "Rest day"}</span>
                  </div>

                  {day.items.map((item) => (
                    <div key={item.id} className={`plan-item ${item.is_completed ? "done" : ""}`}>
                      <input type="checkbox" checked={item.is_completed} onChange={() => toggleItem(item)} aria-label={`Mark "${item.topic_title}" as done`} />
                      <div className="topic-main">
                        <span className="topic-title">{item.topic_title}</span>
                        {item.unit_name && <span className="muted small"> &middot; {item.unit_name}</span>}
                      </div>
                      {item.kind === "revision" && <span className="badge badge-pink">Revision</span>}
                      <input
                        key={`${item.id}-${item.minutes}`}
                        className="minutes-input"
                        type="number"
                        min="5"
                        max="480"
                        step="5"
                        defaultValue={item.minutes}
                        aria-label={`Minutes for ${item.topic_title}`}
                        onBlur={(e) => saveMinutes(item, e.target.value)}
                      />
                      <span className="muted small">min</span>
                    </div>
                  ))}

                  {day.items.length > 0 && (
                    <div className="row" style={{ marginTop: "0.6rem" }}>
                      <input
                        key={`${day.id}-${day.notes}`}
                        className="grow"
                        defaultValue={day.notes}
                        maxLength={1000}
                        placeholder="Add a note for this day"
                        aria-label={`Note for ${formatDay(day.date)}`}
                        onBlur={(e) => saveNotes(day, e.target.value)}
                      />
                      <button className="btn btn-sm" onClick={() => toggleDay(day)}>
                        {day.is_completed ? "Undo day" : "Mark day done"}
                      </button>
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}