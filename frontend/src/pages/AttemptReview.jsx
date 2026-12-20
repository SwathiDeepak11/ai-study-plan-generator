import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api, { errorMessage } from "../api/axios";
import Alert from "../components/Alert";
import Loader from "../components/Loader";
import QuizResults from "../components/QuizResults";

export default function AttemptReview() {
  const { attemptId } = useParams();
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get(`/api/attempts/${attemptId}`)
      .then((response) => setResult(response.data))
      .catch((err) => setError(errorMessage(err)));
  }, [attemptId]);

  if (error) return <Alert>{error}</Alert>;
  if (!result) return <Loader label="Loading your answers..." />;

  return (
    <div className="stack">
      <Link to={`/courses/${result.course_id}/quizzes`} className="small">
        Back to quizzes
      </Link>
      <h1>{result.quiz_title}</h1>
      <p className="muted">Taken on {new Date(`${result.taken_at}Z`).toLocaleString()}</p>
      <QuizResults result={result} />
    </div>
  );
}