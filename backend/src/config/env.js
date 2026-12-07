export const env = {
  porta: Number(process.env.PORT ?? 3000),
  frontendOrigin: process.env.FRONTEND_ORIGIN ?? 'http://localhost:3000',
  adminTokenDev: process.env.ADMIN_TOKEN_DEV ?? '',
};