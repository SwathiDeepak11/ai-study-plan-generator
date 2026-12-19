import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api, { errorMessage } from "../api/axios";
import Alert from "../components/Alert";

export default function NewCourse() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ title: "", description: "", exam_date: "", daily_study_hours: 2 });
  const [mode, setMode] = useState("text");
  const [text, setText] = useState("");
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const update = (field) => (event) => setForm({ ...form, [field]: event.target.value });

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    if (mode === "file" && !file) {
      setError("Choose a PDF, Word or text file, or switch to pasting the text.");
      return;
    }
    setBusy(true);
    try {
      const { data: course } = await api.post("/api/courses", {
        title: form.title,
        description: form.description,
        exam_date: form.exam_date || null,
        daily_study_hours: Number(form.daily_study_hours),
        syllabus_text: mode === "text" ? text : "",
      });

      let notice = "";
      if (mode === "file") {
        try {
          const body = new FormData();
          body.append("file", file);
          await api.post(`/api/courses/${course.id}/syllabus/upload`, body);
        } catch (err) {
          notice = `Course created, but the file could not be used: ${errorMessage(err)}`;
        }
      }
      navigate(`/courses/${course.id}`, { state: { notice } });
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <form className="card stack" onSubmit={handleSubmit}>
      <h1>Add a course</h1>
      <Alert>{error}</Alert>

      <div className="field">
        <label htmlFor="title">Course name</label>
        <input id="title" value={form.title} onChange={update("title")} required minLength={2} placeholder="Data Structures and Algorithms" />
      </div>
      <div className="field">
        <label htmlFor="description">Short description (optional)</label>
        <input id="description" value={form.description} onChange={update("description")} />
      </div>
      <div className="form-row">
        <div className="field">
          <label htmlFor="exam">Exam date (optional)</label>
          <input id="exam" type="date" value={form.exam_date} onChange={update("exam_date")} />
        </div>
        <div className="field">
          <label htmlFor="hours">Study hours per day</label>
          <input id="hours" type="number" min="0.5" max="16" step="0.5" value={form.daily_study_hours} onChange={update("daily_study_hours")} required />
        </div>
      </div>

      <div>
        <h2>Syllabus</h2>
        <div className="row" role="group" aria-label="How to add the syllabus">
          <button type="button" className={`btn btn-sm ${mode === "text" ? "btn-primary" : ""}`} onClick={() => setMode("text")}>
            Paste text
          </button>
          <button type="button" className={`btn btn-sm ${mode === "file" ? "btn-primary" : ""}`} onClick={() => setMode("file")}>
            Upload a file
          </button>
        </div>
      </div>

      {mode === "text" ? (
        <div className="field">
          <label htmlFor="syllabus">Paste the syllabus here (you can also add it later)</label>
          <textarea id="syllabus" value={text} onChange={(e) => setText(e.target.value)} maxLength={60000} />
        </div>
      ) : (
        <div className="field">
          <label htmlFor="file">PDF, Word (.docx) or .txt file, up to 5 MB</label>
          <input id="file" type="file" accept=".pdf,.docx,.txt" onChange={(e) => setFile(e.target.files[0] || null)} />
        </div>
      )}

      <button className="btn btn-primary" disabled={busy}>
        {busy ? "Creating course..." : "Create course"}
      </button>
    </form>
  );
}