import { describe, expect, it } from "vitest";
import { parseGuests } from "@/features/guest-input";
import { digest, invitationToken, makeToken } from "@/features/tokens";
import { csvRow } from "@/lib/csv";
import { localInstant } from "@/lib/dates";
import { safeRedirect } from "@/lib/validation";

describe("CSV input and output", () => {
  it("imports a BOM, quoted commas, optional columns and uppercase headers", () => {
    expect(parseGuests('\ufeffNAME,email,category\r\n"Mensah, Ama",ama@example.com,Team\r\nNana,,\r\n')).toEqual([
      { name: "Mensah, Ama", email: "ama@example.com", phone: null, category: "Team" },
      { name: "Nana", email: null, phone: null, category: null },
    ]);
  });
  it("rejects malformed files, ambiguous headers and invalid rows", () => {
    expect(() => parseGuests('name,email\nAma,bad address')).toThrow("Guest row 1");
    expect(() => parseGuests('name,name\nAma,Ama')).toThrow("CSV template");
    expect(() => parseGuests('name\n"Ama')).toThrow("CSV template");
  });
  it("quotes delimiters and neutralises spreadsheet formulas", () => {
    expect(csvRow([' =2+2', 'Ama, "Chef"', null, -2])).toBe('"\' =2+2","Ama, ""Chef""","","-2"\r\n');
  });
});
describe("Invitation and redirect boundaries", () => {
  it("generates opaque tokens and hashes them consistently", () => {
    const token = makeToken();
    expect(token).toMatch(invitationToken);
    expect(token).not.toBe(makeToken());
    expect(digest(token)).toMatch(/^[0-9a-f]{64}$/);
  });
  it("restricts account redirects to a local path", () => {
    expect(safeRedirect("/accept-invitation?id=abc")).toBe("/accept-invitation?id=abc");
    for (const value of ["//elsewhere.test", "/\\elsewhere.test", "https://elsewhere.test", "/\t/elsewhere.test"]) {
      expect(safeRedirect(value)).toBe("/dashboard");
    }
  });
});
describe("Venue timezone", () => {
  it("converts local venue time and rejects ambiguous DST times", () => {
    expect(localInstant("2027-01-02T12:00", "Africa/Accra").toISOString()).toBe("2027-01-02T12:00:00.000Z");
    expect(localInstant("2027-01-02T12:00", "America/New_York").toISOString()).toBe("2027-01-02T17:00:00.000Z");
    expect(() => localInstant("2027-03-14T02:30", "America/New_York")).toThrow("skipped or repeated");
    expect(() => localInstant("2027-11-07T01:30", "America/New_York")).toThrow("skipped or repeated");
  });
});
