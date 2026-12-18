from unittest.mock import Mock, patch

import pytest

from app.vision.actions import VisualRequest, analyse


def test_visual_evidence():
    request = VisualRequest(job=dict(id="a"*32, family="home", language="en-IN",
                                     bucket="test", region="ap-southeast-2"),
                            transcript=dict(text="salt later", words=[
                                dict(text="salt", start=1, end=2), dict(text="later", start=20, end=21)]))
    with patch("app.vision.actions.sample", return_value=[(3, b"image")]), patch("app.vision.actions.converse") as model:
        block = {"text": '{"observations":[{"frame":0,"action":"add","unit":"pinch","count":2}]}'}
        model.return_value = {"output": {"message": {"content": [block]}}}
        event = analyse(None, Mock(), request)["events"][0]
        assert event["speech"] == "salt" and event["speechTime"] == 1
        assert event["estimate"] == "2 pinches" and event["time"] == 3
        block["text"] = '{"observations":[{"frame":1,"action":"add"}]}'
        with pytest.raises(ValueError):
            analyse(None, Mock(), request)
