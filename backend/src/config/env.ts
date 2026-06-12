import dotenv from 'dotenv';

dotenv.config();

function requireEnv(key: string): string {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

const jwtSecret = requireEnv('JWT_SECRET');

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT ?? 3000),
  databaseUrl: requireEnv('DATABASE_URL'),
  jwtSecret,
  jwtIssuer: process.env.JWT_ISSUER ?? 'pfe-parental-control',
  /** Option A demo: defaults to JWT_SECRET when GROWSAFE_JWT_SECRET is unset. */
  growsafeJwtSecret: process.env.GROWSAFE_JWT_SECRET ?? jwtSecret,
  /** e.g. http://10.184.65.181:5008 — required for child provisioning without parent login first. */
  growsafeApiBaseUrl: process.env.GROWSAFE_API_BASE_URL?.replace(/\/$/, '') ?? '',
  logLevel: process.env.LOG_LEVEL ?? 'info',
  isProduction: process.env.NODE_ENV === 'production',
  /** Legacy env name; cooldown is now “pending risky mission exists” (see hasRecentRiskyMission). */
  missionRiskCooldownMinutes: Number(
    process.env.MISSION_RISK_COOLDOWN_MINUTES ??
      (process.env.NODE_ENV === 'production' ? 15 : 2),
  ),
} as const;
