
import os
import json
import base64
import logging
from io import BytesIO
from pathlib import Path

from fastapi import FastAPI, HTTPException, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
from openai import OpenAI
from PIL import Image, ImageOps, UnidentifiedImageError
from pydantic import BaseModel, Field

from material_engine import identify_material
from next_life_engine import recommend_next_life


# --------------------------------------------------
# CONFIGURATION
# --------------------------------------------------

load_dotenv(Path(__file__).with_name(".env"))

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("matryvex")

AI_MODEL = os.getenv("OPENAI_MODEL", "gpt-4o-mini")

MAX_IMAGE_SIZE = 8 * 1024 * 1024
MAX_IMAGE_PIXELS = 20_000_000

SUPPORTED_MATERIALS = [
    "Sugarcane Bagasse",
    "Rice Straw",
    "Wheat Straw",
    "Coconut Husk",
    "Banana Pseudostem",
    "Groundnut Shell",
    "Corn Cob",
    "Coffee Husk",
]

DEFAULT_ORIGINS = (
    "http://localhost:5173,"
    "http://127.0.0.1:5173,"
    "http://localhost:4173,"
    "http://127.0.0.1:4173"
)

ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "MATRYVEX_ALLOWED_ORIGINS",
        DEFAULT_ORIGINS
    ).split(",")
    if origin.strip()
]


# --------------------------------------------------
# FASTAPI APPLICATION
# --------------------------------------------------

app = FastAPI(
    title="MATRYVEX API",
    description="Agricultural Waste Intelligence Platform",
    version="1.2.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", "Authorization"],
)


# --------------------------------------------------
# OPENAI CLIENT
# --------------------------------------------------

def ai_is_configured():
    api_key = os.getenv("OPENAI_API_KEY", "").strip()

    return bool(
        api_key
        and api_key != "your_api_key_goes_here"
    )


def get_ai_client():
    api_key = os.getenv("OPENAI_API_KEY", "").strip()

    if not api_key or api_key == "your_api_key_goes_here":
        raise HTTPException(
            status_code=503,
            detail="Online AI is not configured. Configure the backend API key."
        )

    return OpenAI(
        api_key=api_key,
        timeout=45.0,
        max_retries=1,
    )


# --------------------------------------------------
# HOME ROUTE
# --------------------------------------------------

@app.get("/")
def home():
    return {
        "project": "MATRYVEX",
        "message": "Agricultural Waste Intelligence API is running!",
        "status": "SUCCESS",
        "version": app.version,
    }


# --------------------------------------------------
# MATERIAL INFORMATION
# --------------------------------------------------

@app.get("/api/materials/{material_name}")
def get_material_information(material_name: str):

    result = identify_material(material_name)

    if not result["success"]:
        raise HTTPException(
            status_code=404,
            detail="Agricultural material not found.",
        )

    return result


# --------------------------------------------------
# NEXT-LIFE ENGINE
# --------------------------------------------------

@app.get("/api/materials/{material_name}/next-life")
def get_next_life(material_name: str):

    result = recommend_next_life(material_name)

    if not result["success"]:
        raise HTTPException(
            status_code=404,
            detail=result["message"],
        )

    return result


# --------------------------------------------------
# IMAGE PREPARATION
# --------------------------------------------------

def prepare_image(image_bytes: bytes):

    try:
        with Image.open(BytesIO(image_bytes)) as image:

            if image.format not in ("JPEG", "PNG", "WEBP"):
                raise HTTPException(
                    status_code=415,
                    detail="Please upload a JPG, PNG or WEBP image.",
                )

            if image.width * image.height > MAX_IMAGE_PIXELS:
                raise HTTPException(
                    status_code=413,
                    detail="Image dimensions are too large.",
                )

            image.load()

            image = ImageOps.exif_transpose(image)
            image = image.convert("RGB")

            output = BytesIO()
            image.save(output, format="JPEG", quality=85)

            encoded = base64.b64encode(
                output.getvalue()
            ).decode("utf-8")

            return f"data:image/jpeg;base64,{encoded}"

    except HTTPException:
        raise

    except (
        UnidentifiedImageError,
        OSError,
        Image.DecompressionBombError,
        Image.DecompressionBombWarning,
    ):
        raise HTTPException(
            status_code=400,
            detail="The uploaded image could not be read.",
        )


# --------------------------------------------------
# AI IMAGE SCANNER
# --------------------------------------------------

