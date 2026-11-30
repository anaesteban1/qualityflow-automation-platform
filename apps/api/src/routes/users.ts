import { Role } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireRole } from "../auth.js";
import { prisma } from "../db.js";
import { pageResult, pagination, recordActivity } from "../domain.js";

export const usersRouter = Router();
usersRouter.use(requireAuth);

usersRouter.get("/me", (req, res) => res.json({ user: req.user }));
usersRouter.patch("/me", async (req, res) => {
	const input = z
		.object({ name: z.string().trim().min(2).max(80) })
		.parse(req.body);
	const user = await prisma.user.update({
		where: { id: req.user!.id },
		data: input,
		select: { id: true, name: true, email: true, role: true, createdAt: true },
	});
	await recordActivity({
		actorId: user.id,
		action: "updated",
		entity: "user",
		entityId: user.id,
		summary: "Actualizó su perfil",
	});
	res.json({ user });
});

usersRouter.get("/directory", async (req, res) => {
	const projectId =
		typeof req.query.projectId === "string" ? req.query.projectId : undefined;
	if (
		projectId &&
		req.user!.role !== Role.ADMIN &&
		!(await prisma.membership.findUnique({
			where: { userId_projectId: { userId: req.user!.id, projectId } },
			select: { userId: true },
		}))
	)
		return res.status(404).json({ error: "Proyecto no encontrado." });
	const users = await prisma.user.findMany({
		where: {
			active: true,
			...(projectId
				? { memberships: { some: { projectId } } }
				: req.user!.role === Role.ADMIN
					? {}
					: {
							memberships: {
								some: {
									project: { members: { some: { userId: req.user!.id } } },
								},
							},
						}),
		},
		select: { id: true, name: true, role: true },
		orderBy: { name: "asc" },
	});
	res.json({ items: users });
});

usersRouter.get("/", requireRole(Role.ADMIN), async (req, res) => {
	const { page, pageSize, skip, take } = pagination(
		req.query as Record<string, unknown>,
	);
	const search =
		typeof req.query.search === "string" ? req.query.search.trim() : "";
	const where = search
		? {
				OR: [
					{ name: { contains: search, mode: "insensitive" as const } },
					{ email: { contains: search, mode: "insensitive" as const } },
				],
			}
		: {};
	const [items, total] = await Promise.all([
		prisma.user.findMany({
			where,
			skip,
			take,
			orderBy: { createdAt: "desc" },
			select: {
				id: true,
				name: true,
				email: true,
				role: true,
				active: true,
				createdAt: true,
				_count: { select: { memberships: true } },
			},
		}),
		prisma.user.count({ where }),
	]);
	res.json(pageResult(items, total, page, pageSize));
});

usersRouter.patch(
	"/:userId/role",
	requireRole(Role.ADMIN),
	async (req, res) => {
		const { role } = z.object({ role: z.nativeEnum(Role) }).parse(req.body);
		const userId = req.params.userId as string;
		if (userId === req.user!.id && role !== Role.ADMIN)
			return res
				.status(422)
				.json({ error: "No puedes quitarte el rol de administrador." });
		const user = await prisma.user.update({
			where: { id: userId },
			data: { role },
			select: { id: true, name: true, email: true, role: true, active: true },
		});
		await recordActivity({
			actorId: req.user!.id,
			action: "role_changed",
			entity: "user",
			entityId: user.id,
			summary: `Cambió el rol de ${user.name} a ${role}`,
		});
		res.json({ user });
	},
);

usersRouter.patch(
	"/:userId/active",
	requireRole(Role.ADMIN),
	async (req, res) => {
		const { active } = z.object({ active: z.boolean() }).parse(req.body);
		const userId = req.params.userId as string;
		if (userId === req.user!.id && !active)
			return res
				.status(422)
				.json({ error: "No puedes desactivar tu propia cuenta." });
		const user = await prisma.user.update({
			where: { id: userId },
			data: { active },
			select: { id: true, name: true, email: true, role: true, active: true },
		});
		await recordActivity({
			actorId: req.user!.id,
			action: active ? "activated" : "deactivated",
			entity: "user",
			entityId: user.id,
			summary: `${active ? "Activó" : "Desactivó"} la cuenta de ${user.name}`,
		});
		res.json({ user });
	},
);
