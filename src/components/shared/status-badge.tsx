import type { EventPhase, EventPublishStatus } from "@/generated/prisma/enums";
import { Badge } from "@/components/ui/badge";
import { PHASE_LABELS, PUBLISH_STATUS_LABELS } from "@/config/events";

const PUBLISH_TONES = { DRAFT: "neutral", PUBLISHED: "success", ARCHIVED: "warning" } as const;

export function PublishStatusBadge({ status }: { status: EventPublishStatus }) {
  return <Badge tone={PUBLISH_TONES[status]}>{PUBLISH_STATUS_LABELS[status]}</Badge>;
}

export function PhaseBadge({ phase }: { phase: EventPhase }) {
  return <Badge tone={phase === "COMPLETED" ? "neutral" : "primary"}>{PHASE_LABELS[phase]}</Badge>;
}

export function ActiveBadge({ active }: { active: boolean }) {
  return <Badge tone={active ? "success" : "danger"}>{active ? "Aktif" : "Pasif"}</Badge>;
}
