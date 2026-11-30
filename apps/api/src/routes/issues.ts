import { IssueStatus, Priority, Severity } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../auth.js";
import { prisma } from "../db.js";
import {
	hasProjectAccess,
	pageResult,
	pagination,
	recordActivity,
	transitions,
} from "../domain.js";

export const issuesRouter = Router();
issuesRouter.use(requireAuth);
const issueInput = z.object({
	title: z.string().trim().min(3).max(180),
	description: z.string().max(8000).default(""),
	projectId: z.string().min(1),
	priority: z.nativeEnum(Priority).default(Priority.MEDIUM),
	severity: z.nativeEnum(Severity).default(Severity.MEDIUM),
	assigneeId: z.string().nullable().optional(),
});
const includeDetails = {
	project: { select: { id: true, key: true, name: true } },
	assignee: { select: { id: true, name: true } },
	reporter: { select: { id: true, name: true } },
	_count: { select: { comments: true, history: true } },
} as const;

issuesRouter.get("/", async (req, res) => {
	const { page, pageSize, skip, take } = pagination(
		req.query as Record<string, unknown>,
	);
	const projectId =
		typeof req.query.projectId === "string" ? req.query.projectId : undefined;
	if (
		projectId &&
		!(await hasProjectAccess(projectId, req.user!.id, req.user!.role))
	)
		return res.status(404).json({ error: "Proyecto no encontrado." });
	const status =
		typeof req.query.status === "string" &&
		Object.values(IssueStatus).includes(req.query.status as IssueStatus)
			? (req.query.status as IssueStatus)
			: undefined;
	const priority =
		typeof req.query.priority === "string" &&
		Object.values(Priority).includes(req.query.priority as Priority)
			? (req.query.priority as Priority)
			: undefined;
	const assigneeId =
		typeof req.query.assigneeId === "string" ? req.query.assigneeId : undefined;
	const search =
		typeof req.query.search === "string" ? req.query.search.trim() : "";
	const where = {
		...(projectId ? { projectId } : {}),
		...(status ? { status } : {}),
		...(priority ? { priority } : {}),
		...(assigneeId ? { assigneeId } : {}),
		...(search
			? {
					OR: [
						{ title: { contains: search, mode: "insensitive" as const } },
						{ code: { contains: search, mode: "insensitive" as const } },
					],
				}
			: {}),
		...(req.user!.role === "ADMIN"
			? {}
			: { project: { members: { some: { userId: req.user!.id } } } }),
	};
	const [items, total] = await Promise.all([
		prisma.issue.findMany({
			where,
			skip,
			take,
			orderBy: { updatedAt: "desc" },
			include: includeDetails,
		}),
		prisma.issue.count({ where }),
	]);
	res.json(pageResult(items, total, page, pageSize));
});

