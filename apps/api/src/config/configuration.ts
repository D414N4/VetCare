export function validateEnvironment(env: Record<string, unknown>): Record<string, unknown> {
  const nodeEnv = String(env.NODE_ENV ?? 'development');
  if (typeof env.DATABASE_URL !== 'string' || !env.DATABASE_URL) {
    throw new Error('DATABASE_URL este obligatorie.');
  }
  const url = new URL(env.DATABASE_URL);
  if (!['postgres:', 'postgresql:'].includes(url.protocol)) {
    throw new Error('DATABASE_URL trebuie să fie o adresă PostgreSQL.');
  }
  if (typeof env.JWT_SECRET !== 'string' || !env.JWT_SECRET) {
    throw new Error('JWT_SECRET este obligatorie.');
  }
  if (nodeEnv !== 'development' && env.JWT_SECRET.length < 16) {
    throw new Error('JWT_SECRET trebuie să aibă cel puțin 16 caractere.');
  }
  const port = Number(env.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT trebuie să fie un port valid.');
  }
  return { ...env, NODE_ENV: nodeEnv, PORT: port };
}
