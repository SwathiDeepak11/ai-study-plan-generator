import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Loader from "./Loader";
import Navbar from "./Navbar";

export default function ProtectedRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <Loader label="Loading your account..." />;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;

  return (
    <>
      <Navbar />
      <main className="container page">
        <div key={location.pathname} className="page-enter">
          <Outlet />
        </div>
      </main>
    </>
  );
}