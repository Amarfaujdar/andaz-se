import re
from typing import Annotated, Literal
from pydantic import BaseModel, ConfigDict, Field, AfterValidator, model_validator


def semantic(value: str) -> str:
    if re.search(r'://|www\.|[/\\][a-zA-Z_]+[/\\]|\.(png|webp|gif|jpe?g|svg)\b|(?:^|\s)[/\\]\w', value, re.I):
        raise ValueError("Only recipe text is allowed")
    return value


Text = Annotated[str, Field(min_length=1, max_length=600), AfterValidator(semantic)]
Seconds = Annotated[int, Field(ge=0)]
Visibility = Literal["family", "public"]


class Contract(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True, strict=True)


class Ingredient(Contract):
    name: Text
    cue: str = Field(max_length=120)

    @model_validator(mode="after")
    def check_cue(self):
        semantic(self.cue)
        return self


class RecipeStep(Contract):
    stepNumber: int = Field(ge=1)
    title: Text
    startTimeSec: Seconds
    endTimeSec: Seconds
    action: Text
    heat: Literal["low", "medium", "high", "off"]
    ingredients: list[Ingredient] = Field(max_length=100)
    kitchenware: list[Text]
    dadiTip: Text
    source: Literal["vision", "transcript", "manual"]


class Recipe(Contract):
    recipeId: str = Field(pattern=r"^[a-zA-Z0-9-]{1,64}$")
    title: Text
    visibility: Visibility
    totalDurationSec: Seconds
    dishKey: str = Field(pattern=r"^[a-z0-9-]{1,150}$")
    steps: list[RecipeStep] = Field(min_length=1, max_length=100)

    @model_validator(mode="after")
    def timeline(self):
        previous = 0
        for i, step in enumerate(self.steps, 1):
            if step.stepNumber != i or not previous <= step.startTimeSec <= step.endTimeSec <= self.totalDurationSec:
                raise ValueError("Invalid step sequence or timing")
            previous = step.startTimeSec
        return self
