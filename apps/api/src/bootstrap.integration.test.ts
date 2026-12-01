import { Role } from "@prisma/client";
import bcrypt from "bcryptjs";
import { afterAll, describe, expect, it } from "vitest";
import { bootstrapAdmin } from "./bootstrap.js";
import { prisma } from "./db.js";

describe.skipIf(!process.env.DATABASE_URL)(
	"persistent administrative bootstrap",
	() => {
		const suffix = `${Date.now()}-${process.pid}`;
		const emails: [string, string] = [
			`bootstrap-${suffix}@qualityflow.test`,
			`existing-${suffix}@qualityflow.test`,
		];

		it("creates one administrator and preserves changed credentials, profile, role and status on restart", async () => {
			const env = {
				BOOTSTRAP_ADMIN_EMAIL: `  ${emails[0].toUpperCase()}  `,
				BOOTSTRAP_ADMIN_PASSWORD: "InitialBootstrap!123",
				BOOTSTRAP_ADMIN_NAME: " Initial Admin ",
			};
			await expect(bootstrapAdmin(env)).resolves.toBe("created");
			const created = await prisma.user.findUniqueOrThrow({
				where: { email: emails[0] },
			});
			expect(created).toMatchObject({
				email: emails[0],
				name: "Initial Admin",
				role: Role.ADMIN,
				active: true,
			});
			expect(
				await bcrypt.compare(
					env.BOOTSTRAP_ADMIN_PASSWORD,
					created.passwordHash,
				),
			).toBe(true);
			const changedHash = await bcrypt.hash("ChangedPassword!123", 4);
			await prisma.user.update({
				where: { id: created.id },
				data: {
					name: "Edited profile",
					passwordHash: changedHash,
					role: Role.QA,
					active: false,
				},
			});
			await expect(
				bootstrapAdmin({
					...env,
					BOOTSTRAP_ADMIN_PASSWORD: "DifferentBootstrap!123",
					BOOTSTRAP_ADMIN_NAME: "New bootstrap name",
				}),
			).resolves.toBe("existing");
			const preserved = await prisma.user.findUniqueOrThrow({
				where: { id: created.id },
			});
			expect(preserved).toMatchObject({
				name: "Edited profile",
				passwordHash: changedHash,
				role: Role.QA,
				active: false,
			});
			expect(await prisma.user.count({ where: { email: emails[0] } })).toBe(1);
			expect(
				await prisma.activity.count({
					where: { actorId: created.id, action: "bootstrap_admin" },
				}),
			).toBe(1);
		});

		it("does not promote or overwrite an existing developer with the bootstrap email", async () => {
			const passwordHash = await bcrypt.hash("ExistingPassword!123", 4);
			const existing = await prisma.user.create({
				data: {
					email: emails[1],
					name: "Existing developer",
					passwordHash,
					role: Role.DEVELOPER,
					active: false,
				},
			});
			await expect(
				bootstrapAdmin({
					BOOTSTRAP_ADMIN_EMAIL: emails[1],
					BOOTSTRAP_ADMIN_PASSWORD: "BootstrapPassword!123",
					BOOTSTRAP_ADMIN_NAME: "Admin",
				}),
			).resolves.toBe("existing");
			expect(
				await prisma.user.findUniqueOrThrow({ where: { id: existing.id } }),
			).toEqual(existing);
			expect(
				await prisma.activity.count({ where: { actorId: existing.id } }),
			).toBe(0);
		});

		afterAll(async () => {
			const fixtures = await prisma.user.findMany({
				where: { email: { in: emails } },
				select: { id: true },
			});
			await prisma.activity.deleteMany({
				where: { actorId: { in: fixtures.map((user) => user.id) } },
			});
			await prisma.user.deleteMany({ where: { email: { in: emails } } });
			await prisma.$disconnect();
		});
	},
);
