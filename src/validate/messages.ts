// REQ-CHK-015 REQ-CHK-016 REQ-CHK-017 the texts of OpenSpec 2.2.0 that the goldens record. The rule hit is the message (D2).
export const MAX_REQUIREMENT_TEXT = 500;
export const MIN_PURPOSE = 50;

export const M = {
  NO_PURPOSE: "Spec must have a Purpose section",
  NO_REQUIREMENTS_SECTION: "Spec must have a Requirements section",
  NO_REQUIREMENTS: "Spec must have at least one requirement",
  REQUIREMENT_NO_SCENARIOS: "Requirement must have at least one scenario",
  PURPOSE_TOO_BRIEF: `Purpose section is too brief (less than ${MIN_PURPOSE} characters)`,
  PURPOSE_IS_PLACEHOLDER:
    "Purpose section is still a placeholder rather than a Purpose anyone wrote (the sentence `openspec archive` " +
    "writes for a new capability, or a `TBD`/`TODO` marker left in its place). Replace it with what this " +
    "capability is for, editing the main spec directly: a `## Purpose` in a delta is read only when the " +
    "capability is created, so it cannot replace this one.",
  REQUIREMENT_TOO_LONG: `Requirement text is very long (>${MAX_REQUIREMENT_TEXT} characters). Move examples and edge cases into scenarios, or split it into separate requirements that each state one behavior.`,
  GUIDE_MISSING_SPEC_SECTIONS:
    'Missing required sections. Expected headers: "## Purpose" and "## Requirements". Example:\n## Purpose\n[brief purpose]\n\n## Requirements\n### Requirement: Clear requirement statement\nUsers SHALL ...\n\n#### Scenario: Descriptive name\n- **WHEN** ...\n- **THEN** ...',
  GUIDE_SCENARIO_FORMAT:
    "Scenarios must use level-4 headers. Convert bullet lists into:\n#### Scenario: Short name\n- **WHEN** ...\n- **THEN** ...\n- **AND** ...",
} as const;
