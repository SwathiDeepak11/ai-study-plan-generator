from fastapi import HTTPException

from app.services import ai_service, prompts
from app.services.ai_service import _clean


def _dict(data) -> dict:
    if not isinstance(data, dict):
        raise HTTPException(502, "The AI answer had an unexpected shape. Please try again.")
    return data


def _items(value, limit: int = 8, size: int = 300) -> list[str]:
    if not isinstance(value, list):
        return []
    return [text for text in (_clean(item, size) for item in value) if text][:limit]


def _required(data: dict, key: str, size: int) -> str:
    text = _clean(data.get(key), size)
    if not text:
        raise HTTPException(502, "The AI answer was incomplete. Please try again.")
    return text


def explain_topic(context: str, level: str) -> dict:
    data = _dict(ai_service.generate_json(prompts.explain(context[:6000], level)))
    return {
        "explanation": _required(data, "explanation", 3000),
        "example": _clean(data.get("example"), 2000),
        "key_points": _items(data.get("key_points")),
    }


def summarize(context: str) -> dict:
    data = _dict(ai_service.generate_json(prompts.summary(context[:8000])))
    return {"summary": _required(data, "summary", 3000), "key_points": _items(data.get("key_points"))}


def practice_questions(context: str, count: int) -> list[dict]:
    data = _dict(ai_service.generate_json(prompts.practice(context[:8000], count)))
    questions = []
    for row in data.get("questions") or []:
        if isinstance(row, dict):
            question, answer = _clean(row.get("question"), 1000), _clean(row.get("model_answer"), 2000)
            if question and answer:
                questions.append({"question": question, "model_answer": answer})
    if not questions:
        raise HTTPException(422, "The AI could not write practice questions. Try again or choose another topic.")
    return questions[:count]


def evaluate_answer(question: str, model_answer: str, student_answer: str) -> dict:
    data = _dict(ai_service.generate_json(prompts.evaluate(question, model_answer, student_answer)))
    try:
        score = min(10, max(0, round(float(data.get("score")))))
    except (TypeError, ValueError):
        raise HTTPException(502, "The AI did not give a score. Please try again.")
    return {
        "score": score,
        "feedback": _required(data, "feedback", 2000),
        "missing_points": _items(data.get("missing_points")),
        "improved_answer": _clean(data.get("improved_answer"), 3000),
    }


def analyze_syllabus(context: str) -> dict:
    data = _dict(ai_service.generate_json(prompts.analysis(context[:8000])))
    return {
        "overview": _required(data, "overview", 2000),
        "key_concepts": _items(data.get("key_concepts")),
        "hardest_areas": _items(data.get("hardest_areas")),
        "study_tips": _items(data.get("study_tips")),
        "suggested_order": _items(data.get("suggested_order")),
    }


def revision_advice(facts: str) -> dict:
    data = _dict(ai_service.generate_json(prompts.advice(facts[:4000])))
    return {"advice": _required(data, "advice", 2000), "steps": _items(data.get("steps"), limit=6)}


def chat_reply(context: str, history: list[tuple[str, str]], message: str) -> str:
    data = _dict(ai_service.generate_json(prompts.chat(context[:6000], history, message)))
    return _required(data, "reply", 3000)