"""Hexagonal Protocol ports for Dependency Inversion in Arbitra."""

from __future__ import annotations

from typing import Protocol

from arbitra.schemas import DecisionOutput, EvidenceStore


class ExplanationGeneratorPort(Protocol):
    """Port for optional LLM-backed explanation generation (strictly blind to raw files)."""

    def generate_explanation(
        self,
        store: EvidenceStore,
        draft_decision: DecisionOutput,
    ) -> tuple[str, list[str]]:
        """Return (explanation_text, cited_ids) using ONLY EvidenceStore items."""
        ...
