import axios from "axios";

// One shared Axios instance. Every page will use it to talk to the backend.
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:8000",
});

export default api;