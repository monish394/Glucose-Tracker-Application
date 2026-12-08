import 'dotenv/config';

const parseExpiryMs = (expiresIn) => {
  if (typeof expiresIn === 'number') return expiresIn * 1000;
  const match = /^(\d+)([smhd])$/i.exec(String(expiresIn || '').trim());
  if (!match) return 24 * 60 * 60 * 1000;

  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  const multipliers = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };
  return amount * multipliers[unit];
};

const jwtExpiresIn = process.env.JWT_EXPIRES_IN || '1d';

const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  databaseUrl: process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn,
  cookieName: process.env.COOKIE_NAME || 'sweety_token',
  cookieMaxAgeMs: parseExpiryMs(jwtExpiresIn),
};

export default env;
