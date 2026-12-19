import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import api, { errorMessage } from "../api/axios";
import Alert from "../components/Alert";
import CourseTabs from "../components/CourseTabs";
import EmptyState from "../components/EmptyState";
import Loader from "../components/Loader";
import ProgressBar from "../components/ProgressBar";
import { examLabel } from "../utils/dates";

const blankTopic = { title: "", unit_name: "", difficulty: 3, estimated_minutes: 60 };

export default function CourseDetail() {
  const { id } = useParams();
  const location = useLocation();
  const [course, setCourse] = useState(null);
  const [topics, setTopics] = useState([]);
  const [syllabus, setSyllabus] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(location.state?.notice || "");
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState(blankTopic);
  const [newTopic, setNewTopic] = useState(blankTopic);

  const load = useCallback(async () => {
    try {
      const [courseRes, topicsRes] = await Promise.all([
        api.get(`/api/courses/${id}`),
        api.get(`/api/courses/${id}/topics`),
      ]);
      setCourse(courseRes.data);
      setSyllabus(courseRes.data.syllabus_text);
      setTopics(topicsRes.data);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  // Runs an action with a busy flag, and shows any error or success message.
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

  const saveSyllabus = () =>
    run("save", async () => {
      await api.post(`/api/courses/${id}/syllabus/text`, { text: syllabus });
      await load();
    }, "Syllabus saved.");

  const uploadFile = (file) =>
    run("upload", async () => {
      const body = new FormData();
      body.append("file", file);
      await api.post(`/api/courses/${id}/syllabus/upload`, body);
      await load();
    }, "File read. Check the text, then extract the topics.");

  const extractTopics = () => {
    if (topics.length > 0 && !window.confirm("This replaces your current topics. Continue?")) return;
    run("extract", async () => {
      await api.post(`/api/courses/${id}/syllabus/text`, { text: syllabus });
      await api.post(`/api/courses/${id}/extract-topics`);
      await load();
    }, "Topics extracted. Review and edit them below.");
  };

  const toggleDone = (topic) =>
    run("", async () => {
      const { data } = await api.patch(`/api/topics/${topic.id}/complete`, { is_completed: !topic.is_completed });
      setTopics((list) => list.map((t) => (t.id === data.id ? data : t)));
    });

  const move = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= topics.length) return;
    const ids = topics.map((t) => t.id);
    [ids[index], ids[target]] = [ids[target], ids[index]];
    run("", async () => {
      const { data } = await api.put(`/api/courses/${id}/topics/reorder`, { topic_ids: ids });
      setTopics(data);
    });
  };

  const startEdit = (topic) => {
    setEditingId(topic.id);
    setEditForm({
      title: topic.title,
      unit_name: topic.unit_name,
      difficulty: topic.difficulty,
      estimated_minutes: topic.estimated_minutes,
    });
  };

  const saveEdit = () =>
    run("", async () => {
      const { data } = await api.put(`/api/topics/${editingId}`, {
        ...editForm,
        difficulty: Number(editForm.difficulty),
        estimated_minutes: Number(editForm.estimated_minutes),
      });
      setTopics((list) => list.map((t) => (t.id === data.id ? data : t)));
      setEditingId(null);
    });

  const removeTopic = (topic) => {
    if (!window.confirm(`Delete the topic "${topic.title}"?`)) return;
    run("", async () => {
      await api.delete(`/api/topics/${topic.id}`);
      await load();
    });
  };

  const addTopic = (event) => {
    event.preventDefault();
    run("add", async () => {
      await api.post(`/api/courses/${id}/topics`, {
        ...newTopic,
        difficulty: Number(newTopic.difficulty),
        estimated_minutes: Number(newTopic.estimated_minutes),
      });
      setNewTopic(blankTopic);
      await load();
    }, "Topic added.");
  };

  if (loading) return <Loader label="Loading course..." />;
  if (!course) return <Alert>{error || "Course not found."}</Alert>;

  const doneCount = topics.filter((t) => t.is_completed).length;
  const percent = topics.length ? (100 * doneCount) / topics.length : 0;
  const syllabusChanged = syllabus !== course.syllabus_text;

  const editFields = (form, setForm) => (
    <div className="topic-edit">
      <input aria-label="Topic title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Topic title" required />
      <input aria-label="Unit name" value={form.unit_name} onChange={(e) => setForm({ ...form, unit_name: e.target.value })} placeholder="Unit name" />
      <select aria-label="Difficulty" value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value })}>
        {[1, 2, 3, 4, 5].map((n) => (
          <option key={n} value={n}>
            Difficulty {n} of 5
          </option>
        ))}
      </select>
      <input aria-label="Minutes to study" type="number" min="5" max="600" step="5" value={form.estimated_minutes} onChange={(e) => setForm({ ...form, estimated_minutes: e.target.value })} />
    </div>
  );

  return (
    <div className="stack">
      <Link to="/courses" className="small">
        Back to courses
      </Link>
      <div>
        <h1>{course.title}</h1>
        <p className="muted">
          {examLabel(course.exam_date)} &middot; {course.daily_study_hours} hours a day
        </p>
        <ProgressBar value={percent} label="Course progress" />
        <p className="muted small">
          {doneCount} of {topics.length} topics done
        </p>
      </div>
      <CourseTabs courseId={id} />

      <Alert>{error}</Alert>
      <Alert type="success">{notice}</Alert>

      <section className="card stack" aria-labelledby="syllabus-title">
        <h2 id="syllabus-title">Syllabus</h2>
        <div className="field">
          <label htmlFor="syllabus">Syllabus text</label>
          <textarea id="syllabus" value={syllabus} onChange={(e) => setSyllabus(e.target.value)} maxLength={60000} placeholder="Paste your syllabus here, or upload a file." />
        </div>
        <div className="row">
          <button className="btn" onClick={saveSyllabus} disabled={busy !== "" || !syllabusChanged}>
            {busy === "save" ? "Saving..." : "Save syllabus"}
          </button>
          <label className="btn" style={{ cursor: "pointer" }}>
            {busy === "upload" ? "Reading file..." : "Upload PDF, Word or text file"}
            <input
              type="file"
              accept=".pdf,.docx,.txt"
              hidden
              disabled={busy !== ""}
              onChange={(e) => {
                if (e.target.files[0]) uploadFile(e.target.files[0]);
                e.target.value = "";
              }}
            />
          </label>
          <button className="btn btn-primary" onClick={extractTopics} disabled={busy !== "" || !syllabus.trim()}>
            {busy === "extract" ? "Extracting with AI..." : "Extract topics with AI"}
          </button>
        </div>
        {busy === "extract" && <p className="muted small">The AI is reading your syllabus. This can take up to a minute.</p>}
      </section>

      <section className="card" aria-labelledby="topics-title">
        <h2 id="topics-title">Topics</h2>
        {topics.length === 0 ? (
          <EmptyState title="No topics yet" text="Extract them from the syllabus with AI, or add them by hand below." />
        ) : (
          topics.map((topic, index) => (
            <div key={topic.id}>
              {(index === 0 || topics[index - 1].unit_name !== topic.unit_name) && topic.unit_name && (
                <div className="unit-heading">{topic.unit_name}</div>
              )}
              <div className={`topic-row ${topic.is_completed ? "done" : ""}`}>
                {editingId === topic.id ? (
                  <>
                    {editFields(editForm, setEditForm)}
                    <button className="btn btn-sm btn-primary" onClick={saveEdit} disabled={!editForm.title.trim()}>
                      Save
                    </button>
                    <button className="btn btn-sm" onClick={() => setEditingId(null)}>
                      Cancel
                    </button>
                  </>
                ) : (
                  <>
                    <input type="checkbox" checked={topic.is_completed} onChange={() => toggleDone(topic)} aria-label={`Mark "${topic.title}" as done`} />
                    <div className="topic-main">
                      <div className="topic-title">{topic.title}</div>
                      {topic.description && <div className="muted small">{topic.description}</div>}
                    </div>
                    <span className="badge">Difficulty {topic.difficulty}/5</span>
                    <span className="badge badge-amber">{topic.estimated_minutes} min</span>
                    <button className="btn btn-sm" onClick={() => move(index, -1)} disabled={index === 0} aria-label="Move up">
                      Up
                    </button>
                    <button className="btn btn-sm" onClick={() => move(index, 1)} disabled={index === topics.length - 1} aria-label="Move down">
                      Down
                    </button>
                    <button className="btn btn-sm" onClick={() => startEdit(topic)}>
                      Edit
                    </button>
                    <button className="btn btn-sm btn-danger" onClick={() => removeTopic(topic)}>
                      Delete
                    </button>
                  </>
                )}
              </div>
            </div>
          ))
        )}

        <form onSubmit={addTopic} className="stack" style={{ marginTop: "1.25rem" }}>
          <h3>Add a topic</h3>
          {editFields(newTopic, setNewTopic)}
          <div>
            <button className="btn" disabled={busy !== "" || !newTopic.title.trim()}>
              {busy === "add" ? "Adding..." : "Add topic"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}