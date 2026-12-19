"""Fault-isolated execution of modal agents.

Every modal agent is a zero-argument callable returning ``(evidences, errors)``. Agents run
concurrently; a crash in one becomes an ``extraction_failed`` trace step instead of failing
the claim. Results come back in submission order, so the EvidenceStore is deterministic.
"""

from __future__ import annotations

import os
import time
from collections.abc import Callable, Sequence
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field

from arbitra.schemas import ErrorState, EvidenceItem, TraceStep

AgentResult = tuple[list[EvidenceItem], list[ErrorState]]
AgentFn = Callable[[], AgentResult]


@dataclass
class AgentOutcome:
    name: str
    evidences: list[EvidenceItem] = field(default_factory=list)
    errors: list[ErrorState] = field(default_factory=list)
    step: TraceStep | None = None


def _execute(name: str, fn: AgentFn) -> AgentOutcome:
    started = time.perf_counter()
    notes: list[str] = []
    try:
        evidences, errors = fn()
        status = "degraded" if errors else "ok"
    except Exception as exc:  # noqa: BLE001 - one broken agent must never sink the whole claim
        evidences, errors = [], [ErrorState.EXTRACTION_FAILED]
        status = "error"
        notes.append(f"crash={type(exc).__name__}: {str(exc)[:200]}")
    return AgentOutcome(
        name=name,
        evidences=list(evidences),
        errors=list(errors),
        step=TraceStep(
            step_name=name,
            duration_ms=round((time.perf_counter() - started) * 1000, 3),
            status=status,
            error_states=list(errors),
            produced_evidence_ids=[e.evidence_id for e in evidences],
            notes=notes,
        ),
    )


def run_agents(agents: Sequence[tuple[str, AgentFn]], *, concurrent: bool | None = None) -> list[AgentOutcome]:
    """Run ``(name, fn)`` agents; ``ARBITRA_CONCURRENT=0`` forces sequential runs for debugging."""
    if concurrent is None:
        concurrent = os.getenv("ARBITRA_CONCURRENT", "1").lower() not in {"0", "false", "off", "no"}
    if not concurrent or len(agents) < 2:
        return [_execute(name, fn) for name, fn in agents]
    with ThreadPoolExecutor(max_workers=len(agents), thread_name_prefix="arbitra-agent") as pool:
        futures = [pool.submit(_execute, name, fn) for name, fn in agents]
        return [f.result() for f in futures]
