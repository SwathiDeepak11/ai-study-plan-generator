import { useTheme } from "../context/ThemeContext";

export default function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const dark = theme === "dark";
  return (
    <button className="btn btn-sm" onClick={toggle} aria-pressed={dark} aria-label="Dark mode">
      {dark ? "Light mode" : "Dark mode"}
    </button>
  );
}