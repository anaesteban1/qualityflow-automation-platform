import "dotenv/config";
import { bootstrapAdmin } from "../src/bootstrap.js";
import { prisma } from "../src/db.js";

async function main() {
	const result = await bootstrapAdmin();
	console.log(
		{
			omitted: "Bootstrap administrativo no configurado; sin cambios.",
			existing: "La cuenta de bootstrap ya existe; se conserva sin cambios.",
			created: "Administrador inicial creado.",
		}[result],
	);
}

main()
	.catch(() => {
		console.error(
			"No se pudo completar el bootstrap administrativo; arranque interrumpido.",
		);
		process.exitCode = 1;
	})
	.finally(() => prisma.$disconnect());
