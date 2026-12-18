"""Direct regional model client. Phase 2 transcription never invokes it."""
from contextlib import closing

from botocore.config import Config

from app.config import Settings


def converse(settings: Settings, messages: list, max_tokens: int = 512):
    if settings.app_mode != "aws":
        raise RuntimeError("Bedrock is disabled in local mode")
    if not 1 <= max_tokens <= 4096:
        raise ValueError("Invalid output token limit")

    session = settings.aws_session()
    visual = any("image" in block for message in messages for block in message["content"])
    network = Config(connect_timeout=10 if visual else 4, read_timeout=120 if visual else 60, retries={"total_max_attempts": 1})
    with closing(session.client("bedrock-runtime", config=network)) as client:
        # Settings validates the Sydney Region and exact base model ID. No profile fallback.
        return client.converse(
            modelId=settings.bedrock_model_id,
            messages=messages,
            inferenceConfig={"maxTokens": max_tokens, "temperature": 0},
        )
