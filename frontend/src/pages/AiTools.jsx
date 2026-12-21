import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api, { errorMessage } from "../api/axios";
import Alert from "../components/Alert";
import CourseTabs from "../components/CourseTabs";
import Loader from "../components/Loader";

function List({ items }) {
  if (!items || items.length === 0) return null;
  return (
    <ul className="ai-list">
      {items.map((text, index) => (
        <li key={index}>{text}</li>
      ))}
    </ul>
  );
}

// Runs one AI request and keeps its loading and error state.
function useAi() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const call = async (request) => {
    setBusy(true);
    setError("");
    try {
      const response = await request();
      return response.data;
    } catch (err) {
      setError(errorMessage(err));
      return null;
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, call };
}

function TopicSelect({ topics, value, onChange, emptyLabel }) {
  return (
    <select aria-label="Topic" value={value} onChange={(e) => onChange(e.target.value)}>
      {emptyLabel && <option value="">{emptyLabel}</option>}
      {topics.map((t) => (
        <option key={t.id} value={t.id}>
          {t.title}
        </option>
      ))}
    </select>
  );
}

function ExplainCard({ topics }) {
  const [topicId, setTopicId] = useState(String(topics[0]?.id ?? ""));
  const [level, setLevel] = useState("beginner");
  const [result, setResult] = useState(null);
  const ai = useAi();

  const submit = async (event) => {
    event.preventDefault();
    setResult(await ai.call(() => api.post("/api/ai/explain", { topic_id: Number(topicId), level })));
  };

  return (
    <section className="card stack" aria-labelledby="explain-title">
      <h2 id="explain-title">Explain a topic</h2>
      {topics.length === 0 ? (
        <p className="muted">Add topics to this course first.</p>
      ) : (
        <form className="row" onSubmit={submit}>
          <TopicSelect topics={topics} value={topicId} onChange={setTopicId} />
          <select aria-label="Level" value={level} onChange={(e) => setLevel(e.target.value)}>
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
          <button className="btn btn-primary" disabled={ai.busy}>
            {ai.busy ? "Thinking..." : "Explain"}
          </button>
        </form>
      )}
      <Alert>{ai.error}</Alert>
      {result && (
        <div className="stack">
          <p>{result.explanation}</p>
          {result.example && (
            <p>
              <strong>Example:</strong> {result.example}
            </p>
          )}
          <List items={result.key_points} />
        </div>
      )}
    </section>
  );
}

function SummaryCard({ courseId, topics }) {
  const [topicId, setTopicId] = useState("");
  const [result, setResult] = useState(null);
  const ai = useAi();

  const submit = async (event) => {
    event.preventDefault();
    setResult(
      await ai.call(() => api.post("/api/ai/summary", { course_id: Number(courseId), topic_id: topicId ? Number(topicId) : null }))
    );
  };

  return (
    <section className="card stack" aria-labelledby="summary-title">
      <h2 id="summary-title">Summary</h2>
      <form className="row" onSubmit={submit}>
        <TopicSelect topics={topics} value={topicId} onChange={setTopicId} emptyLabel="Whole course" />
        <button className="btn btn-primary" disabled={ai.busy}>
          {ai.busy ? "Writing..." : "Summarise"}
        </button>
      </form>
      <Alert>{ai.error}</Alert>
      {result && (
        <div className="stack">
          <p>{result.summary}</p>
          <List items={result.key_points} />
        </div>
      )}
    </section>
  );
}

