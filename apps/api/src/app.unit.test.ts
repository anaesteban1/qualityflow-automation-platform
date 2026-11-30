import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { app } from "./app.js";
import { prisma } from "./db.js";

afterEach(() => vi.restoreAllMocks());

describe("API health and request validation", () => {
	it("reports the API service as healthy", async () => {
		vi.spyOn(prisma, "$queryRaw").mockResolvedValue([{ ok: 1 }] as never);
		const response = await request(app).get("/api/health");
		expect(response.status).toBe(200);
		expect(response.body).toMatchObject({
			status: "ok",
			service: "qualityflow-api",
			database: "connected",
		});
		expect(response.body.timestamp).toEqual(expect.any(String));
	});

	it("marks the readiness endpoint unavailable if PostgreSQL cannot be reached", async () => {
		vi.spyOn(prisma, "$queryRaw").mockRejectedValue(
			new Error("database offline"),
		);
		const response = await request(app).get("/api/health");
		expect(response.status).toBe(503);
		expect(response.body).toMatchObject({
			status: "unavailable",
			database: "disconnected",
		});
	});

	it("returns a structured validation error for invalid registration data", async () => {
		const response = await request(app)
			.post("/api/auth/register")
			.send({ email: "bad", password: "short", name: "" });
		expect(response.status).toBe(400);
		expect(response.body.error).toBe("Datos inválidos");
		expect(response.body.details.length).toBeGreaterThan(0);
	});

	it("returns a stable JSON response for unknown routes", async () => {
		const response = await request(app).get("/api/does-not-exist");
		expect(response.status).toBe(404);
		expect(response.body).toEqual({ error: "Recurso no encontrado" });
	});
});
