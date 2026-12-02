from fastapi import APIRouter, status

from app.schemas.feedback import FeedbackRequest

router = APIRouter(tags=["feedback"])


@router.post("/feedback", status_code=status.HTTP_202_ACCEPTED)
async def submit_feedback(feedback: FeedbackRequest) -> dict[str, str]:
    # TODO(Backend API/DB): insert into public.feedback via Supabase.
    return {"status": "accepted"}
