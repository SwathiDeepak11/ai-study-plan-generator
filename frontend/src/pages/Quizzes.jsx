import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api, { errorMessage } from "../api/axios";
import Alert from "../components/Alert";
import CourseTabs from "../components/CourseTabs";
import Loader from "../components/Loader";

export default function Quizzes() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [course, setCourse] = useState(null);
  const [topics, setTopics] = useState([]);
  const [quizzes, setQuizzes] = useState([]);
  const [history, setHistory] = useState([]);
  const [form, setForm] = useState({ topic_id: "", count: 5 });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const [courseRes, topicsRes, quizzesRes, historyRes] = await Promise.all([
        api.get(`/api/courses/${id}`),
        api.get(`/api/courses/${id}/topics`),
        api.get(`/api/courses/${id}/quizzes`),
        api.get(`/api/courses/${id}/attempts`),
      ]);
      setCourse(courseRes.data);
      setTopics(topicsRes.data);
      setQuizzes(quizzesRes.data);
      setHistory(historyRes.data);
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
    setBusy(true);
    setError("");
    try {
      const { data } = await api.post(`/api/courses/${id}/quizzes/generate`, {
        topic_id: form.topic_id ? Number(form.topic_id) : null,
        count: Number(form.count),
      });
      navigate(`/quizzes/${data.id}`);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  if (loading) return <Loader label="Loading quizzes..." />;
  if (!course) return <Alert>{error || "Course not found."}</Alert>;

  return (
    <div className="stack">
      <Link to="/courses" className="small">
        Back to courses
      </Link>
      <h1>{course.title}</h1>
      <CourseTabs courseId={id} />
      <Alert>{error}</Alert>

      <form className="card stack" onSubmit={generate}>
        <h2>Make a new quiz</h2>
        <div className="row">
          <select aria-label="Topic" value={form.topic_id} onChange={(e) => setForm({ ...form, topic_id: e.target.value })}>
            <option value="">Whole course</option>
            {topics.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
          <select aria-label="Number of questions" value={form.count} onChange={(e) => setForm({ ...form, count: e.target.value })}>
            {[3, 5, 10, 15].map((n) => (
              <option key={n} value={n}>
                {n} questions
              </option>
            ))}
          </select>
          <button className="btn btn-primary" disabled={busy}>
            {busy ? "Writing questions with AI..." : "Generate quiz"}
          </button>
        </div>
      </form>

      <section className="card">
        <h2>Your quizzes</h2>
        {quizzes.length === 0 && <p className="muted">No quizzes yet. Generate your first one above.</p>}
        {quizzes.map((quiz) => (
          <div key={quiz.id} className="topic-row">
            <div className="topic-main">
              <div className="topic-title">{quiz.title}</div>
              <div className="muted small">
                {quiz.question_count} questions &middot; {quiz.attempts} attempt(s)
              </div>
            </div>
            {quiz.best_percent !== null && <span className="badge badge-green">Best: {quiz.best_percent}%</span>}
            <Link className="btn btn-sm btn-primary" to={`/quizzes/${quiz.id}`}>
              {quiz.attempts ? "Retake" : "Start"}
            </Link>
          </div>
        ))}
      </section>

      <section className="card">
        <h2>Quiz history</h2>
        {history.length === 0 && <p className="muted">Your finished quizzes will appear here.</p>}
        {history.map((attempt) => (
          <div key={attempt.attempt_id} className="topic-row">
            <div className="topic-main">
              <div className="topic-title">{attempt.quiz_title}</div>
              <div className="muted small">{new Date(`${attempt.taken_at}Z`).toLocaleString()}</div>
            </div>
            <span className="badge">
              {attempt.score} / {attempt.total} ({attempt.percent}%)
            </span>
            <Link className="btn btn-sm" to={`/attempts/${attempt.attempt_id}`}>
              Review
            </Link>
          </div>
        ))}
      </section>
    </div>
  );
}