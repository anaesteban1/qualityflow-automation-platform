import { Role } from "@prisma/client";
import bcrypt from "bcryptjs";
import { prisma } from "./db.js";

export async function bootstrapAdmin(
	env: NodeJS.ProcessEnv = process.env,
): Promise<"omitted" | "existing" | "created"> {
	const email = env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
	const password = env.BOOTSTRAP_ADMIN_PASSWORD;
	const name = env.BOOTSTRAP_ADMIN_NAME?.trim();
	if (!email && !password && !name) return "omitted";
	if (!email || !password || !name || password.length < 14) {
		throw new Error(
			"Define los tres valores de bootstrap; la contraseña debe tener al menos 14 caracteres.",
		);
	}

	const passwordHash = await bcrypt.hash(password, 12);
	return prisma.$transaction(async (transaction) => {
		// A restart must never reset a password, promote or reactivate an existing user.
		const inserted = await transaction.user.createMany({
			data: [{ name, email, passwordHash, role: Role.ADMIN }],
			skipDuplicates: true,
		});
		if (inserted.count === 0) return "existing";
		const user = await transaction.user.findUniqueOrThrow({ where: { email } });
		await transaction.activity.create({
			data: {
				actorId: user.id,
				action: "bootstrap_admin",
				entity: "user",
				entityId: user.id,
				summary: "Administrador inicial creado",
			},
		});
		return "created";
	});
}
