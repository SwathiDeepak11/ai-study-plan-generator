import os
import sys

import httpx
from dotenv import load_dotenv

load_dotenv()
key = os.getenv("GEMINI_API_KEY", "").strip()
if not key:
    sys.exit("GEMINI_API_KEY is empty. Add it to backend/.env first.")

response = httpx.get(
    "https://generativelanguage.googleapis.com/v1beta/models",
    params={"pageSize": 200},
    headers={"x-goog-api-key": key},
    timeout=30,
)
if response.status_code != 200:
    sys.exit(f"Google answered {response.status_code}: {response.text[:300]}")

print("Models you can put in GEMINI_MODEL (names with 'flash' are fast and cheap):\n")
for model in response.json().get("models", []):
    if "generateContent" in model.get("supportedGenerationMethods", []):
        print(f"  {model['name'].removeprefix('models/'):45} {model.get('displayName', '')}")