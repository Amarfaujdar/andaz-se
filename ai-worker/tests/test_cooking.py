from copy import deepcopy
from pathlib import Path
from types import SimpleNamespace
from fastapi import APIRouter, FastAPI, HTTPException
from fastapi.testclient import TestClient
import pytest

from app.schemas.recipe import Recipe
from app.services.cooking import cooking_routes, sync, Sync


class Table:
    def __init__(self):
        self.rows = {}

    def get_item(self, Key, ConsistentRead):
        assert ConsistentRead
        return {"Item":deepcopy(self.rows[Key["pk"]])} if Key["pk"] in self.rows else {}

    def put_item(self, Item, **kwargs):
        if kwargs:
            assert self.rows[Item["pk"]]["version"] == kwargs["ExpressionAttributeValues"][":v"]
        self.rows[Item["pk"]] = deepcopy(Item)

    def delete_item(self, Key, **kwargs):
        self.rows.pop(Key["pk"], None)


def test_contract():
    db = Table()
    settings = SimpleNamespace(recipe_table="recipes", aws_session=lambda: SimpleNamespace(
        resource=lambda _: SimpleNamespace(Table=lambda _: db)))
    def authenticate(header):
        if header != "test":
            raise HTTPException(401)
    router = APIRouter()
    cooking_routes(router, settings, authenticate)
    app = FastAPI()
    app.include_router(router)
    client = TestClient(app)
    path = Path(__file__).parents[2]/"backend/src/fixtures/gajarHalwaResponse.json"
    recipe = Recipe.model_validate_json(path.read_bytes()).model_dump()
    url = "/recipes/" + recipe["recipeId"]
    assert client.get(url).status_code == 401
    client.headers["Authorization"] = "test"
    assert client.put(url, json=recipe).status_code == 200
    assert client.get(url).json() == recipe
    assert client.put(url, json={**recipe, "image": "no"}).status_code == 422
    assert client.put(url, json={**recipe, "title": "/images/a.png"}).status_code == 422
    assert client.put(url, json={**recipe, "totalDurationSec": 20}).status_code == 422
    client.delete(url)
    assert client.get(url).status_code == 404


def test_screen_voice_version_and_expiry():
    table = Table()
    base = dict(owner="a"*32, recipeId="demo")
    first = sync(table, Sync(**base, action="start", currentStep=1, stepCount=5))
    voice = Sync(**base, action="move", currentStep=4, version=first["version"], requestId="jump")
    state = sync(table, voice)
    assert sync(table, voice) == state
    assert sync(table, Sync(**base, action="read"))["currentStep"] == 4
    assert sync(table, Sync(owner="b"*32,action="read")) == {}
    with pytest.raises(HTTPException) as stale:
        sync(table, Sync(**base, action="move", currentStep=2, version=first["version"]))
    assert stale.value.status_code == 409
    with pytest.raises(HTTPException) as invalid:
        sync(table, Sync(**base, action="move", currentStep=6, version=state["version"]))
    assert invalid.value.status_code == 422
    state = sync(table, Sync(**base, action="next", version=state["version"]))
    assert state["currentStep"] == 5
    table.rows[state["pk"]]["expiresAt"] = 0
    assert sync(table, Sync(**base, action="read")) == {}
