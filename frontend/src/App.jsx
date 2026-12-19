import { useEffect, useState } from "react";
import api from "./api/axios";

function App() {
  const [status, setStatus] = useState("loading");
  const [message, setMessage] = useState("");

  useEffect(() => {
    api
      .get("/api/health")
      .then((response) => {
        setStatus("ok");
        setMessage(response.data.message);
      })
      .catch(() => {
        setStatus("error");
        setMessage("Could not reach the backend. Is it running on port 8000?");
      });
  }, []);

  const colors = { loading: "#F59E0B", ok: "#22C55E", error: "#EF4444" };

  return (
    <div style={{ textAlign: "center", padding: "2rem" }}>
      <h1
        style={{
          fontSize: "2.2rem",
          background: "linear-gradient(135deg, #7C3AED, #EC4899, #06B6D4)",
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
        }}
      >
        AI-Powered Syllabus-to-Study-Plan Generator
      </h1>
      <p>Phase 0 setup check</p>
      <div
        style={{
          display: "inline-block",
          marginTop: "1rem",
          padding: "1rem 1.5rem",
          borderRadius: "16px",
          border: `2px solid ${colors[status]}`,
          boxShadow: `0 8px 24px ${colors[status]}55`,
        }}
      >
        {status === "loading" ? "Checking backend..." : message}
      </div>
    </div>
  );
}

export default App;