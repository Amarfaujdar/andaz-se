from secrets import compare_digest
from typing import Literal

from botocore.exceptions import BotoCoreError, ClientError, NoCredentialsError
from fastapi import APIRouter, Header, HTTPException

from app.schemas.transcription import Job, JobResult, Transcript, RecipeDraft
from app.services.recipe import draft_recipe
from app.vision.actions import VisualRequest, analyse
from app.vision.captions import CaptionQueue


def job_routes(settings, service, captions: CaptionQueue | None = None):
    router = APIRouter(prefix="/internal")
    caption_queue = captions or CaptionQueue()

    def authenticate(authorization):
        expected = "Bearer " + settings.worker_token.get_secret_value()
        if not compare_digest(authorization.encode(), expected.encode()):
            raise HTTPException(401, "WORKER_AUTH")

    @router.get("/access")
    def access(authorization: str = Header(default="")):
        authenticate(authorization)
        try:
            service.check_access()
            return {"readProbe": "accepted", "bucket": settings.s3_bucket_name,
                    "region": settings.aws_region}
        except ClientError as error:
            if "service control policy" in error.response["Error"].get("Message", "").lower():
                raise HTTPException(403, "TRANSCRIBE_POLICY") from None
            raise HTTPException(403, "AWS_ACCESS") from None
        except BotoCoreError:
            raise HTTPException(503, "AWS_UNAVAILABLE") from None

    @router.post("/transcribe/{action}", response_model_exclude_none=True)
    def transcribe(action: Literal["start", "poll", "delete"], job: Job,
                   authorization: str = Header(default="")) -> JobResult:
        authenticate(authorization)
        if job.bucket != settings.s3_bucket_name or job.region != settings.aws_region:
            raise HTTPException(409, "WORKER_CONFIG")
        try:
            if action == "start":
                return service.start(job)
            if action == "delete":
                return service.delete(job)
            return service.poll(job)
        except ClientError as error:
            code = error.response["Error"]["Code"]
            if error.operation_name == "DeleteTranscriptionJob" and code in {"AccessDenied", "AccessDeniedException"}:
                raise HTTPException(403, "TRANSCRIBE_DELETE_DENIED") from None
            if code in {"AccessDenied", "AccessDeniedException", "InvalidClientTokenId",
                        "ExpiredToken", "UnrecognizedClientException"}:
                raise HTTPException(403, "AWS_ACCESS") from None
            if code in {"BadRequestException", "ValidationException"}:
                raise HTTPException(422, "AWS_REJECTED") from None
            raise HTTPException(503, "AWS_UNAVAILABLE") from None
        except NoCredentialsError:
            raise HTTPException(403, "AWS_ACCESS") from None
        except BotoCoreError:
            raise HTTPException(503, "AWS_UNAVAILABLE") from None
        except (KeyError, ValueError, IndexError, TypeError, AttributeError):
            raise HTTPException(422, "INVALID_TRANSCRIPT") from None

    @router.post("/captions/{action}", response_model_exclude_none=True)
    def extract_captions(action: Literal["start", "poll"], job: Job,
                         authorization: str = Header(default="")) -> JobResult:
        authenticate(authorization)
        if job.bucket != settings.s3_bucket_name or job.region != settings.aws_region:
            raise HTTPException(409, "WORKER_CONFIG")
        try:
            return caption_queue.poll(service.s3, job)
        except ClientError as error:
            code = error.response["Error"]["Code"]
            if code in {"AccessDenied", "AccessDeniedException", "InvalidClientTokenId",
                        "ExpiredToken", "UnrecognizedClientException"}:
                raise HTTPException(403, "AWS_ACCESS") from None
            if code in {"NoSuchKey", "404"}:
                raise HTTPException(404, "MISSING_OBJECT") from None
            raise HTTPException(503, "AWS_UNAVAILABLE") from None
        except NoCredentialsError:
            raise HTTPException(403, "AWS_ACCESS") from None
        except BotoCoreError:
            raise HTTPException(503, "AWS_UNAVAILABLE") from None
        except ValueError:
            raise HTTPException(422, "INVALID_MEDIA") from None

    @router.post("/visual")
    def visual(request: VisualRequest, authorization: str = Header(default="")):
        authenticate(authorization)
        if request.job.bucket != settings.s3_bucket_name or request.job.region != settings.aws_region:
            raise HTTPException(409, "WORKER_CONFIG")
        try:
            return analyse(settings, service.s3, request)
        except ClientError as error:
            if error.operation_name != "Converse":
                raise HTTPException(409, "MISSING_OBJECT" if error.response["Error"]["Code"] in
                                    {"NoSuchKey", "404"} else "AWS_ACCESS") from None
            raise HTTPException(409, "BEDROCK_" + error.response["Error"]["Code"]) from None
        except BotoCoreError:
            raise HTTPException(503, "BEDROCK_UNAVAILABLE") from None
        except (KeyError, ValueError, IndexError, TypeError, AttributeError):
            raise HTTPException(422, "INVALID_VISUAL") from None

    @router.post("/recipe")
    def recipe(transcript: Transcript, authorization: str = Header(default="")) -> RecipeDraft:
        authenticate(authorization)
        try:
            return draft_recipe(settings, transcript)
        except ClientError as error:
            code = error.response["Error"]["Code"]
            if code in {"AccessDeniedException", "ValidationException", "ThrottlingException",
                        "ResourceNotFoundException", "ModelNotReadyException"}:
                raise HTTPException(409, "BEDROCK_" + code) from None
            raise HTTPException(503, "BEDROCK_UNAVAILABLE") from None
        except BotoCoreError:
            raise HTTPException(503, "BEDROCK_UNAVAILABLE") from None
        except (KeyError, ValueError, IndexError, TypeError, AttributeError):
            raise HTTPException(422, "INVALID_RECIPE") from None

    return router
