export type TechnicianTier = "Standard" | "Experienced";

export interface TechnicianCandidate {
  id: string;
  tier: TechnicianTier;
  devVerified: boolean;
  openRequestCount: number;
}

export interface TechnicianAssignmentDecision {
  technician: TechnicianCandidate;
  candidateOpenRequestCounts: Array<{
    technicianId: string;
    openRequestCount: number;
  }>;
  selectedOpenRequestCount: number;
}

export function selectTechnician(
  candidates: TechnicianCandidate[],
  minimumTier: TechnicianTier,
): TechnicianAssignmentDecision | null {
  const eligible = candidates
    .filter((candidate) => candidate.devVerified)
    .filter((candidate) => minimumTier === "Standard" || candidate.tier === "Experienced");

  if (eligible.length === 0) return null;

  const candidateOpenRequestCounts = eligible
    .map((candidate) => ({
      technicianId: candidate.id,
      openRequestCount: candidate.openRequestCount,
    }))
    .sort((a, b) => a.technicianId.localeCompare(b.technicianId));
  const technician = [...eligible].sort((a, b) =>
    a.openRequestCount - b.openRequestCount || a.id.localeCompare(b.id),
  )[0];

  return {
    technician,
    candidateOpenRequestCounts,
    selectedOpenRequestCount: technician.openRequestCount,
  };
}
