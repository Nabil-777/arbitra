"""Export the committed repository as a Hugging Face Space and (optionally) upload it.

    python deploy/huggingface/publish.py --out /tmp/space                 # build context only
    python deploy/huggingface/publish.py --out /tmp/space --space USER/arbitra   # and upload

Uploading needs `huggingface_hub` and a write token (HF_TOKEN or `hf auth login`).
Only committed files are exported (git archive HEAD), so local secrets never leave the machine.
"""

from __future__ import annotations

import argparse
import io
import shutil
import subprocess
import tarfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
HERE = Path(__file__).resolve().parent

SPACE_README = """---
title: Arbitra
emoji: ⚖️
colorFrom: blue
colorTo: gray
sdk: docker
app_port: 7860
pinned: false
license: other
short_description: Explainable insurance claim decisions, demo portal
---

Public demo of [Arbitra](https://github.com/Nabil-777/arbitra): fictional insurers and claims,
reset on every restart. Sign-in accounts are shown on the login page.
"""

DOCKERIGNORE = "**/node_modules\n**/.next\n**/.venv\n**/__pycache__\n**/*.db\n"


def export(out: Path) -> None:
    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)
    archive = subprocess.run(["git", "-C", str(ROOT), "archive", "--format=tar", "HEAD"], check=True, capture_output=True).stdout
    with tarfile.open(fileobj=io.BytesIO(archive)) as tar:
        tar.extractall(out, filter="data")
    shutil.copy(HERE / "Dockerfile", out / "Dockerfile")
    (out / ".dockerignore").write_text(DOCKERIGNORE)
    (out / "README.md").write_text(SPACE_README)
    shutil.rmtree(out / "docs", ignore_errors=True)  # screenshots are for GitHub, not the image


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", type=Path, required=True)
    ap.add_argument("--space", help="USER/NAME of the Space to create or update")
    args = ap.parse_args()
    export(args.out)
    print(f"exported to {args.out}")
    if args.space:
        from huggingface_hub import HfApi

        api = HfApi()
        api.create_repo(args.space, repo_type="space", space_sdk="docker", exist_ok=True)
        api.upload_folder(repo_id=args.space, repo_type="space", folder_path=args.out, delete_patterns="*",
                          commit_message="Deploy Arbitra demo")
        print(f"https://huggingface.co/spaces/{args.space}")


if __name__ == "__main__":
    main()
