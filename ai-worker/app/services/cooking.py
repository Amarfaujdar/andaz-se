from time import time
from uuid import uuid4
from typing import Literal
from botocore.exceptions import ClientError
from fastapi import Header, HTTPException
from pydantic import Field
from app.schemas.recipe import Contract, Recipe, Visibility


class Upload(Contract):
    recipeId: str = Field(pattern="^[a-f0-9-]{36}$")
    owner: str = Field(pattern="^[a-f0-9]{32}$")
    visibility: Visibility


class Sync(Contract):
    owner: str = Field(pattern="^[a-f0-9]{32}$")
    action: Literal["read", "start", "move", "stop", "next", "previous", "reset"]
    recipeId: str = Field(default="", max_length=64)
    stepCount: int = Field(default=0, ge=0, le=100)
    currentStep: int | None = None
    version: str = ""
    requestId: str = Field(default="", max_length=256)


def sync(table, command: Sync):
    key = {"pk": "echo#" + command.owner}
    now = int(time())
    item = table.get_item(Key=key, ConsistentRead=True).get("Item", {})
    if item.get("expiresAt", 0) <= now:
        item = {}
    if command.action == "read":
        return item
    if command.action == "start":
        if not command.recipeId or not command.stepCount:
            raise HTTPException(422)
        item = {**key, "recipeId": command.recipeId, "stepCount": command.stepCount,
                "currentStep": command.currentStep, "requests": []}
        condition = {}
    else:
        if not item or item["recipeId"] != command.recipeId:
            raise HTTPException(409)
        if command.requestId and command.requestId in item["requests"]:
            return item
        if command.version != item["version"]:
            raise HTTPException(409)
        condition = {"ConditionExpression": "#v = :v", "ExpressionAttributeNames": {"#v": "version"},
                     "ExpressionAttributeValues": {":v": command.version}}
        current = int(item["currentStep"])
        item["currentStep"] = {
            "move": command.currentStep, "next": min(current+1, item["stepCount"]),
            "previous": max(current-1, 1), "reset": 1, "stop": current
        }[command.action]
    if not item["currentStep"] or not 1 <= item["currentStep"] <= item["stepCount"]:
        raise HTTPException(422)
    if command.requestId:
        item["requests"] = (item["requests"] + [command.requestId])[-32:]
    item.update(version=uuid4().hex, expiresAt=now+7200)
    try:
        if command.action == "stop":
            table.delete_item(Key=key, **condition)
            return {}
        table.put_item(Item=item, **condition)
    except ClientError as exc:
        if exc.response["Error"]["Code"] == "ConditionalCheckFailedException":
            raise HTTPException(409) from None
        raise
    return item


def cooking_routes(router, settings, authenticate):
    def table(auth):
        authenticate(auth)
        if not settings.recipe_table:
            raise HTTPException(503, "RECIPE_TABLE unavailable")
        return settings.aws_session().resource("dynamodb").Table(settings.recipe_table)

    @router.put("/uploads/{job_id}")
    def reserve(job_id: str, upload: Upload, authorization: str = Header(default="")):
        table(authorization).put_item(Item={"pk":"upload#" + job_id, **upload.model_dump(),
                                              "expiresAt":int(time()) + 86400})
        return {}

    @router.delete("/uploads/{job_id}")
    def discard(job_id: str, authorization: str = Header(default="")):
        table(authorization).delete_item(Key={"pk":"upload#" + job_id})
        return {}

    @router.put("/recipes/{recipe_id}", response_model=Recipe)
    def store(recipe_id: str, recipe: Recipe, authorization: str = Header(default="")):
        db = table(authorization)
        if recipe_id != recipe.recipeId:
            raise HTTPException(422)
        db.put_item(Item={"pk": "recipe#" + recipe_id, "recipe": recipe.model_dump()})
        return recipe

    @router.get("/recipes/{recipe_id}", response_model=Recipe)
    def load(recipe_id: str, authorization: str = Header(default="")):
        item = table(authorization).get_item(Key={"pk":"recipe#" + recipe_id}, ConsistentRead=True)
        if "Item" not in item:
            raise HTTPException(404)
        # DynamoDB returns Decimal for all numbers.
        import json
        return Recipe.model_validate_json(json.dumps(item["Item"]["recipe"], default=int))

    @router.delete("/recipes/{recipe_id}")
    def remove(recipe_id: str, authorization: str = Header(default="")):
        table(authorization).delete_item(Key={"pk":"recipe#" + recipe_id})
        return {}

    @router.post("/echo")
    def echo(command: Sync, authorization: str = Header(default="")):
        state = sync(table(authorization), command)
        return {k:state[k] for k in ("currentStep", "recipeId", "version") if k in state}
