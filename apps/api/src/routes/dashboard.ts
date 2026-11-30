import { IssueStatus, TestResult } from "@prisma/client";
import { Router } from "express";
import { requireAuth } from "../auth.js";
import { prisma } from "../db.js";

export const dashboardRouter = Router();
dashboardRouter.use(requireAuth);

dashboardRouter.get("/", async (req, res) => {
	const projectScope =
		req.user!.role === "ADMIN"
			? {}
			: { project: { members: { some: { userId: req.user!.id } } } };
	const executionScope =
		req.user!.role === "ADMIN"
			? {}
			: {
					testCase: {
						project: { members: { some: { userId: req.user!.id } } },
					},
				};
	const activityScope =
		req.user!.role === "ADMIN"
			? {}
			: {
					OR: [
						{ project: { members: { some: { userId: req.user!.id } } } },
						{ projectId: null, actorId: req.user!.id },
					],
				};
	const since = new Date(Date.now() - 29 * 24 * 60 * 60 * 1000);
	const [
		projects,
		openIssues,
		resolvedIssues,
		totalTestCases,
		passedExecutions,
		failedExecutions,
		severityGroups,
		recentExecutions,
		activity,
	] = await Promise.all([
		prisma.project.count({
			where: {
				...(req.user!.role === "ADMIN"
					? {}
					: { members: { some: { userId: req.user!.id } } }),
				status: { not: "ARCHIVED" },
			},
		}),
		prisma.issue.count({
			where: {
				...projectScope,
				status: {
					in: [
						IssueStatus.OPEN,
						IssueStatus.IN_PROGRESS,
						IssueStatus.IN_REVIEW,
					],
				},
			},
		}),
		prisma.issue.count({
			where: {
				...projectScope,
				status: { in: [IssueStatus.RESOLVED, IssueStatus.CLOSED] },
			},
		}),
		prisma.testCase.count({ where: projectScope }),
		prisma.testExecution.count({
			where: { ...executionScope, result: TestResult.PASSED },
		}),
		prisma.testExecution.count({
			where: { ...executionScope, result: TestResult.FAILED },
		}),
		prisma.issue.groupBy({
			by: ["severity"],
			where: {
				...projectScope,
				status: {
					in: [
						IssueStatus.OPEN,
						IssueStatus.IN_PROGRESS,
						IssueStatus.IN_REVIEW,
					],
				},
			},
			_count: { _all: true },
		}),
		prisma.testExecution.findMany({
			where: { ...executionScope, executedAt: { gte: since } },
			select: { result: true, executedAt: true },
			orderBy: { executedAt: "asc" },
		}),
		prisma.activity.findMany({
			where: activityScope,
			take: 12,
			orderBy: { createdAt: "desc" },
			include: {
				actor: { select: { id: true, name: true } },
				project: { select: { id: true, name: true, key: true } },
			},
		}),
	]);
	const allExecutions = passedExecutions + failedExecutions;
	const trend = Array.from({ length: 30 }, (_, index) => {
		const date = new Date(Date.now() - (29 - index) * 86400000);
		const key = date.toISOString().slice(0, 10);
		const day = recentExecutions.filter(
			(execution) => execution.executedAt.toISOString().slice(0, 10) === key,
		);
		return {
			date: key,
			passed: day.filter((item) => item.result === TestResult.PASSED).length,
			failed: day.filter((item) => item.result === TestResult.FAILED).length,
		};
	});
	res.json({
		metrics: {
			projects,
			openIssues,
			resolvedIssues,
			totalTestCases,
			passedExecutions,
			failedExecutions,
			successRate: allExecutions
				? Math.round((passedExecutions / allExecutions) * 1000) / 10
				: 0,
		},
		severity: severityGroups.map((entry) => ({
			severity: entry.severity,
			count: entry._count._all,
		})),
		trend,
		activity,
	});
});