issuesRouter.post("/", async (req, res) => {
	const input = issueInput.parse(req.body);
	if (!(await hasProjectAccess(input.projectId, req.user!.id, req.user!.role)))
		return res.status(404).json({ error: "Proyecto no encontrado." });
	if (
		input.assigneeId &&
		!(await prisma.membership.findUnique({
			where: {
				userId_projectId: {
					userId: input.assigneeId,
					projectId: input.projectId,
				},
			},
			select: { userId: true },
		}))
	)
		return res
			.status(422)
			.json({ error: "El responsable debe pertenecer al proyecto." });
	const code = `QF-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
	const issue = await prisma.$transaction(async (tx) => {
		const created = await tx.issue.create({
			data: { ...input, code, reporterId: req.user!.id },
			include: includeDetails,
		});
		await tx.activity.create({
			data: {
				actorId: req.user!.id,
				action: "created",
				entity: "issue",
				entityId: created.id,
				summary: `Registró ${created.code}: ${created.title}`,
				projectId: created.projectId,
			},
		});
		return created;
	});
	res.status(201).json({ issue });
});

issuesRouter.get("/:issueId", async (req, res) => {
	const issue = await prisma.issue.findUnique({
		where: { id: req.params.issueId },
		include: {
			...includeDetails,
			comments: {
				orderBy: { createdAt: "asc" },
				include: { author: { select: { id: true, name: true } } },
			},
			history: {
				orderBy: { createdAt: "desc" },
				include: { actor: { select: { id: true, name: true } } },
			},
		},
	});
	if (
		!issue ||
		!(await hasProjectAccess(issue.projectId, req.user!.id, req.user!.role))
	)
		return res.status(404).json({ error: "Incidencia no encontrada." });
	res.json({ issue });
});

issuesRouter.patch("/:issueId", async (req, res) => {
	const input = z
		.object({
			title: z.string().trim().min(3).max(180).optional(),
			description: z.string().max(8000).optional(),
			priority: z.nativeEnum(Priority).optional(),
			severity: z.nativeEnum(Severity).optional(),
			assigneeId: z.string().nullable().optional(),
		})
		.parse(req.body);
	const current = await prisma.issue.findUnique({
		where: { id: req.params.issueId },
	});
	if (
		!current ||
		!(await hasProjectAccess(current.projectId, req.user!.id, req.user!.role))
	)
		return res.status(404).json({ error: "Incidencia no encontrada." });
	if (
		input.assigneeId &&
		!(await prisma.membership.findUnique({
			where: {
				userId_projectId: {
					userId: input.assigneeId,
					projectId: current.projectId,
				},
			},
			select: { userId: true },
		}))
	)
		return res
			.status(422)
			.json({ error: "El responsable debe pertenecer al proyecto." });
	const issue = await prisma.$transaction(async (tx) => {
		const updated = await tx.issue.update({
			where: { id: current.id },
			data: input,
			include: includeDetails,
		});
		await tx.activity.create({
			data: {
				actorId: req.user!.id,
				action: "updated",
				entity: "issue",
				entityId: current.id,
				summary: `Actualizó ${current.code}`,
				projectId: current.projectId,
			},
		});
		if (
			input.assigneeId !== undefined &&
			input.assigneeId !== current.assigneeId
		)
			await tx.issueHistory.create({
				data: {
					issueId: current.id,
					actorId: req.user!.id,
					field: "assignee",
					fromValue: current.assigneeId,
					toValue: input.assigneeId ?? "unassigned",
				},
			});
		return updated;
	});
	res.json({ issue });
});

issuesRouter.patch("/:issueId/status", async (req, res) => {
	const { status } = z
		.object({ status: z.nativeEnum(IssueStatus) })
		.parse(req.body);
	const current = await prisma.issue.findUnique({
		where: { id: req.params.issueId },
	});
	if (
		!current ||
		!(await hasProjectAccess(current.projectId, req.user!.id, req.user!.role))
	)
		return res.status(404).json({ error: "Incidencia no encontrada." });
	if (!transitions[current.status].includes(status))
		return res.status(422).json({
			error: `No se permite la transición ${current.status} → ${status}.`,
		});
	const issue = await prisma.$transaction(async (tx) => {
		const updated = await tx.issue.update({
			where: { id: current.id },
			data: { status },
			include: includeDetails,
		});
		await tx.issueHistory.create({
			data: {
				issueId: current.id,
				actorId: req.user!.id,
				field: "status",
				fromValue: current.status,
				toValue: status,
			},
		});
		await tx.activity.create({
			data: {
				actorId: req.user!.id,
				action: "status_changed",
				entity: "issue",
				entityId: current.id,
				summary: `Cambió ${current.code} a ${status}`,
				projectId: current.projectId,
			},
		});
		return updated;
	});
	res.json({ issue });
});

issuesRouter.post("/:issueId/comments", async (req, res) => {
	const { body } = z
		.object({ body: z.string().trim().min(1).max(4000) })
		.parse(req.body);
	const issue = await prisma.issue.findUnique({
		where: { id: req.params.issueId },
		select: { id: true, code: true, projectId: true },
	});
	if (
		!issue ||
		!(await hasProjectAccess(issue.projectId, req.user!.id, req.user!.role))
	)
		return res.status(404).json({ error: "Incidencia no encontrada." });
	const comment = await prisma.comment.create({
		data: { issueId: issue.id, authorId: req.user!.id, body },
		include: { author: { select: { id: true, name: true } } },
	});
	await recordActivity({
		actorId: req.user!.id,
		action: "commented",
		entity: "issue",
		entityId: issue.id,
		summary: `Comentó en ${issue.code}`,
		projectId: issue.projectId,
	});
	res.status(201).json({ comment });
});
