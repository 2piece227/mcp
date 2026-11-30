"""게임 에셋 생성용 MCP 서버 (stdio). 생성한 이미지는 ASSET_ROOT 아래에 PNG로 저장하고 경로만 돌려준다."""
import io
import json
import os
import time
from pathlib import Path

from mcp.server.mcpserver import MCPServer  # mcp 2.x (1.x의 FastMCP에 해당)
from PIL import Image

from providers import get_provider

mcp = MCPServer("asset-image-gen")

# 저장 위치. 유니티 프로젝트라면 <프로젝트>/Assets/Generated 로 지정한다.
ASSET_ROOT = Path(os.getenv("ASSET_ROOT", "./Assets/Generated")).resolve()
# 모든 프롬프트 뒤에 붙는 공통 화풍 문장. 에셋 간 일관성을 위해 쓴다.
ASSET_STYLE = os.getenv("ASSET_STYLE", "").strip()

ALLOWED_SIZES = {"1024x1024", "1536x1024", "1024x1536"}

_provider = None


def _get_provider():
    global _provider
    if _provider is None:
        _provider = get_provider()
    return _provider


def _safe_path(rel: str, *, force_png: bool = False) -> Path:
    """ASSET_ROOT 밖으로 나가는 경로(../, 절대경로)를 막는다."""
    p = (ASSET_ROOT / rel).resolve()
    if p != ASSET_ROOT and ASSET_ROOT not in p.parents:
        raise ValueError(f"ASSET_ROOT 밖의 경로는 쓸 수 없어요: {rel}")
    if force_png and p.suffix.lower() != ".png":
        p = p.with_suffix(".png")
    return p


def _log(entry: dict) -> None:
    # 점(.)으로 시작하는 파일은 유니티가 임포트하지 않는다.
    ASSET_ROOT.mkdir(parents=True, exist_ok=True)
    with open(ASSET_ROOT / ".gen_log.jsonl", "a", encoding="utf-8") as f:
        f.write(json.dumps(entry, ensure_ascii=False) + "\n")


@mcp.tool()
def generate_image(
    prompt: str,
    out_path: str,
    size: str = "1024x1024",
    transparent: bool = True,
    reference_path: str | None = None,
    downscale_to: int | None = None,
) -> str:
    """게임 에셋 이미지를 생성해 PNG로 저장하고 저장 경로를 돌려준다.

    Args:
        prompt: 만들 에셋 설명. ASSET_STYLE이 설정돼 있으면 뒤에 자동으로 붙는다.
        out_path: ASSET_ROOT 기준 상대 경로 (예: "characters/player.png").
        size: 1024x1024, 1536x1024, 1024x1536 중 하나.
        transparent: True면 배경을 투명하게 생성한다 (스프라이트용).
        reference_path: ASSET_ROOT 기준 상대 경로. 지정하면 이 이미지를 참고해 화풍을 맞춘다.
        downscale_to: 지정하면 가로/세로 최대 변을 이 픽셀 수로 nearest-neighbor 축소한다 (픽셀아트용).
    """
    if size not in ALLOWED_SIZES:
        raise ValueError(f"size는 {sorted(ALLOWED_SIZES)} 중 하나여야 해요: {size}")
    if downscale_to is not None and not (1 <= downscale_to <= 4096):
        raise ValueError("downscale_to는 1~4096 사이여야 해요")

    out = _safe_path(out_path, force_png=True)
    full_prompt = f"{prompt}\n\n{ASSET_STYLE}" if ASSET_STYLE else prompt

    provider = _get_provider()
    if reference_path:
        ref = _safe_path(reference_path)
        if not ref.is_file():
            raise FileNotFoundError(f"레퍼런스 이미지가 없어요: {reference_path}")
        data = provider.edit(full_prompt, str(ref), size, transparent)
    else:
        data = provider.generate(full_prompt, size, transparent)

    img = Image.open(io.BytesIO(data)).convert("RGBA")
    if downscale_to:
        scale = downscale_to / max(img.size)
        new_size = (max(1, round(img.width * scale)), max(1, round(img.height * scale)))
        img = img.resize(new_size, Image.NEAREST)

    out.parent.mkdir(parents=True, exist_ok=True)
    img.save(out, format="PNG")

    rel = out.relative_to(ASSET_ROOT).as_posix()
    _log({
        "time": time.strftime("%Y-%m-%dT%H:%M:%S"),
        "out": rel,
        "prompt": full_prompt,
        "size": size,
        "transparent": transparent,
        "reference": reference_path,
        "downscale_to": downscale_to,
    })
    return json.dumps({"saved": rel, "width": img.width, "height": img.height}, ensure_ascii=False)


@mcp.tool()
def list_assets(subdir: str = "") -> str:
    """ASSET_ROOT 아래 생성된 PNG 목록을 돌려준다 (레퍼런스로 쓸 이미지를 찾을 때)."""
    base = _safe_path(subdir) if subdir else ASSET_ROOT
    if not base.exists():
        return json.dumps([])
    files = sorted(p.relative_to(ASSET_ROOT).as_posix() for p in base.rglob("*.png"))
    return json.dumps(files, ensure_ascii=False)


if __name__ == "__main__":
    mcp.run()  # stdio
