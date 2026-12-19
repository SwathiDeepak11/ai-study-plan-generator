import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api, { errorMessage } from "../api/axios";
import Alert from "../components/Alert";
import EmptyState from "../components/EmptyState";
import Loader from "../components/Loader";
import ProgressBar from "../components/ProgressBar";
import { examLabel } from "../utils/dates";

export default function Courses() {
  const [courses, setCourses] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get("/api/courses")
      .then((response) => setCourses(response.data))
      .catch((err) => setError(errorMessage(err)));
  }, []);

  const remove = async (course) => {
    if (!window.confirm(`Delete "${course.title}" and all its topics? This cannot be undone.`)) return;
    try {
      await api.delete(`/api/courses/${course.id}`);
      setCourses((list) => list.filter((c) => c.id !== course.id));
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  if (!courses && !error) return <Loader label="Loading courses..." />;

  return (
    <div className="stack">
      <div className="row between">
        <h1>Courses</h1>
        <Link className="btn btn-primary" to="/courses/new">
          Add a course
        </Link>
      </div>
      <Alert>{error}</Alert>
      {courses && courses.length === 0 && (
        <EmptyState title="No courses yet" text="Your courses will appear here.">
          <Link className="btn btn-primary" to="/courses/new">
            Add your first course
          </Link>
        </EmptyState>
      )}
      <div className="grid">
        {courses?.map((course) => (
          <div key={course.id} className="card">
            <h3>{course.title}</h3>
            <p className="muted small">{examLabel(course.exam_date)}</p>
            <ProgressBar
              value={course.topic_count ? (100 * course.completed_topics) / course.topic_count : 0}
              label={`${course.title} progress`}
            />
            <p className="muted small">
              {course.completed_topics} of {course.topic_count} topics done
            </p>
            <div className="row">
              <Link className="btn btn-sm btn-primary" to={`/courses/${course.id}`}>
                Open
              </Link>
              <button className="btn btn-sm btn-danger" onClick={() => remove(course)}>
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}