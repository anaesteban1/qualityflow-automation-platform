import { expect, test } from "@playwright/test";

test("registers, logs in, creates quality records, and reads actual dashboard metrics", async ({
	page,
}) => {
	const suffix = `${Date.now()}`.slice(-7);
	const email = `e2e-${suffix}@qualityflow.test`;

	await page.goto("/");
	await page.getByRole("button", { name: "Crea una cuenta" }).click();
	await page.getByLabel("Nombre completo").fill("QualityFlow E2E");
	await page.getByLabel("Correo electrónico").fill(email);
	await page.getByLabel("Contraseña").fill("QualityFlowE2e!123");
	await page.getByRole("button", { name: "Crear cuenta" }).click();
	await expect(
		page.getByRole("heading", { name: /buenos días/i }),
	).toBeVisible();
	await page.getByRole("button", { name: "Cerrar sesión" }).click();
	await page.getByLabel("Correo electrónico").fill(email);
	await page.getByLabel("Contraseña").fill("QualityFlowE2e!123");
	await page.getByRole("button", { name: "Iniciar sesión" }).click();

	await page.getByRole("button", { name: "Proyectos", exact: true }).click();
	await page.getByRole("button", { name: "Crear proyecto" }).first().click();
	await page.getByLabel("Nombre del proyecto").fill(`E2E Project ${suffix}`);
	await page.getByLabel("Clave del proyecto").fill(`E2E${suffix}`);
	await page
		.getByRole("dialog")
		.getByRole("button", { name: "Crear proyecto" })
		.click();
	await expect(page.getByText(`E2E Project ${suffix}`)).toBeVisible();

	await page.getByRole("button", { name: "Incidencias" }).click();
	await page.getByRole("button", { name: "Nueva incidencia" }).click();
	await page.getByLabel("Título").fill(`E2E defect ${suffix}`);
	await page
		.getByRole("dialog")
		.getByLabel("Proyecto")
		.selectOption({ index: 1 });
	await page
		.getByRole("dialog")
		.getByRole("button", { name: "Registrar incidencia" })
		.click();
	await expect(page.getByText(`E2E defect ${suffix}`)).toBeVisible();
	await page.getByTitle("Avanzar estado").click();

	await page.getByRole("button", { name: "Casos de prueba" }).click();
	await page.getByRole("button", { name: "Nuevo caso" }).click();
	await page.getByLabel("Título del caso").fill(`E2E smoke ${suffix}`);
	await page
		.getByRole("dialog")
		.getByLabel("Proyecto")
		.selectOption({ index: 1 });
	await page
		.getByLabel("Resultado esperado")
		.fill("El resultado se almacena en PostgreSQL");
	await page
		.getByRole("dialog")
		.getByRole("button", { name: "Guardar caso" })
		.click();
	const testCard = page
		.locator(".test-card")
		.filter({ hasText: `E2E smoke ${suffix}` });
	await expect(testCard).toBeVisible();
	await testCard.getByTitle("Aprobado").click();
	await expect(testCard.getByText("1 ejecuciones")).toBeVisible();

	await page.getByRole("button", { name: "Resumen" }).click();
	await expect(page.getByText("100%")).toBeVisible();
	await expect(
		page.getByText(`E2E Project ${suffix}`, { exact: false }),
	).toBeVisible();
});
