"""
Supabase Storage helpers for resume files.

Container disk is ephemeral on Lambda — resume PDFs live in the private
bucket below instead. `resume_key` (stored on the `resumes` row) is the
object path within that bucket.
"""
import logging
import os

from app.dependencies.database import db_client

# Private bucket holding uploaded PDFs. "CareerAtlas" is the one in use (the "resumes"
# bucket exists but is empty); override per deploy if a project names it differently.
RESUME_BUCKET = os.getenv("RESUME_BUCKET", "CareerAtlas")

logger = logging.getLogger(__name__)


def upload_resume_file(object_path: str, data: bytes, content_type: str = "application/pdf") -> str:
    """Upload a resume file to the private bucket; return its object path."""
    db_client.storage.from_(RESUME_BUCKET).upload(
        path=object_path,
        file=data,
        file_options={"content-type": content_type, "upsert": "true"},
    )
    return object_path
