import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <div className="auth-wrap">
      <div className="card auth-card empty">
        <h1>Page not found</h1>
        <p className="muted">This address does not exist.</p>
        <Link className="btn btn-primary" to="/">
          Go to the dashboard
        </Link>
      </div>
    </div>
  );
}