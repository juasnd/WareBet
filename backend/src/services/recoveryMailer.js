const nodemailer = require('nodemailer');
function configured() {
  return ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'MAIL_FROM'].every(key => Boolean(process.env[key]));
}
let transport;
function getTransport() {
  if (!configured()) throw new Error('SMTP_NOT_CONFIGURED');
  if (!transport) transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === 'true', requireTLS: process.env.SMTP_SECURE !== 'true',
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000,
  });
  return transport;
}
async function sendCode(correo, codigo) {
  const result = await getTransport().sendMail({from: process.env.MAIL_FROM, to: correo,
    subject: 'Tu código de recuperación de WareBet',
    text: `Tu código de recuperación de WareBet es: ${codigo}\n\nCaduca en 10 minutos y solo se puede utilizar una vez. No es una contraseña para iniciar sesión. Si no lo solicitaste, ignora este mensaje. Nunca compartas el código.`,
  });
  if (!result.accepted?.length) throw new Error('SMTP_REJECTED');
}
module.exports = { configured, sendCode };
