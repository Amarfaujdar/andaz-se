"""Download pinned Xenova/opus-mt-hi-en weights once. No transcript leaves this machine."""
import hashlib
from pathlib import Path
from urllib.request import urlopen

base = "https://huggingface.co/Xenova/opus-mt-hi-en/resolve/99853100ed9d932987a6816e8cf7b1b6742a6116/"
files = {
    "config.json": "871af963159a6d00721312fc21782633a389461b6dab23c76cd7c0e68236764d",
    "decoder_model_merged_quantized.onnx": "52655659006c8ce742cc761282d49b3be4e73bfbf080f1b6a546aa96170d5813",
    "encoder_model_quantized.onnx": "dc5a1b084a83019bbb9798809dea5f2d16cc30a9a257238ec93120b3c2892ebf",
    "source.spm": "dd20c408ec4568361d32b41080e3f6fa5b82895135bd25c2747b2c145e42d07b",
    "target.spm": "5e29ae4dc88885934c6c9de3aa93755484485d8b4eb545ee5f46821621c11671",
    "vocab.json": "83bf3ef5541c374f1796405a135ffa24d50665f1fcfdb5825f603c70166b4740"
}
folder = Path(__file__).resolve().parent / "models" / "hi-en"
folder.mkdir(parents=True, exist_ok=True)
for name, digest in files.items():
    path = folder / name
    if path.exists() and hashlib.sha256(path.read_bytes()).hexdigest() == digest:
        continue
    url = base + ("onnx/" if name.endswith(".onnx") else "") + name
    with urlopen(url, timeout=180) as response:
        data = response.read()
    if hashlib.sha256(data).hexdigest() != digest:
        raise ValueError("Invalid translation model checksum")
    path.write_bytes(data)
