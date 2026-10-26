import { describe, expect, it } from "vitest";
import { selectTechnician, type TechnicianCandidate } from "../../../src/lib/matching/assignTechnician.ts";

const standardTechnician: TechnicianCandidate = {
  id: "technician-standard",
  tier: "Standard",
  devVerified: true,
  openRequestCount: 0,
};

const experiencedTechnician: TechnicianCandidate = {
  id: "technician-experienced",
  tier: "Experienced",
  devVerified: true,
  openRequestCount: 0,
};

describe("automatic technician assignment", () => {
  it("allows a Standard Technician to receive Network Check", () => {
    expect(selectTechnician([standardTechnician], "Standard")?.technician.id)
      .toBe(standardTechnician.id);
  });

  it.each(["Account and Password Recovery", "New Employee Setup"])(
    "requires an Experienced Technician for %s",
    () => {
      expect(selectTechnician([standardTechnician], "Experienced")).toBeNull();
      expect(selectTechnician([experiencedTechnician], "Experienced")?.technician.id)
        .toBe(experiencedTechnician.id);
    },
  );

  it("selects the eligible Technician with the fewest open requests", () => {
    const candidates = [
      { ...standardTechnician, id: "technician-b", openRequestCount: 2 },
      { ...standardTechnician, id: "technician-a", openRequestCount: 1 },
    ];

    expect(selectTechnician(candidates, "Standard")?.technician.id).toBe("technician-a");
  });

  it("breaks equal-load ties by stable Technician ID, independent of input order", () => {
    const candidates = [
      { ...standardTechnician, id: "technician-b" },
      { ...standardTechnician, id: "technician-a" },
    ];

    expect(selectTechnician(candidates, "Standard")?.technician.id).toBe("technician-a");
    expect(selectTechnician([...candidates].reverse(), "Standard")?.technician.id)
      .toBe("technician-a");
  });

  it("excludes development-unverified Technicians and reports no match when none qualify", () => {
    expect(selectTechnician(
      [{ ...experiencedTechnician, devVerified: false }],
      "Standard",
    )).toBeNull();
  });

  it("returns a sorted candidate-count snapshot and selected candidate count", () => {
    const candidates = [
      { ...standardTechnician, id: "technician-b", openRequestCount: 0 },
      { ...standardTechnician, id: "technician-a", openRequestCount: 1 },
    ];

    expect(selectTechnician(candidates, "Standard")).toEqual({
      technician: candidates[0],
      candidateOpenRequestCounts: [
        { technicianId: "technician-a", openRequestCount: 1 },
        { technicianId: "technician-b", openRequestCount: 0 },
      ],
      selectedOpenRequestCount: 0,
    });
  });
});
