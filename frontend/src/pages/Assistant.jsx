import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api, { errorMessage } from "../api/axios";
import Alert from "../components/Alert";
import CourseTabs from "../components/CourseTabs";
import Loader from "../components/Loader";

const ideas = ["What are the most important topics?", "Where should I start studying?", "Explain Unit 1 in simple words."];

export default function Assistant() {
  const { id } = useParams();
  const [course, setCourse] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef(null);

  const load = useCallback(async () => {
    try {
      const [courseRes, chatRes] = await Promise.all([api.get(`/api/courses/${id}`), api.get(`/api/courses/${id}/chat`)]);
      setCourse(courseRes.data);
      setMessages(chatRes.data);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  // Keep the newest message in view.
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, busy]);

  const send = async (event) => {
    event?.preventDefault();
    const message = text.trim();
    if (!message || busy) return;
    setBusy(true);
    setError("");
    try {
      const { data } = await api.post(`/api/courses/${id}/chat`, { message });
      setMessages((list) => [...list, data.user, data.assistant]);
      setText("");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const clear = async () => {
    if (!window.confirm("Delete this whole conversation?")) return;
    try {
      await api.delete(`/api/courses/${id}/chat`);
      setMessages([]);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  if (loading) return <Loader label="Loading assistant..." />;
  if (!course) return <Alert>{error || "Course not found."}</Alert>;

  return (
    <div className="stack">
      <Link to="/courses" className="small">
        Back to courses
      </Link>
      <h1>{course.title}</h1>
      <CourseTabs courseId={id} />
      <Alert>{error}</Alert>

      <section className="card stack" aria-labelledby="chat-title">
        <div className="row between">
          <h2 id="chat-title">Ask about this course</h2>
          <button className="btn btn-sm btn-danger" onClick={clear} disabled={messages.length === 0 || busy}>
            Clear chat
          </button>
        </div>

        <div className="chat" aria-live="polite">
          {messages.length === 0 && !busy && (
            <div className="stack">
              <p className="muted">Ask anything about your syllabus. For example:</p>
              <div className="row">
                {ideas.map((idea) => (
                  <button key={idea} className="btn btn-sm" onClick={() => setText(idea)}>
                    {idea}
                  </button>
                ))}
              </div>
            </div>
          )}
          {messages.map((m) => (
            <div key={m.id} className={`bubble ${m.role}`}>
              {m.content}
            </div>
          ))}
          {busy && <div className="bubble assistant">Thinking...</div>}
          <div ref={endRef} />
        </div>

        <form className="row" onSubmit={send}>
          <textarea
            className="grow"
            style={{ minHeight: "56px" }}
            aria-label="Your question"
            placeholder="Type your question. Press Enter to send."
            maxLength={1000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) send(e);
            }}
          />
          <button className="btn btn-primary" disabled={busy || !text.trim()}>
            Send
          </button>
        </form>
        <p className="muted small">The assistant can make mistakes. Check important facts in your textbook.</p>
      </section>
    </div>
  );
}