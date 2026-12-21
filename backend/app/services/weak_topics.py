def rank_weak_topics(topics, quiz_stats: dict, card_stats: dict, overdue: set, limit: int = 8) -> list[dict]:
    """Finds the topics a student struggles with. Plain Python, no AI.

    quiz_stats = {topic_id: (wrong answers, total answers)}
    card_stats = {topic_id: (missed reviews, total reviews)}
    overdue    = ids of topics with unfinished study from earlier days
    Every signal adds some weight to the score (a score of 1.0 means "definitely weak").
    """
    ranked = []
    for topic in topics:
        score, reasons = 0.0, []

        wrong, total = quiz_stats.get(topic.id, (0, 0))
        if total:
            score += 0.5 * wrong / total
            if wrong:
                reasons.append(f"{wrong} of {total} quiz answers were wrong")

        missed, seen = card_stats.get(topic.id, (0, 0))
        if seen:
            score += 0.3 * missed / seen
            if missed:
                reasons.append(f"{missed} of {seen} flashcard reviews were missed")

        if topic.id in overdue:
            score += 0.15
            reasons.append("study for this topic is overdue")

        if not topic.is_completed and topic.difficulty >= 4:
            score += 0.1 * (topic.difficulty - 1) / 4
            reasons.append(f"a hard topic (difficulty {topic.difficulty}/5) that is not finished")

        if score >= 0.1 and reasons:
            ranked.append(
                {
                    "topic_id": topic.id,
                    "title": topic.title,
                    "unit_name": topic.unit_name,
                    "score_percent": round(min(1.0, score) * 100),
                    "reasons": reasons,
                }
            )
    ranked.sort(key=lambda row: -row["score_percent"])
    return ranked[:limit]