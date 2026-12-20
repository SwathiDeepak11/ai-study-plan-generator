from datetime import datetime, time, timedelta, timezone


def _escape(text: str) -> str:
    return text.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,").replace("\r", "").replace("\n", "\\n")


def _fold(line: str) -> str:
    """Calendar files may not have lines longer than 75 bytes, so long lines are split."""
    if len(line.encode("utf-8")) <= 75:
        return line
    parts, current = [], ""
    for char in line:
        limit = 75 if not parts else 74
        if len((current + char).encode("utf-8")) > limit:
            parts.append(current)
            current = char
        else:
            current += char
    parts.append(current)
    return "\r\n ".join(parts)


def _calendar(name: str, events: list[list[str]]) -> str:
    lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//AI Study Plan Generator//EN", "CALSCALE:GREGORIAN", f"X-WR-CALNAME:{_escape(name)}"]
    for event in events:
        lines += ["BEGIN:VEVENT", *event, "END:VEVENT"]
    lines.append("END:VCALENDAR")
    return "\r\n".join(_fold(line) for line in lines) + "\r\n"


def _stamp() -> str:
    return datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")


def build_plan_calendar(course_title: str, days, start_at: time) -> str:
    """One event per study day, starting at `start_at` in the viewer's own time zone."""
    events = []
    for day in days:
        if not day.items:
            continue
        total = sum(item.minutes for item in day.items)
        start = datetime.combine(day.study_date, start_at)
        end = start + timedelta(minutes=total)
        lines = [f"- {item.topic.title} ({item.minutes} min{', revision' if item.kind == 'revision' else ''})" for item in day.items]
        events.append(
            [
                f"UID:plan-day-{day.id}@studyplan.local",
                f"DTSTAMP:{_stamp()}",
                f"DTSTART:{start:%Y%m%dT%H%M%S}",
                f"DTEND:{end:%Y%m%dT%H%M%S}",
                f"SUMMARY:{_escape(f'Study: {course_title} ({total} min)')}",
                f"DESCRIPTION:{_escape(chr(10).join(lines))}",
            ]
        )
    return _calendar(f"Study plan: {course_title}", events)


def build_sessions_calendar(sessions) -> str:
    """One event per finished study session (times are in UTC, so every calendar shows them correctly)."""
    events = []
    for session in sessions:
        topic = f" - {session.topic.title}" if session.topic else ""
        events.append(
            [
                f"UID:session-{session.id}@studyplan.local",
                f"DTSTAMP:{_stamp()}",
                f"DTSTART:{session.started_at:%Y%m%dT%H%M%SZ}",
                f"DTEND:{session.ended_at:%Y%m%dT%H%M%SZ}",
                f"SUMMARY:{_escape(f'Studied: {session.course.title}{topic}')}",
                f"DESCRIPTION:{_escape(session.notes or '')}",
            ]
        )
    return _calendar("My study sessions", events)