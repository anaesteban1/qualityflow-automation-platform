import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Prisma } from "@prisma/client";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { ZodError } from "zod";
import { prisma } from "./db.js";
import { authRouter } from "./routes/auth.js";
import { dashboardRouter } from "./routes/dashboard.js";
import { issuesRouter } from "./routes/issues.js";
import { projectsRouter } from "./routes/projects.js";
import { testCasesRouter } from "./routes/test-cases.js";
import { usersRouter } from "./routes/users.js";

export const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(helmet());
app.use(
	cors((request, callback) => {
		const origin = request.get("origin");
		const sameOrigin =
			origin === `${request.protocol}://${request.get("host")}`;
		const allowedOrigin =
			process.env.WEB_ORIGIN ??
			process.env.RENDER_EXTERNAL_URL ??
			"http://localhost:5173";
		callback(null, {
			origin: !origin || origin === allowedOrigin || sameOrigin,
			credentials: true,
		});
	}),
);
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

app.get("/api/health", async (_request, response) => {
	try {
		await prisma.$queryRaw`SELECT 1`;
		response.json({
			status: "ok",
			service: "qualityflow-api",
			database: "connected",
			timestamp: new Date().toISOString(),
		});
	} catch {
		response.status(503).json({
			status: "unavailable",
			service: "qualityflow-api",
			database: "disconnected",
		});
	}
});

app.use("/api/auth", authRouter);
app.use("/api/projects", projectsRouter);
app.use("/api/issues", issuesRouter);
app.use("/api/test-cases", testCasesRouter);
app.use("/api/dashboard", dashboardRouter);
app.use("/api/users", usersRouter);

const webBuildPath = resolve(
	dirname(fileURLToPath(import.meta.url)),
	"../../web/dist",
);
app.use(express.static(webBuildPath, { index: false, maxAge: "1h" }));
app.get("*path", (request, response, next) => {
	if (request.path === "/api" || request.path.startsWith("/api/")) {
		next();
		return;
	}
	response.sendFile(resolve(webBuildPath, "index.html"), (error) => {
		if (error) next();
	});
});

app.use((_request, response) =>
	response.status(404).json({ error: "Recurso no encontrado" }),
);
app.use(
	(
		error: unknown,
		_request: express.Request,
		response: express.Response,
		_next: express.NextFunction,
	) => {
		if (error instanceof ZodError) {
			response
				.status(400)
				.json({ error: "Datos inválidos", details: error.issues });
			return;
		}
		if (error instanceof Prisma.PrismaClientKnownRequestError) {
			if (error.code === "P2002") {
				response
					.status(409)
					.json({ error: "Ya existe un registro con esos datos." });
				return;
			}
			if (error.code === "P2025") {
				response
					.status(404)
					.json({ error: "El recurso solicitado no existe." });
				return;
			}
			if (error.code === "P2003") {
				response
					.status(422)
					.json({ error: "La referencia no pertenece a un registro válido." });
				return;
			}
		}
		console.error(error);
		response.status(500).json({ error: "Error interno del servidor" });
	},
);
