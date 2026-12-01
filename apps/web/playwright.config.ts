import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
	testDir: "./e2e",
	// The workflow spans auth, projects, issues, test cases, and dashboard loading.
	timeout: 60_000,
	fullyParallel: false,
	forbidOnly: Boolean(process.env.CI),
	retries: process.env.CI ? 1 : 0,
	reporter: process.env.CI
		? [
				["list"],
				["junit", { outputFile: "reports/e2e.xml" }],
				["html", { outputFolder: "playwright-report", open: "never" }],
			]
		: [["list"], ["html", { open: "never" }]],
	use: {
		baseURL: "http://127.0.0.1:5173",
		trace: "retain-on-failure",
		screenshot: "only-on-failure",
	},
	projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
	webServer: {
		command: "npm run dev",
		cwd: "../..",
		url: "http://127.0.0.1:5173",
		reuseExistingServer: !process.env.CI,
		timeout: 120_000,
		env: {
			...process.env,
			JWT_SECRET:
				process.env.JWT_SECRET ??
				"ci-qualityflow-secret-change-before-production-64chars",
		},
	},
});
