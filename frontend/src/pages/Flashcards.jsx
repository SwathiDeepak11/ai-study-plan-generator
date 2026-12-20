import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api, { errorMessage } from "../api/axios";
import Alert from "../components/Alert";
import CourseTabs from "../components/CourseTabs";
import Loader from "../components/Loader";
import { todayISO } from "../utils/dates";

export default function Flashcards() {
  const { id } = useParams();
  const [course, setCourse] = useState(null);
  const [topics, setTopics] = useState([]);
  const [cards, setCards] = useState([]);
  const [queue, setQueue] = useState(null); // ids of the cards being reviewed now
  const [flipped, setFlipped] = useState(false);
  const [gen, setGen] = useState({ topic_id: "", count: 8 });
  const [manual, setManual] = useState({ front: "", back: "", topic_id: "" });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    try {
      const [courseRes, topicsRes, cardsRes] = await Promise.all([
        api.get(`/api/courses/${id}`),
        api.get(`/api/courses/${id}/topics`),
        api.get(`/api/courses/${id}/flashcards`),
      ]);
      setCourse(courseRes.data);
      setTopics(topicsRes.data);
      setCards(cardsRes.data);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  async function run(name, action, success = "") {
    setBusy(name);
    setError("");
    setNotice("");
    try {
      await action();
      if (success) setNotice(success);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy("");
    }
  }

  const today = todayISO();
  const due = cards.filter((c) => c.next_review_date <= today);
  const current = queue && queue.length > 0 ? cards.find((c) => c.id === queue[0]) : null;

  const startReview = () => {
    setQueue(due.map((c) => c.id));
    setFlipped(false);
  };

  const answer = (knewIt) =>
    run("review", async () => {
      await api.post(`/api/flashcards/${current.id}/review`, { knew_it: knewIt });
      setQueue((q) => q.slice(1));
      setFlipped(false);
      await load();
    });

  const generate = (event) => {
    event.preventDefault();
    run("generate", async () => {
      await api.post(`/api/courses/${id}/flashcards/generate`, {
        topic_id: gen.topic_id ? Number(gen.topic_id) : null,
        count: Number(gen.count),
      });
      await load();
    }, "New flashcards added.");
  };

  const addManual = (event) => {
    event.preventDefault();
    run("manual", async () => {
      await api.post(`/api/courses/${id}/flashcards`, {
        front: manual.front,
        back: manual.back,
        topic_id: manual.topic_id ? Number(manual.topic_id) : null,
      });
      setManual({ front: "", back: "", topic_id: "" });
      await load();
    }, "Flashcard added.");
  };

  const remove = (card) =>
    run("", async () => {
      await api.delete(`/api/flashcards/${card.id}`);
      await load();
    });

  if (loading) return <Loader label="Loading flashcards..." />;
  if (!course) return <Alert>{error || "Course not found."}</Alert>;

  const topicSelect = (value, onChange, label) => (
    <select aria-label={label} value={value} onChange={onChange}>
      <option value="">{label}</option>
      {topics.map((t) => (
        <option key={t.id} value={t.id}>
          {t.title}
        </option>
      ))}
    </select>
  );

  return (
    <div className="stack">
      <Link to="/courses" className="small">
        Back to courses
      </Link>
      <h1>{course.title}</h1>
      <CourseTabs courseId={id} />
      <Alert>{error}</Alert>
      <Alert type="success">{notice}</Alert>

      <section className="card stack" aria-labelledby="review-title">
        <h2 id="review-title">Review</h2>
        {queue === null && (
          <>
            <p className="muted">
              {due.length === 0 ? "No cards are due right now." : `${due.length} card(s) are due for review.`}
            </p>
            <div>
              <button className="btn btn-primary" onClick={startReview} disabled={due.length === 0}>
                Start review
              </button>
            </div>
          </>
        )}
        {queue !== null && !current && (
          <>
            <p>All done for now. Cards you missed come back tomorrow.</p>
            <div>
              <button className="btn" onClick={() => setQueue(null)}>
                Finish
              </button>
            </div>
          </>
        )}
        {current && (
          <>
            <p className="muted small">{queue.length} card(s) left. Click the card to flip it.</p>
            <button className={`flashcard ${flipped ? "back" : ""}`} onClick={() => setFlipped(!flipped)}>
              {flipped ? current.back : current.front}
            </button>
            {flipped && (
              <div className="row">
                <button className="btn btn-primary" onClick={() => answer(true)} disabled={busy !== ""}>
                  I knew it
                </button>
                <button className="btn" onClick={() => answer(false)} disabled={busy !== ""}>
                  I need revision
                </button>
              </div>
            )}
          </>
        )}
      </section>

      <section className="card stack" aria-labelledby="add-title">
        <h2 id="add-title">Add flashcards</h2>
        <form className="row" onSubmit={generate}>
          {topicSelect(gen.topic_id, (e) => setGen({ ...gen, topic_id: e.target.value }), "Whole course")}
          <select aria-label="Number of cards" value={gen.count} onChange={(e) => setGen({ ...gen, count: e.target.value })}>
            {[5, 8, 10, 15].map((n) => (
              <option key={n} value={n}>
                {n} cards
              </option>
            ))}
          </select>
          <button className="btn btn-primary" disabled={busy !== ""}>
            {busy === "generate" ? "Writing cards with AI..." : "Generate with AI"}
          </button>
        </form>
        <form className="stack" onSubmit={addManual}>
          <div className="form-row">
            <div className="field">
              <label htmlFor="front">Front (question or term)</label>
              <input id="front" value={manual.front} onChange={(e) => setManual({ ...manual, front: e.target.value })} required maxLength={1000} />
            </div>
            <div className="field">
              <label htmlFor="back">Back (answer)</label>
              <input id="back" value={manual.back} onChange={(e) => setManual({ ...manual, back: e.target.value })} required maxLength={2000} />
            </div>
          </div>
          <div className="row">
            {topicSelect(manual.topic_id, (e) => setManual({ ...manual, topic_id: e.target.value }), "No topic")}
            <button className="btn" disabled={busy !== ""}>
              Add card
            </button>
          </div>
        </form>
      </section>

      <section className="card" aria-labelledby="all-title">
        <h2 id="all-title">All cards ({cards.length})</h2>
        {cards.length === 0 && <p className="muted">No flashcards yet. Generate some with AI or add your own.</p>}
        {cards.map((card) => (
          <div key={card.id} className="topic-row">
            <div className="topic-main">
              <div className="topic-title">{card.front}</div>
              <div className="muted small">{card.back}</div>
            </div>
            {card.source === "ai" && <span className="badge">AI</span>}
            <span className="badge badge-amber">Next: {card.next_review_date}</span>
            <button className="btn btn-sm btn-danger" onClick={() => remove(card)} disabled={busy !== ""}>
              Delete
            </button>
          </div>
        ))}
      </section>
    </div>
  );
}