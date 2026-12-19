import math
from datetime import date, timedelta

MIN_CHUNK = 15


def build_schedule(topics: list[dict], start: date, exam: date, daily_minutes: int):
    """topics: [{"id", "minutes", "difficulty"}] in study order.
    Returns (days, compressed, dropped)."""
    total_days = (exam - start).days
    if total_days < 1:
        raise ValueError("The exam date must be at least one day after the start date.")

    # About 15% of the last days are kept for revision (only when there are 5 or more days).
    revision_days = 0 if total_days < 5 else max(1, round(total_days * 0.15))
    learn_days = total_days - revision_days

    days = [{"date": start + timedelta(days=i), "items": [], "used": 0} for i in range(total_days)]

    capacity = learn_days * daily_minutes
    total = sum(topic["minutes"] for topic in topics)
    scale = min(1.0, capacity / total) if total else 1.0
    compressed = scale < 1.0

    scaled = [(topic["id"], max(10, round(topic["minutes"] * scale))) for topic in topics]
    scaled_total = sum(minutes for _, minutes in scaled)
    budget = min(daily_minutes, max(20, math.ceil(scaled_total / learn_days * 1.1)))

    index, remaining, dropped = 0, budget, 0
    for topic_id, minutes in scaled:
        while minutes > 0:
            if index >= total_days:
                dropped += 1
                break
            if remaining < MIN_CHUNK and minutes > remaining:
                index, remaining = index + 1, budget
                continue
            chunk = min(minutes, remaining)
            days[index]["items"].append({"topic_id": topic_id, "minutes": chunk, "kind": "study"})
            days[index]["used"] += chunk
            minutes -= chunk
            remaining -= chunk
            if remaining <= 0:
                index, remaining = index + 1, budget

    if revision_days and topics:
        ordered = sorted(topics, key=lambda topic: -topic["difficulty"])
        slots = [(topic["id"], min(40, max(10, round(topic["minutes"] * 0.3)))) for topic in ordered]
        pointer = 0
        for day in days[learn_days:]:
            left = daily_minutes - day["used"]
            added = 0
            while added < len(slots) and left >= slots[pointer % len(slots)][1]:
                topic_id, minutes = slots[pointer % len(slots)]
                day["items"].append({"topic_id": topic_id, "minutes": minutes, "kind": "revision"})
                day["used"] += minutes
                left -= minutes
                pointer += 1
                added += 1

    for day in days:
        del day["used"]
    return days, compressed, dropped