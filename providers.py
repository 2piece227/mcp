"""이미지 생성 provider 모음. 새 모델을 붙이려면 ImageProvider를 상속해서 get_provider()에 등록하면 된다."""
import base64
import hashlib
import io
import os
from abc import ABC, abstractmethod

from PIL import Image, ImageDraw


class ImageProvider(ABC):
    @abstractmethod
    def generate(self, prompt: str, size: str, transparent: bool) -> bytes:
        """프롬프트로 PNG 바이트를 생성한다."""

    @abstractmethod
    def edit(self, prompt: str, reference_path: str, size: str, transparent: bool) -> bytes:
        """레퍼런스 이미지를 바탕으로 PNG 바이트를 생성한다 (화풍 일관성용)."""


class OpenAIProvider(ImageProvider):
    """OpenAI GPT Image 계열. 모델명은 OPENAI_IMAGE_MODEL 환경변수로 바꾼다."""

    def __init__(self) -> None:
        from openai import OpenAI  # 지연 import: mock만 쓸 때는 설치 불필요

        self.client = OpenAI()  # OPENAI_API_KEY 환경변수 사용
        self.model = os.getenv("OPENAI_IMAGE_MODEL", "gpt-image-1")

    def _kwargs(self, size: str, transparent: bool) -> dict:
        kw = {"model": self.model, "size": size, "output_format": "png", "n": 1}
        if transparent:
            kw["background"] = "transparent"
        return kw

    def generate(self, prompt: str, size: str, transparent: bool) -> bytes:
        res = self.client.images.generate(prompt=prompt, **self._kwargs(size, transparent))
        return base64.b64decode(res.data[0].b64_json)

    def edit(self, prompt: str, reference_path: str, size: str, transparent: bool) -> bytes:
        with open(reference_path, "rb") as f:
            res = self.client.images.edit(image=f, prompt=prompt, **self._kwargs(size, transparent))
        return base64.b64decode(res.data[0].b64_json)


class MockProvider(ImageProvider):
    """API 호출 없이 테스트하는 용도. 프롬프트 해시로 색을 정한 원을 그린다."""

    def _make(self, prompt: str, size: str, transparent: bool) -> bytes:
        w, h = (int(v) for v in size.split("x"))
        digest = hashlib.sha256(prompt.encode()).digest()
        color = (digest[0], digest[1], digest[2], 255)
        bg = (0, 0, 0, 0) if transparent else (255, 255, 255, 255)
        img = Image.new("RGBA", (w, h), bg)
        ImageDraw.Draw(img).ellipse((w * 0.1, h * 0.1, w * 0.9, h * 0.9), fill=color)
        buf = io.BytesIO()
        img.save(buf, format="PNG")
        return buf.getvalue()

    def generate(self, prompt: str, size: str, transparent: bool) -> bytes:
        return self._make(prompt, size, transparent)

    def edit(self, prompt: str, reference_path: str, size: str, transparent: bool) -> bytes:
        if not os.path.exists(reference_path):
            raise FileNotFoundError(reference_path)
        return self._make(prompt, size, transparent)


def get_provider(name: str | None = None) -> ImageProvider:
    name = (name or os.getenv("IMAGE_PROVIDER", "openai")).lower()
    if name == "openai":
        return OpenAIProvider()
    if name == "mock":
        return MockProvider()
    raise ValueError(f"알 수 없는 provider: {name} (openai | mock)")
