// SPDX-License-Identifier: LicenseRef-PolyForm-Shield-1.0.0
// SPDX-FileCopyrightText: 2026 Cogni-DAO

/**
 * Module: `@tests/contract/package-event-names.contract`
 * Purpose: The node's event registry and `@cogni/agent-grants/host` name the same agent-authority events, so a Loki query written against the
 *   registry finds what the package emits (task.0175, task.0181).
 * Scope: Constant parity only.
 * Invariants: EVENT_NAMES_HERE (the package owns the names; the registry repeats them).
 * Side-effects: none
 * @internal
 */

import { AGENT_HOST_EVENTS } from "@cogni/agent-grants/host";
import { describe, expect, it } from "vitest";

import { EVENT_NAMES } from "@/shared/observability";

describe("package event names", () => {
  it("the registry names equal the agent-grants host's", () => {
    expect({
      toolAuthz: EVENT_NAMES.AGENT_TOOL_AUTHZ,
      roleGranted: EVENT_NAMES.AGENT_ROLE_GRANTED,
      roleRevoked: EVENT_NAMES.AGENT_ROLE_REVOKED,
      roleRequested: EVENT_NAMES.AGENT_ROLE_REQUESTED,
      roleDenied: EVENT_NAMES.AGENT_ROLE_DENIED,
      rolesUnavailable: EVENT_NAMES.AGENT_ROLES_UNAVAILABLE,
      payerBound: EVENT_NAMES.PAYER_BOUND,
      payerRevoked: EVENT_NAMES.PAYER_REVOKED,
      payerSelected: EVENT_NAMES.PAYER_SELECTED,
      orgEnsured: EVENT_NAMES.ORG_ENSURED,
      orgAct: EVENT_NAMES.ORG_ACT,
    }).toEqual(AGENT_HOST_EVENTS);
  });
});
