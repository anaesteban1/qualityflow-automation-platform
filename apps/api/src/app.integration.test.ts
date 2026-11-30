import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { app } from "./app.js";
import { prisma } from "./db.js";

const enabled = Boolean(process.env.DATABASE_URL);
describe.skipIf(!enabled)("persisted quality workflow", () => {
	const stamp = `${Date.now()}`;
	const email = `integration-${stamp}@qualityflow.test`;
	let cookie: string;
	let projectId: string;
	let issueId: string;
	let testCaseId: string;

	beforeAll(async () => {
		const registered = await request(app).post("/api/auth/register").send({
			name: "Integration User",
			email,
			password: "QualityFlowTest!123",
		});
		expect(registered.status).toBe(201);
		const sessionCookie = registered.headers["set-cookie"]?.[0];
		expect(sessionCookie).toBeDefined();
		cookie = sessionCookie?.split(";")[0] ?? "";
		const createdProject = await request(app)
			.post("/api/projects")
			.set("Cookie", cookie)
			.send({
				name: "Integration project",
				key: `IT${stamp.slice(-6)}`,
				description: "Isolated integration fixture",
			});
		expect(createdProject.status).toBe(201);
		projectId = createdProject.body.project.id;
	});

	it("persists issues, validates transitions, and records execution history for the dashboard", async () => {
		const createdIssue = await request(app)
			.post("/api/issues")
			.set("Cookie", cookie)
			.send({
				projectId,
				title: "Integration defect",
				description: "A real test fixture",
				priority: "HIGH",
				severity: "MEDIUM",
			});
		expect(createdIssue.status).toBe(201);
		issueId = createdIssue.body.issue.id;
		expect(createdIssue.body.issue.code).toMatch(/^QF-/);

		const invalidTransition = await request(app)
			.patch(`/api/issues/${issueId}/status`)
			.set("Cookie", cookie)
			.send({ status: "RESOLVED" });
		expect(invalidTransition.status).toBe(422);
		const transition = await request(app)
			.patch(`/api/issues/${issueId}/status`)
			.set("Cookie", cookie)
			.send({ status: "IN_PROGRESS" });
		expect(transition.status).toBe(200);
		expect(transition.body.issue.status).toBe("IN_PROGRESS");

		const createdCase = await request(app)
			.post("/api/test-cases")
			.set("Cookie", cookie)
			.send({
				projectId,
				title: "Integration smoke case",
				expectedResult: "The flow is recorded",
				steps: [{ instruction: "Run the sample step" }],
			});
		expect(createdCase.status).toBe(201);
		testCaseId = createdCase.body.testCase.id;
		const execution = await request(app)
			.post(`/api/test-cases/${testCaseId}/executions`)
			.set("Cookie", cookie)
			.send({
				result: "FAILED",
				notes: "Expected failure for fixture",
				issueId,
			});
		expect(execution.status).toBe(201);
		expect(execution.body.execution.issue.id).toBe(issueId);

		const dashboard = await request(app)
			.get("/api/dashboard")
			.set("Cookie", cookie);
		expect(dashboard.status).toBe(200);
		expect(dashboard.body.metrics).toMatchObject({
			projects: 1,
			openIssues: 1,
			totalTestCases: 1,
			failedExecutions: 1,
		});

		const details = await request(app)
			.get(`/api/issues/${issueId}`)
			.set("Cookie", cookie);
		expect(details.body.issue.history).toHaveLength(1);
	});

	afterAll(async () => {
		const user = await prisma.user.findUnique({
			where: { email },
			select: { id: true },
		});
		if (user) await prisma.activity.deleteMany({ where: { actorId: user.id } });
		if (projectId)
			await prisma.project
				.delete({ where: { id: projectId } })
				.catch(() => undefined);
		if (email)
			await prisma.user.delete({ where: { email } }).catch(() => undefined);
		await prisma.$disconnect();
	});
});
