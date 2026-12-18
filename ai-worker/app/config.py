from pathlib import Path
from typing import Literal

import boto3
from pydantic import Field, SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=Path(__file__).resolve().parents[1] / ".env",
        env_file_encoding="utf-8-sig",
        hide_input_in_errors=True,
    )

    host: str = "127.0.0.1"
    port: int = Field(default=8000, ge=1, le=65535)
    app_mode: Literal["local", "aws"] = "local"
    aws_region: Literal["ap-southeast-2"] = "ap-southeast-2"
    aws_default_region: Literal["ap-southeast-2"] = "ap-southeast-2"
    bedrock_model_id: Literal["amazon.nova-lite-v1:0"] = "amazon.nova-lite-v1:0"
    story_image_key: SecretStr | None = None
    story_image_model: str = "gpt-image-1.5"
    transcribe_language: Literal["hi-IN", "en-IN"] = "hi-IN"
    use_task_role: bool = False
    aws_profile: str = "andaaz-team"
    recipe_table: str = ""
    s3_bucket_name: str = ""
    worker_token: SecretStr | None = None

    def aws_session(self):
        return boto3.Session(profile_name=None if self.use_task_role else self.aws_profile, region_name=self.aws_region)

    @model_validator(mode="after")
    def check_cloud_settings(self):
        if self.app_mode == "aws":
            if self.host != "127.0.0.1":
                raise ValueError("AWS development mode requires loopback")
            if not self.s3_bucket_name or not self.aws_profile or not self.aws_region:
                raise ValueError("Set S3_BUCKET_NAME, AWS_REGION and AWS_PROFILE")
            if not self.worker_token or len(self.worker_token.get_secret_value()) < 32:
                raise ValueError("Use npm run dev:aws to set a private worker token")
        return self
