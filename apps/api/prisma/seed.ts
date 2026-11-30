import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { Role } from '@prisma/client';
import { prisma } from '../src/db.js';

async function main() {
  const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
  const name = process.env.BOOTSTRAP_ADMIN_NAME?.trim();
  if (!email && !password && !name) {
    console.log('Bootstrap administrativo omitido: define BOOTSTRAP_ADMIN_EMAIL, BOOTSTRAP_ADMIN_PASSWORD y BOOTSTRAP_ADMIN_NAME para crear un administrador.');
    return;
  }
  if (!email || !password || !name || password.length < 14) throw new Error('Define los tres valores de bootstrap; la contraseña debe tener al menos 14 caracteres.');
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await prisma.user.upsert({ where: { email }, create: { name, email, passwordHash, role: Role.ADMIN }, update: { name, passwordHash, role: Role.ADMIN, active: true } });
  await prisma.activity.create({ data: { actorId: user.id, action: 'bootstrap_admin', entity: 'user', entityId: user.id, summary: 'Administrador inicial creado o actualizado' } });
  console.log(`Administrador de QualityFlow preparado para ${user.email}.`);
}

main().finally(() => prisma.$disconnect());
