# asset-image-mcp

게임 에셋용 이미지 생성 MCP 서버 (stdio). 결과는 `ASSET_ROOT` 아래 PNG로 저장하고 경로만 돌려준다.

## 설치

```bash
pip install -r requirements.txt
export OPENAI_API_KEY=sk-...        # 키는 저장소에 커밋하지 말 것
```

## Claude Code에 등록

프로젝트 루트에 `.mcp.json`:

```json
{
  "mcpServers": {
    "asset-image": {
      "command": "python",
      "args": ["/절대경로/asset-image-mcp/server.py"],
      "env": {
        "ASSET_ROOT": "/절대경로/내유니티프로젝트/Assets/Generated",
        "ASSET_STYLE": "hand-drawn 2D top-down game asset, consistent muted post-apocalyptic palette, clean silhouette, no text",
        "IMAGE_PROVIDER": "openai"
      }
    }
  }
}
```

API 키는 `env`에 직접 쓰지 말고 셸 환경변수로 두는 걸 권장한다.

## 도구

- `generate_image(prompt, out_path, size, transparent, reference_path, downscale_to)`
- `list_assets(subdir)`

## 환경변수

| 이름 | 기본값 | 설명 |
|---|---|---|
| `ASSET_ROOT` | `./Assets/Generated` | 저장 루트. 이 밖으로는 쓰기/읽기 불가 |
| `ASSET_STYLE` | (빈 값) | 모든 프롬프트 뒤에 붙는 공통 화풍 문장 |
| `IMAGE_PROVIDER` | `openai` | `openai` 또는 `mock` (API 호출 없이 테스트) |
| `OPENAI_IMAGE_MODEL` | `gpt-image-1` | 더 새로운 GPT Image 모델명으로 교체 가능 |

## 메모

- OpenAI 이미지 API는 seed를 지원하지 않아서 재현용 seed 파라미터는 뺐다. 대신 `ASSET_ROOT/.gen_log.jsonl`에 프롬프트와 옵션을 남긴다 (점으로 시작해서 유니티가 임포트하지 않는다).
- 화풍 일관성은 첫 에셋을 확정한 뒤 `reference_path`로 넘겨 나머지를 뽑는 방식으로 맞춘다.
- 다른 모델(FLUX 등)을 붙이려면 `providers.py`에 `ImageProvider` 서브클래스를 추가하고 `get_provider()`에 등록한다.
