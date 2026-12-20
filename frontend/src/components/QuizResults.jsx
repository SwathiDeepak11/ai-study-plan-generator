export default function QuizResults({ result }) {
  return (
    <div className="stack">
      <div className="card">
        <div className="score">
          {result.score} / {result.total}
        </div>
        <p className="muted" style={{ textAlign: "center" }}>
          {result.percent}% correct
        </p>
      </div>
      {result.results.map((item, number) => (
        <section key={item.question_id} className="card">
          <h3>
            {number + 1}. {item.question}
          </h3>
          {item.options.map((option, index) => {
            const isCorrect = index === item.correct_index;
            const isWrongChoice = index === item.selected_index && !isCorrect;
            return (
              <div key={index} className={`option ${isCorrect ? "correct" : ""} ${isWrongChoice ? "wrong" : ""}`}>
                <span>{option}</span>
                {isCorrect && <span className="badge badge-green">Correct answer</span>}
                {index === item.selected_index && <span className="badge">Your answer</span>}
              </div>
            );
          })}
          {item.selected_index === null && <p className="muted small">You did not answer this question.</p>}
          {item.explanation && <p className="muted small">{item.explanation}</p>}
        </section>
      ))}
    </div>
  );
}