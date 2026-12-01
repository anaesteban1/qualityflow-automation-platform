import { afterEach, describe, expect, it, vi } from "vitest";
import { bootstrapAdmin } from "./bootstrap.js";
import { prisma } from "./db.js";

afterEach(() => vi.restoreAllMocks());

describe("bootstrap configuration", () => {
	it("leaves the database untouched when bootstrap is not configured", async () => {
		const transaction = vi.spyOn(prisma, "$transaction");
		await expect(bootstrapAdmin({})).resolves.toBe("omitted");
		expect(transaction).not.toHaveBeenCalled();
	});

	it.each([
		{
			BOOTSTRAP_ADMIN_NAME: "Admin",
			BOOTSTRAP_ADMIN_PASSWORD: "ValidTestPassword!123",
		},
		{
			BOOTSTRAP_ADMIN_EMAIL: "admin@qualityflow.test",
			BOOTSTRAP_ADMIN_PASSWORD: "ValidTestPassword!123",
		},
		{
			BOOTSTRAP_ADMIN_EMAIL: "admin@qualityflow.test",
			BOOTSTRAP_ADMIN_NAME: "Admin",
		},
		{
			BOOTSTRAP_ADMIN_EMAIL: "admin@qualityflow.test",
			BOOTSTRAP_ADMIN_NAME: "Admin",
			BOOTSTRAP_ADMIN_PASSWORD: "short",
		},
	])(
		"rejects incomplete or weak configuration without database writes: %j",
		async (env) => {
			const transaction = vi.spyOn(prisma, "$transaction");
			await expect(bootstrapAdmin(env)).rejects.toThrow(
				"la contraseña debe tener al menos 14 caracteres",
			);
			expect(transaction).not.toHaveBeenCalled();
		},
	);
});
