import type { Role } from "@prisma/client";
import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { prisma } from "./db.js";

export type SessionUser = {
	id: string;
	email: string;
	name: string;
	role: Role;
};
declare global {
	namespace Express {
		interface Request {
			user?: SessionUser;
		}
	}
}

const cookieName = "qualityflow_session";
function secret() {
	const value = process.env.JWT_SECRET;
	if (
		!value ||
		value.length < 32 ||
		value === "replace-with-a-random-secret-at-least-32-characters"
	) {
		throw new Error(
			"JWT_SECRET debe configurarse con al menos 32 caracteres aleatorios.",
		);
	}
	return value;
}

export function issueSession(user: SessionUser) {
	return jwt.sign(user, secret(), { expiresIn: "8h", issuer: "qualityflow" });
}

export function setSessionCookie(response: Response, token: string) {
	response.cookie(cookieName, token, {
		httpOnly: true,
		secure: process.env.NODE_ENV === "production",
		sameSite: "lax",
		maxAge: 8 * 60 * 60 * 1000,
		path: "/",
	});
}

export function clearSessionCookie(response: Response) {
	response.clearCookie(cookieName, {
		httpOnly: true,
		secure: process.env.NODE_ENV === "production",
		sameSite: "lax",
		path: "/",
	});
}

export async function requireAuth(
	request: Request,
	response: Response,
	next: NextFunction,
) {
	const token = request.cookies?.[cookieName] as string | undefined;
	if (!token)
		return response.status(401).json({ error: "Debes iniciar sesión." });
	try {
		const claims = jwt.verify(token, secret(), {
			issuer: "qualityflow",
		}) as SessionUser;
		const current = await prisma.user.findUnique({
			where: { id: claims.id },
			select: { id: true, email: true, name: true, role: true, active: true },
		});
		if (!current?.active) {
			clearSessionCookie(response);
			return response
				.status(401)
				.json({ error: "La cuenta está desactivada." });
		}
		request.user = current;
		next();
	} catch (error) {
		if (!(error instanceof jwt.JsonWebTokenError)) throw error;
		clearSessionCookie(response);
		return response
			.status(401)
			.json({ error: "La sesión no es válida o expiró." });
	}
}

export function requireRole(...roles: Role[]) {
	return (request: Request, response: Response, next: NextFunction) => {
		if (!request.user)
			return response.status(401).json({ error: "Debes iniciar sesión." });
		if (!roles.includes(request.user.role))
			return response
				.status(403)
				.json({ error: "No tienes permisos para esta acción." });
		next();
	};
}
