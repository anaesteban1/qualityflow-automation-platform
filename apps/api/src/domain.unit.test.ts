import { afterEach, describe, expect, it, vi } from "vitest";
import { prisma } from "./db.js";
import {
	hasProjectAccess,
	pageResult,
	pagination,
	recordActivity,
	transitions,
} from "./domain.js";

afterEach(() => vi.restoreAllMocks());

describe("issue status transitions", () => {
	it("allows only the defined workflow transitions", () => {
		expect(transitions.OPEN).toEqual(["IN_PROGRESS", "CLOSED"]);
		expect(transitions.IN_PROGRESS).toEqual(["IN_REVIEW", "OPEN", "CLOSED"]);
		expect(transitions.IN_REVIEW).toEqual(["IN_PROGRESS", "RESOLVED"]);
		expect(transitions.RESOLVED).toEqual(["CLOSED", "OPEN"]);
		expect(transitions.CLOSED).toEqual(["OPEN"]);
	});
});

describe("pagination", () => {
	it("uses defaults for missing or invalid values", () => {
		expect(pagination({})).toEqual({
			page: 1,
			pageSize: 20,
			skip: 0,
			take: 20,
		});
		expect(pagination({ page: "-3", pageSize: "invalid" })).toEqual({
			page: 1,
			pageSize: 20,
			skip: 0,
			take: 20,
		});
		expect(pagination({ pageSize: "-3" })).toEqual({
			page: 1,
			pageSize: 1,
			skip: 0,
			take: 1,
		});
	});

	it("bounds page size and calculates a stable offset", () => {
		expect(pagination({ page: "3", pageSize: "500" })).toEqual({
			page: 3,
			pageSize: 100,
			skip: 200,
			take: 100,
		});
	});
});

describe("pageResult", () => {
	it("returns rows and paging metadata including a partial final page", () => {
		expect(pageResult([{ id: "a" }, { id: "b" }], 22, 2, 20)).toEqual({
			items: [{ id: "a" }, { id: "b" }],
			pagination: { page: 2, pageSize: 20, total: 22, pages: 2 },
		});
		expect(pageResult([], 0, 1, 20).pagination.pages).toBe(0);
	});
});

describe("project access and audit helpers", () => {
	it("allows administrators and checks membership for other roles", async () => {
		const lookup = vi
			.spyOn(prisma.membership, "findUnique")
			.mockResolvedValue({ userId: "u1" } as never);
		await expect(hasProjectAccess("p1", "u1", "ADMIN")).resolves.toBe(true);
		expect(lookup).not.toHaveBeenCalled();
		await expect(hasProjectAccess("p1", "u1", "QA")).resolves.toBe(true);
		lookup.mockResolvedValue(null);
		await expect(hasProjectAccess("p1", "u2", "DEVELOPER")).resolves.toBe(
			false,
		);
	});

	it("stores activity with an explicit nullable project relation", async () => {
		const create = vi
			.spyOn(prisma.activity, "create")
			.mockResolvedValue({} as never);
		await recordActivity({
			actorId: "u1",
			action: "created",
			entity: "user",
			entityId: "u1",
			summary: "Created profile",
		});
		expect(create).toHaveBeenCalledWith({
			data: {
				actorId: "u1",
				action: "created",
				entity: "user",
				entityId: "u1",
				summary: "Created profile",
				projectId: null,
			},
		});
		await recordActivity({
			actorId: "u1",
			action: "created",
			entity: "project",
			entityId: "p1",
			summary: "Created project",
			projectId: "p1",
		});
		expect(create).toHaveBeenLastCalledWith({
			data: {
				actorId: "u1",
				action: "created",
				entity: "project",
				entityId: "p1",
				summary: "Created project",
				projectId: "p1",
			},
		});
	});
});
