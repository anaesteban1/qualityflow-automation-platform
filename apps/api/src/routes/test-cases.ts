import { Priority, TestResult } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../auth.js";
import { prisma } from "../db.js";
import { hasProjectAccess, pageResult, pagination } from "../domain.js";

export const testCasesRouter = Router();
testCasesRouter.use(requireAuth);
const stepInput = z.object({
	instruction: z.string().trim().min(1).max(1000),
	expected: z.string().max(1000).default(""),
});
const caseInput = z.object({
	title: z.string().trim().min(3).max(180),
	description: z.string().max(4000).default(""),
	preconditions: z.string().max(3000).default(""),
	expectedResult: z.string().trim().min(1).max(3000),
	priority: z.nativeEnum(Priority).default(Priority.MEDIUM),
	projectId: z.string(),
	steps: z.array(stepInput).max(50).default([]),
});

testCasesRouter.get("/", async (req, res) => {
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
	const where = {
		...(projectId ? { projectId } : {}),
		...(req.user!.role === "ADMIN"
			? {}
			: { project: { members: { some: { userId: req.user!.id } } } }),
	};
	const [items, total] = await Promise.all([
		prisma.testCase.findMany({
			where,
			skip,
			take,
			orderBy: { updatedAt: "desc" },
			include: {
				project: { select: { id: true, key: true, name: true } },
				steps: { orderBy: { position: "asc" } },
				_count: { select: { executions: true } },
			},
		}),
		prisma.testCase.count({ where }),
	]);
	res.json(pageResult(items, total, page, pageSize));
});

testCasesRouter.post("/", async (req, res) => {
	const input = caseInput.parse(req.body);
	if (!(await hasProjectAccess(input.projectId, req.user!.id, req.user!.role)))
		return res.status(404).json({ error: "Proyecto no encontrado." });
	const code = `TC-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
	const testCase = await prisma.$transaction(async (tx) => {
		const created = await tx.testCase.create({
			data: {
				...input,
				code,
				steps: {
					create: input.steps.map((step, index) => ({
						...step,
						position: index + 1,
					})),
				},
			},
			include: { steps: { orderBy: { position: "asc" } } },
		});
		await tx.activity.create({
			data: {
				actorId: req.user!.id,
				action: "created",
				entity: "test_case",
				entityId: created.id,
				summary: `Creó el caso ${created.code}: ${created.title}`,
				projectId: created.projectId,
			},
		});
		return created;
	});
	res.status(201).json({ testCase });
});

testCasesRouter.get("/:testCaseId", async (req, res) => {
	const testCase = await prisma.testCase.findUnique({
		where: { id: req.params.testCaseId },
		include: {
			project: { select: { id: true, key: true, name: true } },
			steps: { orderBy: { position: "asc" } },
			executions: {
				orderBy: { executedAt: "desc" },
				include: {
					executor: { select: { id: true, name: true } },
					issue: { select: { id: true, code: true, title: true } },
				},
			},
		},
	});
	if (
		!testCase ||
		!(await hasProjectAccess(testCase.projectId, req.user!.id, req.user!.role))
	)
		return res.status(404).json({ error: "Caso de prueba no encontrado." });
	res.json({ testCase });
});

testCasesRouter.patch("/:testCaseId", async (req, res) => {
	const input = caseInput.omit({ projectId: true }).partial().parse(req.body);
	const current = await prisma.testCase.findUnique({
		where: { id: req.params.testCaseId },
		select: { id: true, projectId: true },
	});
	if (
		!current ||
		!(await hasProjectAccess(current.projectId, req.user!.id, req.user!.role))
	)
		return res.status(404).json({ error: "Caso de prueba no encontrado." });
	const testCase = await prisma.$transaction(async (tx) => {
		const { steps, ...fields } = input;
		const updated = await tx.testCase.update({
			where: { id: current.id },
			data: {
				...fields,
				...(steps
					? {
							steps: {
								deleteMany: {},
								create: steps.map((step, index) => ({
									...step,
									position: index + 1,
								})),
							},
						}
					: {}),
			},
			include: { steps: { orderBy: { position: "asc" } } },
		});
		await tx.activity.create({
			data: {
				actorId: req.user!.id,
				action: "updated",
				entity: "test_case",
				entityId: current.id,
				summary: `Actualizó el caso ${updated.code}`,
				projectId: current.projectId,
			},
		});
		return updated;
	});
	res.json({ testCase });
});

testCasesRouter.post("/:testCaseId/executions", async (req, res) => {
	const input = z
		.object({
			result: z
				.nativeEnum(TestResult)
				.refine((value) => value !== TestResult.NOT_RUN),
			notes: z.string().max(4000).default(""),
			issueId: z.string().optional(),
		})
		.parse(req.body);
	const testCase = await prisma.testCase.findUnique({
		where: { id: req.params.testCaseId },
		select: { id: true, code: true, projectId: true },
	});
	if (
		!testCase ||
		!(await hasProjectAccess(testCase.projectId, req.user!.id, req.user!.role))
	)
		return res.status(404).json({ error: "Caso de prueba no encontrado." });
	if (input.issueId && input.result !== TestResult.FAILED)
		return res.status(422).json({
			error: "Solo una ejecución fallida puede asociarse con una incidencia.",
		});
	if (input.issueId) {
		const linked = await prisma.issue.findFirst({
			where: { id: input.issueId, projectId: testCase.projectId },
		});
		if (!linked)
			return res
				.status(422)
				.json({ error: "La incidencia debe pertenecer al mismo proyecto." });
	}
	const execution = await prisma.$transaction(async (tx) => {
		const created = await tx.testExecution.create({
			data: { ...input, testCaseId: testCase.id, executorId: req.user!.id },
			include: {
				executor: { select: { id: true, name: true } },
				issue: { select: { id: true, code: true } },
			},
		});
		await tx.activity.create({
			data: {
				actorId: req.user!.id,
				action: "executed",
				entity: "test_case",
				entityId: testCase.id,
				summary: `Ejecutó ${testCase.code}: ${input.result}`,
				projectId: testCase.projectId,
			},
		});
		return created;
	});
	res.status(201).json({ execution });
});
