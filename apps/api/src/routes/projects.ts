import { MembershipRole, ProjectStatus, Role } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../auth.js";
import { prisma } from "../db.js";
import {
	hasProjectAccess,
	pageResult,
	pagination,
	recordActivity,
} from "../domain.js";

export const projectsRouter = Router();
projectsRouter.use(requireAuth);
const projectInput = z.object({
	name: z.string().trim().min(2).max(120),
	key: z
		.string()
		.trim()
		.min(2)
		.max(10)
		.regex(/^[A-Za-z][A-Za-z0-9]+$/),
	description: z.string().max(2000).default(""),
	startDate: z.coerce.date().optional(),
	status: z.nativeEnum(ProjectStatus).default(ProjectStatus.ACTIVE),
});

projectsRouter.get("/", async (req, res) => {
	const { page, pageSize, skip, take } = pagination(
		req.query as Record<string, unknown>,
	);
	const search =
		typeof req.query.search === "string" ? req.query.search.trim() : "";
	const status =
		typeof req.query.status === "string" &&
		Object.values(ProjectStatus).includes(req.query.status as ProjectStatus)
			? (req.query.status as ProjectStatus)
			: undefined;
	const where = {
		...(status ? { status } : {}),
		...(search
			? {
					OR: [
						{ name: { contains: search, mode: "insensitive" as const } },
						{ key: { contains: search, mode: "insensitive" as const } },
					],
				}
			: {}),
		...(req.user!.role === Role.ADMIN
			? {}
			: { members: { some: { userId: req.user!.id } } }),
	};
	const [items, total] = await Promise.all([
		prisma.project.findMany({
			where,
			skip,
			take,
			orderBy: { updatedAt: "desc" },
			include: {
				owner: { select: { id: true, name: true } },
				_count: { select: { members: true, issues: true, testCases: true } },
			},
		}),
		prisma.project.count({ where }),
	]);
	res.json(pageResult(items, total, page, pageSize));
});

projectsRouter.post("/", async (req, res) => {
	const input = projectInput.parse(req.body);
	const project = await prisma.$transaction(async (tx) => {
		const created = await tx.project.create({
			data: {
				...input,
				ownerId: req.user!.id,
				members: {
					create: { userId: req.user!.id, role: MembershipRole.OWNER },
				},
			},
			include: { owner: { select: { id: true, name: true } }, members: true },
		});
		await tx.activity.create({
			data: {
				actorId: req.user!.id,
				action: "created",
				entity: "project",
				entityId: created.id,
				summary: `Creó el proyecto ${input.name}`,
				projectId: created.id,
			},
		});
		return created;
	});
	res.status(201).json({ project });
});

projectsRouter.get("/:projectId", async (req, res) => {
	if (
		!(await hasProjectAccess(
			req.params.projectId,
			req.user!.id,
			req.user!.role,
		))
	)
		return res.status(404).json({ error: "Proyecto no encontrado." });
	const project = await prisma.project.findUnique({
		where: { id: req.params.projectId },
		include: {
			owner: { select: { id: true, name: true } },
			members: {
				include: {
					user: { select: { id: true, name: true, email: true, role: true } },
				},
			},
			_count: { select: { issues: true, testCases: true } },
		},
	});
	if (!project)
		return res.status(404).json({ error: "Proyecto no encontrado." });
	res.json({ project });
});

projectsRouter.patch("/:projectId", async (req, res) => {
	if (
		!(await hasProjectAccess(
			req.params.projectId,
			req.user!.id,
			req.user!.role,
		))
	)
		return res.status(404).json({ error: "Proyecto no encontrado." });
	const input = projectInput.partial().parse(req.body);
	const project = await prisma.project.update({
		where: { id: req.params.projectId },
		data: input,
	});
	await recordActivity({
		actorId: req.user!.id,
		action: "updated",
		entity: "project",
		entityId: project.id,
		summary: `Actualizó el proyecto ${project.name}`,
		projectId: project.id,
	});
	res.json({ project });
});

projectsRouter.post("/:projectId/members", async (req, res) => {
	if (
		!(await hasProjectAccess(
			req.params.projectId,
			req.user!.id,
			req.user!.role,
		))
	)
		return res.status(404).json({ error: "Proyecto no encontrado." });
	const input = z
		.object({
			email: z.email(),
			role: z.nativeEnum(MembershipRole).default(MembershipRole.DEVELOPER),
		})
		.parse(req.body);
	const user = await prisma.user.findUnique({
		where: { email: input.email.toLowerCase().trim() },
		select: { id: true, name: true, email: true },
	});
	if (!user)
		return res
			.status(404)
			.json({ error: "No existe un usuario con ese correo." });
	const member = await prisma.membership.upsert({
		where: {
			userId_projectId: { userId: user.id, projectId: req.params.projectId },
		},
		create: {
			userId: user.id,
			projectId: req.params.projectId,
			role: input.role,
		},
		update: { role: input.role },
		include: { user: { select: { id: true, name: true, email: true } } },
	});
	await recordActivity({
		actorId: req.user!.id,
		action: "assigned",
		entity: "membership",
		entityId: user.id,
		summary: `Asignó a ${user.name} al proyecto`,
		projectId: req.params.projectId,
	});
	res.status(201).json({ member });
});

projectsRouter.delete("/:projectId", async (req, res) => {
	if (req.user!.role !== Role.ADMIN)
		return res
			.status(403)
			.json({ error: "Solo un administrador puede archivar proyectos." });
	const project = await prisma.project.update({
		where: { id: req.params.projectId },
		data: { status: ProjectStatus.ARCHIVED },
	});
	await recordActivity({
		actorId: req.user!.id,
		action: "archived",
		entity: "project",
		entityId: project.id,
		summary: `Archivó el proyecto ${project.name}`,
		projectId: project.id,
	});
	res.status(204).end();
});
