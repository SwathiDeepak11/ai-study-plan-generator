import { useRef } from "react";
import { Link } from "react-router-dom";

// A card that tilts in 3D towards your mouse. It stays flat for people who prefer less motion.
export default function TiltCard({ to, children, className = "" }) {
  const ref = useRef(null);

  const move = (event) => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const box = ref.current.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width - 0.5;
    const y = (event.clientY - box.top) / box.height - 0.5;
    ref.current.style.transform = `perspective(900px) rotateX(${(-y * 8).toFixed(2)}deg) rotateY(${(x * 8).toFixed(2)}deg) translateY(-4px)`;
  };

  const reset = () => {
    ref.current.style.transform = "";
  };

  return (
    <Link ref={ref} to={to} className={`card tilt ${className}`} onMouseMove={move} onMouseLeave={reset}>
      {children}
    </Link>
  );
}