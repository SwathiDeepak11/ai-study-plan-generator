import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api, { errorMessage } from "../api/axios";
import Alert from "../components/Alert";
import EmptyState from "../components/EmptyState";
import Loader from "../components/Loader";
import ProgressRing from "../components/ProgressRing";
import Reminders from "../components/Reminders";
import TiltCard from "../components/TiltCard";
import { useAuth } from "../context/AuthContext";
import { examLabel } from "../utils/dates";

export default function Dashboard() {
  const { user } = useAuth();
  const [courses, setCourses] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get("/api/courses")
      .then((response) => setCourses(response.data))
      .catch((err) => setError(errorMessage(err)));
  }, []);

  if (error) return <Alert>{error}</Alert>;
  if (!courses) return <Loader label="Loading your courses..." />;

  const totalTopics = courses.reduce((sum, c) => sum + c.topic_count, 0);
  const doneTopics = courses.reduce((sum, c) => sum + c.completed_topics, 0);
  const overall = totalTopics ? (100 * doneTopics) / totalTopics : 0;

  return (
    <div className="stack">
      <div className="row between">
        <h1>Hello, {user?.full_name?.split(" ")[0]}</h1>
        <Link className="btn btn-primary" to="/courses/new">
          Add a course
        </Link>
      </div>

      <Reminders />

      {courses.length === 0 ? (
        <EmptyState title="No courses yet" text="Add a course and paste or upload its syllabus to get started.">
          <Link className="btn btn-primary" to="/courses/new">
            Add your first course
          </Link>
        </EmptyState>
      ) : (
        <>
          <div className="grid">
            <div className="card course-card">
              <ProgressRing value={overall} size={88} label="Overall progress" />
              <div>
                <div className="muted small">Overall progress</div>
                <div className="stat-value">{doneTopics} / {totalTopics}</div>
                <div className="muted small">topics completed</div>
              </div>
            </div>
            <div className="card">
              <div className="muted small">Courses</div>
              <div className="stat-value">{courses.length}</div>
            </div>
          </div>

          <h2>Your courses</h2>
          <div className="grid">
            {courses.map((course) => {
              const percent = course.topic_count ? (100 * course.completed_topics) / course.topic_count : 0;
              return (
                <TiltCard key={course.id} to={`/courses/${course.id}`} className="course-card">
                  <ProgressRing value={percent} size={72} stroke={8} label={`${course.title} progress`} />
                  <div>
                    <h3>{course.title}</h3>
                    <p className="muted small">{examLabel(course.exam_date)}</p>
                    <p className="muted small">
                      {course.completed_topics} of {course.topic_count} topics done
                    </p>
                  </div>
                </TiltCard>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}