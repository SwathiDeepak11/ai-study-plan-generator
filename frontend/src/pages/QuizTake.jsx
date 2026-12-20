import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api, { errorMessage } from "../api/axios";
import Alert from "../components/Alert";
import Loader from "../components/Loader";
import QuizResults from "../components/QuizResults";

export default function QuizTake() {
  const { quizId } = useParams();
  const [quiz, setQuiz] = useState(null);
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get(`/api/quizzes/${quizId}`)
      .then((response) => setQuiz(response.data))
      .catch((err) => setError(errorMessage(err)));
  }, [quizId]);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const body = Object.entries(answers).map(([question_id, selected_index]) => ({
        question_id: Number(question_id),
        selected_index,
      }));
      const { data } = await api.post(`/api/quizzes/${quizId}/submit`, { answers: body });
      setResult(data);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (!quiz && !error) return <Loader label="Loading quiz..." />;
  if (!quiz) return <Alert>{error}</Alert>;

  const answered = Object.keys(answers).length;

  return (
    <div className="stack">
      <Link to={`/courses/${quiz.course_id}/quizzes`} className="small">
        Back to quizzes
      </Link>
      <h1>{quiz.title}</h1>
      <Alert>{error}</Alert>

      {result ? (
        <>
          <QuizResults result={result} />
          <div className="row">
            <button
              className="btn btn-primary"
              onClick={() => {
                setResult(null);
                setAnswers({});
              }}
            >
              Retake this quiz
            </button>
            <Link className="btn" to={`/courses/${quiz.course_id}/quizzes`}>
              All quizzes
            </Link>
          </div>
        </>
      ) : (
        <form className="stack" onSubmit={submit}>
          {quiz.questions.map((question, number) => (
            <fieldset key={question.id} className="card" style={{ margin: 0 }}>
              <legend>
                <strong>
                  {number + 1}. {question.question}
                </strong>
              </legend>
              {question.options.map((option, index) => (
                <label key={index} className="option">
                  <input
                    type="radio"
                    name={`q-${question.id}`}
                    checked={answers[question.id] === index}
                    onChange={() => setAnswers({ ...answers, [question.id]: index })}
                  />
                  <span>{option}</span>
                </label>
              ))}
            </fieldset>
          ))}
          <p className="muted small">
            {answered} of {quiz.questions.length} answered
          </p>
          <div>
            <button className="btn btn-primary" disabled={busy || answered === 0}>
              {busy ? "Checking..." : "Submit answers"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}