@app.post("/api/scanner/identify")
async def identify_material_from_image(
    file: UploadFile = File(...),
):

    try:
        if (
            not file.content_type
            or not file.content_type.startswith("image/")
        ):
            raise HTTPException(
                status_code=415,
                detail="Please upload a valid image.",
            )

        image_bytes = await file.read(MAX_IMAGE_SIZE + 1)

        if not image_bytes:
            raise HTTPException(
                status_code=400,
                detail="No image was uploaded.",
            )

        if len(image_bytes) > MAX_IMAGE_SIZE:
            raise HTTPException(
                status_code=413,
                detail="Image must be smaller than 8 MB.",
            )

        image_data_url = prepare_image(image_bytes)

    finally:
        await file.close()

    client = get_ai_client()

    instructions = f"""
You are the MATRYVEX agricultural waste image identification system.

Identify the main agricultural residue visible in the photograph.

Select ONLY one exact material name from this list:
{json.dumps(SUPPORTED_MATERIALS)}

If the photograph does not clearly show one of these materials,
return null for material.

Do not guess when the image is unclear.
Do not identify materials from unrelated background objects.

Return a JSON object with exactly these fields:

{{
    "material": "exact material name or null",
    "confidence": 0.0,
    "reason": "short explanation"
}}

Confidence is an approximate AI estimate, not a scientifically
calibrated probability. Never claim laboratory verification.
"""

    try:
        response = client.responses.create(
            model=AI_MODEL,
            instructions=instructions,
            input=[
                {
                    "role": "user",
                    "content": [
                        {
                            "type": "input_text",
                            "text": "Identify the agricultural residue in this image.",
                        },
                        {
                            "type": "input_image",
                            "image_url": image_data_url,
                            "detail": "low",
                        },
                    ],
                }
            ],
            text={
                "format": {
                    "type": "json_object",
                }
            },
            max_output_tokens=400,
        )

        raw_answer = (response.output_text or "").strip()

        if not raw_answer:
            raise ValueError("Empty AI response")

        identification = json.loads(raw_answer)

        if not isinstance(identification, dict):
            raise ValueError("Invalid AI response structure")

        material_name = identification.get("material")
        reason = str(identification.get("reason", ""))[:500]

        try:
            confidence = float(
                identification.get("confidence", 0)
            )
        except (TypeError, ValueError):
            confidence = 0.0

        confidence = max(0.0, min(1.0, confidence))

        if material_name not in SUPPORTED_MATERIALS:
            return {
                "success": False,
                "status": "review_required",
                "message": (
                    "The material could not be identified reliably. "
                    "Please select it manually."
                ),
                "reason": reason,
            }

        if confidence < 0.55:
            return {
                "success": False,
                "status": "review_required",
                "message": (
                    "The identification is uncertain. "
                    "Please confirm the material manually."
                ),
                "suggested_material": material_name,
                "confidence": confidence,
                "reason": reason,
            }

        next_life = recommend_next_life(material_name)

        if not next_life["success"]:
            raise HTTPException(
                status_code=500,
                detail="Material recommendations could not be retrieved.",
            )

        return {
            "success": True,
            "status": "identified",
            "material": material_name,
            "confidence": confidence,
            "confidence_note": "AI estimate, not a calibrated probability.",
            "reason": reason,
            "properties": next_life["properties"],
            "recommendations": next_life["recommendations"],
            "total_options": next_life["total_options"],
        }

    except HTTPException:
        raise

    except (json.JSONDecodeError, TypeError, ValueError):
        logger.exception("Invalid AI image identification response")

        raise HTTPException(
            status_code=502,
            detail="AI returned an unreadable identification result.",
        )

    except Exception:
        logger.exception("Image recognition failed")

        raise HTTPException(
            status_code=502,
            detail="Image recognition failed. Check AI configuration and connection.",
        )


# --------------------------------------------------
# ONLINE AI ASSISTANT
# --------------------------------------------------

class AssistantRequest(BaseModel):
    question: str = Field(min_length=1, max_length=4000)
    language: str = Field(default="English", min_length=1, max_length=50)


def get_matryvex_knowledge():

    from material_database import AGRICULTURAL_MATERIALS

    return "\n\n".join(
        f"Material: {name}\n"
        f"Properties: {properties}\n"
        f"Possible applications: {applications}"
        for name, properties, applications in AGRICULTURAL_MATERIALS
    )


# --------------------------------------------------
# ASSISTANT STATUS
# --------------------------------------------------

@app.get("/api/assistant/status")
def assistant_status():

    return {
        "service": "MATRYVEX AI Assistant",
        "configured": ai_is_configured(),
        "model": AI_MODEL,
    }


# --------------------------------------------------
# ASSISTANT CHAT
# --------------------------------------------------

@app.post("/api/assistant/chat")
def assistant_chat(request: AssistantRequest):

    question = request.question.strip()
    language = request.language.strip() or "English"

    if not question:
        raise HTTPException(
            status_code=422,
            detail="Please enter a question.",
        )

    try:
        client = get_ai_client()

        instructions = f"""
You are the MATRYVEX agricultural waste intelligence assistant.

Answer in this selected language: {language}.

Use this reference knowledge:
{get_matryvex_knowledge()}

Help farmers, researchers, students, entrepreneurs and industrial
professionals understand agricultural waste and possible applications.

Never invent scientific measurements, market prices, guaranteed profits
or government benefits.

Clearly identify estimates and uncertainty.
Give practical answers and admit when information is unavailable.
Use clear, helpful language appropriate to the user's question.
"""

        response = client.responses.create(
            model=AI_MODEL,
            instructions=instructions,
            input=question,
            max_output_tokens=1000,
        )

        answer = (response.output_text or "").strip()

        if not answer:
            raise HTTPException(
                status_code=502,
                detail="AI returned an empty answer.",
            )

        return {
            "success": True,
            "language": language,
            "answer": answer,
        }

    except HTTPException:
        raise

    except Exception:
        logger.exception("MATRYVEX assistant request failed")

        raise HTTPException(
            status_code=502,
            detail="AI request failed. Check API configuration and connection.",
        )
