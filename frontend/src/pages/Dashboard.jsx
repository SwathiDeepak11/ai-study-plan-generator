import { useAuth } from "../context/AuthContext";

export default function Dashboard() {
  const { user } = useAuth();

  return (
    <div className="stack">
      <h1>Hello, {user?.full_name?.split(" ")[0]}</h1>
      <div className="card">
        <h2>Your account is ready</h2>
        <p className="muted">You are logged in as {user?.email}. Courses and study plans come next.</p>
      </div>
    </div>
  );
}