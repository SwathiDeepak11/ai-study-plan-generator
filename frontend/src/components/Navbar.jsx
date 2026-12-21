import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import NotificationBell from "./NotificationBell";
import ThemeToggle from "./ThemeToggle";

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <NavLink to="/" className="brand">
          StudyPlan AI
        </NavLink>
        <nav className="nav-links" aria-label="Main">
          <NavLink to="/" end>
            Dashboard
          </NavLink>
          <NavLink to="/courses">Courses</NavLink>
          <NavLink to="/study">Study</NavLink>
          <NavLink to="/progress">Progress</NavLink>
          <NavLink to="/calendar">Calendar</NavLink>
          <NotificationBell />
          <ThemeToggle />
          <span className="muted small">{user?.full_name}</span>
          <button className="btn btn-sm" onClick={handleLogout}>
            Log out
          </button>
        </nav>
      </div>
    </header>
  );
}