function PracticeCard({ courseId, topics }) {
  const [topicId, setTopicId] = useState("");
  const [count, setCount] = useState(5);
  const [questions, setQuestions] = useState([]);
  const [work, setWork] = useState({}); // answers and feedback for each question, by position
  const ai = useAi();
  const checker = useAi();

  const generate = async (event) => {
    event.preventDefault();
    const data = await ai.call(() =>
      api.post("/api/ai/questions", { course_id: Number(courseId), topic_id: topicId ? Number(topicId) : null, count: Number(count) })
    );
    if (data) {
      setQuestions(data);
      setWork({});
    }
  };

  const check = async (index) => {
    const item = questions[index];
    const data = await checker.call(() =>
      api.post("/api/ai/evaluate", {
        question: item.question,
        model_answer: item.model_answer,
        student_answer: work[index]?.answer || "",
      })
    );
    if (data) setWork((w) => ({ ...w, [index]: { ...w[index], result: data } }));
  };

  return (
    <section className="card stack" aria-labelledby="practice-title">
      <h2 id="practice-title">Practice questions</h2>
      <form className="row" onSubmit={generate}>
        <TopicSelect topics={topics} value={topicId} onChange={setTopicId} emptyLabel="Whole course" />
        <select aria-label="Number of questions" value={count} onChange={(e) => setCount(e.target.value)}>
          {[3, 5, 8].map((n) => (
            <option key={n} value={n}>
              {n} questions
            </option>
          ))}
        </select>
        <button className="btn btn-primary" disabled={ai.busy}>
          {ai.busy ? "Writing questions..." : "Make questions"}
        </button>
      </form>
      <Alert>{ai.error}</Alert>
      <Alert>{checker.error}</Alert>
      {questions.map((item, index) => {
        const entry = work[index] || {};
        return (
          <div key={index} className="topic-row" style={{ display: "block" }}>
            <strong>
              {index + 1}. {item.question}
            </strong>
            <div className="field" style={{ marginTop: "0.5rem" }}>
              <label htmlFor={`answer-${index}`}>Your answer</label>
              <textarea
                id={`answer-${index}`}
                style={{ minHeight: "90px" }}
                maxLength={4000}
                value={entry.answer || ""}
                onChange={(e) => setWork({ ...work, [index]: { ...entry, answer: e.target.value } })}
              />
            </div>
            <button className="btn btn-sm" disabled={checker.busy || !(entry.answer || "").trim()} onClick={() => check(index)}>
              {checker.busy ? "Checking..." : "Check my answer"}
            </button>
            {entry.result && (
              <div className="stack" style={{ marginTop: "0.75rem" }}>
                <span className="badge badge-green">Score: {entry.result.score} / 10</span>
                <p>{entry.result.feedback}</p>
                {entry.result.missing_points.length > 0 && (
                  <>
                    <strong>You could add:</strong>
                    <List items={entry.result.missing_points} />
                  </>
                )}
                <p className="muted small">
                  <strong>Model answer:</strong> {item.model_answer}
                </p>
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}

function AnalysisCard({ courseId }) {
  const [result, setResult] = useState(null);
  const ai = useAi();

  return (
    <section className="card stack" aria-labelledby="analysis-title">
      <h2 id="analysis-title">Syllabus analysis</h2>
      <div>
        <button className="btn btn-primary" disabled={ai.busy} onClick={async () => setResult(await ai.call(() => api.post(`/api/courses/${courseId}/analysis`)))}>
          {ai.busy ? "Analysing..." : "Analyse this course"}
        </button>
      </div>
      <Alert>{ai.error}</Alert>
      {result && (
        <div className="stack">
          <p>{result.overview}</p>
          {[
            ["Key concepts", result.key_concepts],
            ["Usually the hardest", result.hardest_areas],
            ["Study tips", result.study_tips],
            ["Suggested order", result.suggested_order],
          ].map(([title, items]) =>
            items.length > 0 ? (
              <div key={title}>
                <strong>{title}</strong>
                <List items={items} />
              </div>
            ) : null
          )}
        </div>
      )}
    </section>
  );
}

function WeakCard({ courseId }) {
  const [weak, setWeak] = useState(null);
  const [advice, setAdvice] = useState(null);
  const [error, setError] = useState("");
  const ai = useAi();
  const offset = -new Date().getTimezoneOffset();

  useEffect(() => {
    api
      .get(`/api/courses/${courseId}/weak-topics`, { params: { tz_offset: offset } })
      .then((response) => setWeak(response.data))
      .catch((err) => setError(errorMessage(err)));
  }, [courseId, offset]);

  return (
    <section className="card stack" aria-labelledby="weak-title">
      <h2 id="weak-title">Weak topics and revision advice</h2>
      <Alert>{error}</Alert>
      {weak === null && !error && <Loader label="Looking at your quizzes and flashcards..." />}
      {weak && weak.length === 0 && (
        <p className="muted">No weak topics yet. Take some topic quizzes or review flashcards, and they will show up here.</p>
      )}
      {weak?.map((row) => (
        <div key={row.topic_id} className="topic-row">
          <div className="topic-main">
            <div className="topic-title">{row.title}</div>
            <div className="muted small">{row.reasons.join(", ")}</div>
          </div>
          <span className="badge badge-pink">{row.score_percent}% weak</span>
        </div>
      ))}
      {weak && weak.length > 0 && (
        <div>
          <button
            className="btn btn-primary"
            disabled={ai.busy}
            onClick={async () => setAdvice(await ai.call(() => api.post(`/api/courses/${courseId}/recommendations`, null, { params: { tz_offset: offset } })))}
          >
            {ai.busy ? "Thinking..." : "Get AI revision advice"}
          </button>
        </div>
      )}
      <Alert>{ai.error}</Alert>
      {advice && (
        <div className="stack">
          <p>{advice.advice}</p>
          <List items={advice.steps} />
        </div>
      )}
    </section>
  );
}

export default function AiTools() {
  const { id } = useParams();
  const [course, setCourse] = useState(null);
  const [topics, setTopics] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([api.get(`/api/courses/${id}`), api.get(`/api/courses/${id}/topics`)])
      .then(([courseRes, topicsRes]) => {
        setCourse(courseRes.data);
        setTopics(topicsRes.data);
      })
      .catch((err) => setError(errorMessage(err)));
  }, [id]);

  if (error) return <Alert>{error}</Alert>;
  if (!course) return <Loader label="Loading AI tools..." />;

  return (
    <div className="stack">
      <Link to="/courses" className="small">
        Back to courses
      </Link>
      <h1>{course.title}</h1>
      <CourseTabs courseId={id} />
      <ExplainCard topics={topics} />
      <SummaryCard courseId={id} topics={topics} />
      <PracticeCard courseId={id} topics={topics} />
      <AnalysisCard courseId={id} />
      <WeakCard courseId={id} />
    </div>
  );
}