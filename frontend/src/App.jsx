import { Route, Routes } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute";
import CourseDetail from "./pages/CourseDetail";
import Courses from "./pages/Courses";
import Dashboard from "./pages/Dashboard";
import Login from "./pages/Login";
import NewCourse from "./pages/NewCourse";
import NotFound from "./pages/NotFound";
import Register from "./pages/Register";
import StudyPlan from "./pages/StudyPlan";
import Assistant from "./pages/Assistant";
import AiTools from "./pages/AiTools";
import Calendar from "./pages/Calendar";
import Notifications from "./pages/Notifications";
import AttemptReview from "./pages/AttemptReview";
import QuizTake from "./pages/QuizTake";
import Quizzes from "./pages/Quizzes";
import Flashcards from "./pages/Flashcards";
import Progress from "./pages/Progress";
import StudySession from "./pages/StudySession";

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route element={<ProtectedRoute />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/courses" element={<Courses />} />
        <Route path="/courses/new" element={<NewCourse />} />
        <Route path="/courses/:id" element={<CourseDetail />} />
        <Route path="/courses/:id/plan" element={<StudyPlan />} />
        <Route path="/courses/:id/assistant" element={<Assistant />} />
        <Route path="/courses/:id/ai" element={<AiTools />} />
        <Route path="/calendar" element={<Calendar />} />
        <Route path="/notifications" element={<Notifications />} />
        <Route path="/courses/:id/quizzes" element={<Quizzes />} />
        <Route path="/quizzes/:quizId" element={<QuizTake />} />
        <Route path="/attempts/:attemptId" element={<AttemptReview />} />
        <Route path="/courses/:id/flashcards" element={<Flashcards />} />
        <Route path="/study" element={<StudySession />} />
        <Route path="/progress" element={<Progress />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}