import { useEffect, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import api from "../api/axios";

// Checks for reminders when you open a page and every 2 minutes.
export default function NotificationBell() {
  const [unread, setUnread] = useState(0);
  const location = useLocation();

  useEffect(() => {
    let alive = true;
    const check = () =>
      api
        .get("/api/notifications", { params: { tz_offset: -new Date().getTimezoneOffset() } })
        .then((response) => alive && setUnread(response.data.unread_count))
        .catch(() => {});
    check();
    const timer = setInterval(check, 120000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [location.pathname]);

  return (
    <NavLink to="/notifications" aria-label={`Reminders, ${unread} unread`}>
      Reminders
      {unread > 0 && <span className="count">{unread}</span>}
    </NavLink>
  );
}