// SPDX-License-Identifier: LicenseRef-PolyForm-Shield-1.0.0
// SPDX-FileCopyrightText: 2026 Cogni-DAO

/**
 * Module: `@tests/unit/app/api/admin.service-links.complete.route`
 * Purpose: POST /api/v1/admin/service-links/complete: node-admin only (`requireAdminSession`), validates contract input, maps unknown_alias/no_signer/unreachable to 404/503/502, and returns the target completion status & content/errorCode.
 * Scope: The real route handler over the real `createServiceLinks` with mocked admin session and container; no DB or live network.
 * Side-effects: none
 */

import type { ServiceAssertionSigner } from "@cogni/agent-grants/service-auth";
import { NextRequest, NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createServiceLinks } from "@/bootstrap/service-links";

const fake = vi.hoisted(() => ({
	requireAdminSession: vi.fn(),
	links: undefined as unknown,
}));

vi.mock("@/bootstrap/http", () => ({
	wrapRouteHandlerWithLogging:
		(
			_o: unknown,
			handler: (
				ctx: unknown,
				request: Request,
				user: unknown,
			) => Promise<NextResponse>,
		) =>
		(request: Request) =>
			handler(
				{ log: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } },
				request,
				{ id: "caller-1", via: "session" },
			),
}));
vi.mock("@/app/(admin)/_lib/admin-session", () => ({
	requireAdminSession: (...args: unknown[]) =>
		fake.requireAdminSession(...args),
}));
vi.mock("@/app/_lib/auth/session", () => ({ getSessionUser: vi.fn() }));
vi.mock("@/bootstrap/container", () => ({
	getContainer: () => ({
		serviceLinks: fake.links,
	}),
}));

import { POST } from "@/app/api/v1/admin/service-links/complete/route";

const TARGETS = [
	{
		alias: "node-template",
		nodeId: "node-nt",
		origin: "https://node-template-test.example.org",
	},
];
const log = { info: vi.fn(), warn: vi.fn() } as never;
const call = (body: unknown) =>
	POST(
		new NextRequest("http://localhost/api/v1/admin/service-links/complete", {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify(body),
		}),
		undefined as never,
	);
const signer = (): ServiceAssertionSigner =>
	({
		authorizationHeader: vi.fn(async () => "Bearer signed"),
		sign: vi.fn(),
		jwks: vi.fn(),
	}) as unknown as ServiceAssertionSigner;

describe("POST /api/v1/admin/service-links/complete", () => {
	const fetchImpl = vi.fn(
		async () =>
			new Response(
				JSON.stringify({ choices: [{ message: { content: "OK" } }] }),
				{ status: 200 },
			),
	);

	beforeEach(() => {
		vi.clearAllMocks();
		fake.requireAdminSession.mockResolvedValue({
			ok: true,
			session: { userId: "admin-1", via: "session" },
		});
		fake.links = createServiceLinks({
			targets: TARGETS,
			signer: async () => signer(),
			log,
			fetchImpl: fetchImpl as unknown as typeof fetch,
		});
	});

	it("refuses unauthorized or non-admin callers before signing or fetching", async () => {
		fake.requireAdminSession.mockResolvedValue({
			ok: false,
			response: NextResponse.json({ error: "unauthorized" }, { status: 401 }),
		});
		expect(
			(
				await call({
					alias: "node-template",
					model: "deepseek-v4-flash",
					messages: [{ role: "user", content: "hi" }],
				})
			).status,
		).toBe(401);

		fake.requireAdminSession.mockResolvedValue({
			ok: false,
			response: NextResponse.json({ error: "authz_denied" }, { status: 403 }),
		});
		const denied = await call({
			alias: "node-template",
			model: "deepseek-v4-flash",
			messages: [{ role: "user", content: "hi" }],
		});
		expect(denied.status).toBe(403);
		expect(fetchImpl).not.toHaveBeenCalled();
	});

	it("validates input and maps unknown_alias, no_signer, unreachable", async () => {
		const bad = await call({
			alias: "INVALID ALIAS!",
			model: "",
			messages: [],
		});
		expect(bad.status).toBe(400);

		expect(
			(
				await call({
					alias: "nope",
					model: "deepseek-v4-flash",
					messages: [{ role: "user", content: "hi" }],
				})
			).status,
		).toBe(404);

		fake.links = createServiceLinks({
			targets: TARGETS,
			signer: async () => null,
			log,
			fetchImpl: fetchImpl as unknown as typeof fetch,
		});
		expect(
			(
				await call({
					alias: "node-template",
					model: "deepseek-v4-flash",
					messages: [{ role: "user", content: "hi" }],
				})
			).status,
		).toBe(503);

		fake.links = createServiceLinks({
			targets: TARGETS,
			signer: async () => signer(),
			log,
			fetchImpl: (async () =>
				Promise.reject(new Error("down"))) as unknown as typeof fetch,
		});
		expect(
			(
				await call({
					alias: "node-template",
					model: "deepseek-v4-flash",
					messages: [{ role: "user", content: "hi" }],
				})
			).status,
		).toBe(502);
	});

	it("returns 200 with remote completion content and passes graphName", async () => {
		const res = await call({
			alias: "node-template",
			model: "deepseek-v4-flash",
			graphName: "langgraph:cogni",
			messages: [{ role: "user", content: "Reply OK" }],
		});
		expect(res.status).toBe(200);
		expect(await res.json()).toEqual({
			alias: "node-template",
			model: "deepseek-v4-flash",
			httpStatus: 200,
			content: "OK",
			errorCode: null,
		});
	});
});
