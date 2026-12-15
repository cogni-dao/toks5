// SPDX-License-Identifier: LicenseRef-PolyForm-Shield-1.0.0
// SPDX-FileCopyrightText: 2026 Cogni-DAO

/**
 * Module: `@contracts/service-links.complete.v1`
 * Purpose: Zod contract for POST /api/v1/admin/service-links/complete: a node admin has this node's AI call a configured remote node's `/api/v1/chat/completions` as service `node-ai`.
 * Scope: Body and output only. `alias` names an entry of `.cogni/service-links.yaml` targets; it is never a URL. The route signs an assertion (`scope: "ai:chat"`) and forwards a non-streaming completion request.
 * Invariants: CONTRACTS_ARE_TRUTH. NEVER_A_TOKEN: returns only status, text content, or target error code.
 * Side-effects: none
 * @public
 */

import { z } from "zod";

export const serviceLinkCompleteOperation = {
	id: "admin.service-links.complete.v1",
	input: z.object({
		alias: z.string().regex(/^[a-z0-9][a-z0-9-]{0,31}$/),
		model: z.string().min(1).max(128),
		graphName: z.string().min(1).max(128).optional(),
		messages: z
			.array(
				z.object({
					role: z.enum(["system", "user", "assistant"]),
					content: z.string().min(1).max(4000),
				}),
			)
			.min(1)
			.max(16),
	}),
	output: z.object({
		alias: z.string(),
		model: z.string(),
		httpStatus: z.number().int(),
		content: z.string().nullable(),
		errorCode: z.string().nullable(),
	}),
} as const;

export type ServiceLinkCompleteRequest = z.infer<
	typeof serviceLinkCompleteOperation.input
>;
export type ServiceLinkCompleteResponse = z.infer<
	typeof serviceLinkCompleteOperation.output
>;
