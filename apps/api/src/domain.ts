import type { IssueStatus } from "@prisma/client";
import { prisma } from "./db.js";

export const transitions: Record<IssueStatus, IssueStatus[]> = {
	OPEN: ["IN_PROGRESS", "CLOSED"],
	IN_PROGRESS: ["IN_REVIEW", "OPEN", "CLOSED"],
	IN_REVIEW: ["IN_PROGRESS", "RESOLVED"],
	RESOLVED: ["CLOSED", "OPEN"],
	CLOSED: ["OPEN"],
};

export async function recordActivity(data: {
	actorId: string;
	action: string;
	entity: string;
	entityId: string;
	summary: string;
	projectId?: string;
}) {
	await prisma.activity.create({
		data: { ...data, projectId: data.projectId ?? null },
	});
}

export async function hasProjectAccess(
	projectId: string,
	userId: string,
	role: string,
) {
	if (role === "ADMIN") return true;
	return Boolean(
		await prisma.membership.findUnique({
			where: { userId_projectId: { userId, projectId } },
			select: { userId: true },
		}),
	);
}

export function pagination(query: Record<string, unknown>) {
	const page = Math.max(1, Number(query.page) || 1);
	const pageSize = Math.min(100, Math.max(1, Number(query.pageSize) || 20));
	return { page, pageSize, skip: (page - 1) * pageSize, take: pageSize };
}

export function pageResult<T>(
	items: T[],
	total: number,
	page: number,
	pageSize: number,
) {
	return {
		items,
		pagination: { page, pageSize, total, pages: Math.ceil(total / pageSize) },
	};
}
