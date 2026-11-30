import bcrypt from "bcryptjs";
import { Router } from "express";
import { z } from "zod";
import {
	clearSessionCookie,
	issueSession,
	requireAuth,
	setSessionCookie,
} from "../auth.js";
import { prisma } from "../db.js";

export const authRouter = Router();
const credentials = z.object({
	email: z.email().max(254),
	password: z.string().min(8).max(128),
});
const registration = credentials.extend({
	name: z.string().trim().min(2).max(80),
});
const publicUser = (user: {
	id: string;
	name: string;
	email: string;
	role: "ADMIN" | "QA" | "DEVELOPER";
	createdAt: Date;
}) => ({
	id: user.id,
	name: user.name,
	email: user.email,
	role: user.role,
	createdAt: user.createdAt,
});

authRouter.post("/register", async (request, response) => {
	const input = registration.parse(request.body);
	const email = input.email.trim().toLowerCase();
	const passwordHash = await bcrypt.hash(input.password, 12);
	const { password: _password, ...profile } = input;
	try {
		const user = await prisma.user.create({
			data: { ...profile, email, passwordHash },
			select: {
				id: true,
				name: true,
				email: true,
				role: true,
				createdAt: true,
			},
		});
		setSessionCookie(response, issueSession(user));
		response.status(201).json({ user: publicUser(user) });
	} catch (error) {
		if (
			typeof error === "object" &&
			error !== null &&
			"code" in error &&
			error.code === "P2002"
		) {
			response
				.status(409)
				.json({ error: "Ya existe una cuenta con ese correo." });
			return;
		}
		throw error;
	}
});

authRouter.post("/login", async (request, response) => {
	const input = credentials.parse(request.body);
	const user = await prisma.user.findUnique({
		where: { email: input.email.trim().toLowerCase() },
	});
	if (
		!user ||
		!user.active ||
		!(await bcrypt.compare(input.password, user.passwordHash))
	) {
		response.status(401).json({ error: "Correo o contraseña incorrectos." });
		return;
	}
	const profile = publicUser(user);
	setSessionCookie(response, issueSession(profile));
	response.json({ user: profile });
});

authRouter.post("/logout", (_request, response) => {
	clearSessionCookie(response);
	response.status(204).end();
});

authRouter.get("/me", requireAuth, async (request, response) => {
	const user = await prisma.user.findUnique({
		where: { id: request.user!.id },
		select: {
			id: true,
			name: true,
			email: true,
			role: true,
			createdAt: true,
			active: true,
		},
	});
	if (!user?.active) {
		clearSessionCookie(response);
		response.status(401).json({ error: "La cuenta está desactivada." });
		return;
	}
	response.json({ user: publicUser(user) });
});
