// SPDX-License-Identifier: LicenseRef-PolyForm-Shield-1.0.0
// SPDX-FileCopyrightText: 2026 Cogni-DAO

/**
 * Module: `@app/api/v1/admin/service-links/complete`
 * Purpose: A node admin has this node's AI send a signed chat completion request to a configured remote node (`scope: "ai:chat"` as service `node-ai`) to exercise cross-node org billing.
 * Scope: HTTP validation, the one admin check (`requireAdminSession`), and delegation to `container.serviceLinks.complete`. The alias names a deployment `.cogni/service-links.yaml` target; never a URL.
 * Invariants:
 *   - ONE_ADMIN_CHECK: only a node admin (`requireAdminSession`, bound wallets vs repo-spec roster) may call this route, for session or bearer alike.
 *   - FAIL_CLOSED: unknown alias -> 404 `unknown_alias`; no signing key -> 503 `signer_unavailable`; unreachable target -> 502 `target_unreachable`.
 *   - NO_TOKEN_IN_LOGS: `service_link.completed` records alias, model, httpStatus, outcome, and errorCode only.
 * Side-effects: IO (one signed HTTPS POST to a configured remote node's `/api/v1/chat/completions`)
 * @public
 */

import { serviceLinkCompleteOperation } from "@cogni/node-contracts";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/app/_lib/auth/session";
import { requireAdminSession } from "@/app/(admin)/_lib/admin-session";
import { getContainer } from "@/bootstrap/container";
import { wrapRouteHandlerWithLogging } from "@/bootstrap/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const NO_STORE = { "cache-control": "no-store" } as const;
const json = (body: unknown, status = 200) =>
	NextResponse.json(body, { status, headers: NO_STORE });

export const POST = wrapRouteHandlerWithLogging(
	{
		routeId: "admin.service-links.complete",
		bearerWrite:
			"node-admin only through requireAdminSession; signs and posts one chat completion to a configured remote node and changes none of the caller's data",
		auth: { mode: "required", getSessionUser },
	},
	async (_ctx, request) => {
		const admin = await requireAdminSession(request, "service-links.complete");
		if (!admin.ok) return admin.response;

		let body: unknown;
		try {
			body = await request.json();
		} catch {
			return json({ error: "invalid JSON body" }, 400);
		}
		const parsed = serviceLinkCompleteOperation.input.safeParse(body);
		if (!parsed.success) return json({ error: "invalid input" }, 400);

		const result = await getContainer().serviceLinks.complete(
			parsed.data.alias,
			{
				model: parsed.data.model,
				messages: parsed.data.messages,
				...(parsed.data.graphName ? { graphName: parsed.data.graphName } : {}),
			},
		);
		if (!result.ok) {
			if (result.reason === "unknown_alias")
				return json({ error: "unknown_alias" }, 404);
			if (result.reason === "no_signer")
				return json({ error: "signer_unavailable" }, 503);
			return json({ error: "target_unreachable" }, 502);
		}
		return json(
			serviceLinkCompleteOperation.output.parse({
				alias: result.alias,
				model: result.model,
				httpStatus: result.httpStatus,
				content: result.content,
				errorCode: result.errorCode,
			}),
		);
	},
);
