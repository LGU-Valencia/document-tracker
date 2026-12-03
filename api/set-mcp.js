const argon2 = require('argon2');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
(async () => {
  const hash = await argon2.hash(process.env.NEWPASS, { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
  const r = await prisma.user.updateMany({
    where: { username: 'mcp.agent' },
    data: { passwordHash: hash, status: 'ACTIVE', mustChangePassword: false },
  });
  console.log('Updated users:', r.count);
  await prisma.$disconnect();
})();