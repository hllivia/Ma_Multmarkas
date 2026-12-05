// Aqui se lê as variáveis e define valores padrão
export const env = {
  porta: Number(process.env.PORT ?? 3000),
  frontendOrigin: process.env.FRONTEND_ORIGIN ?? 'http://localhost:3000',
};