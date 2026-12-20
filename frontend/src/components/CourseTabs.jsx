import { NavLink } from "react-router-dom";

export default function CourseTabs({ courseId }) {
  return (
    <nav className="tabs" aria-label="Course sections">
      <NavLink to={`/courses/${courseId}`} end>
        Topics
      </NavLink>
      <NavLink to={`/courses/${courseId}/plan`}>Study plan</NavLink>
      <NavLink to={`/courses/${courseId}/flashcards`}>Flashcards</NavLink>
      <NavLink to={`/courses/${courseId}/quizzes`}>Quizzes</NavLink>
    </nav>
  );
}