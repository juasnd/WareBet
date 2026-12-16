jest.mock('../src/config/db', () => ({ pool: { query: jest.fn() } }));
const { createRecovery } = require('../src/services/passwordRecovery');
const bcrypt = require('bcryptjs');
let service, db, mail, time, sent;
const flush = () => new Promise(resolve => setImmediate(resolve));
beforeEach(() => {
  process.env.JWT_SECRET = 'recovery-test-secret-only'; time = 1000000; sent = [];
  db = { query: jest.fn().mockResolvedValue({ rows: [{ id_usuario: 8, clave_hash: 'previous-hash' }], rowCount: 1 }) };
  mail = { configured: () => true, sendCode: jest.fn(async (email, code) => sent.push({ email, code })) };
  service = createRecovery({ db, mail, now: () => time });
});
async function challenge(){await service.request('test@example.test');await flush();return sent[0].code;}
test('sends six digits without returning code, hash or identity', async () => {
 const response = await service.request('test@example.test');await flush();
 expect(sent[0].code).toMatch(/^\d{6}$/);expect(Object.keys(response)).toEqual(['message']);
 expect(JSON.stringify(response)).not.toContain(sent[0].code);
});
test('unknown account returns the same message and does not send or update', async () => {
 const known = await service.request('test@example.test');db.query.mockResolvedValue({rows:[]});
 const missing = await service.request('missing@example.test');await flush();
 expect(missing).toEqual(known);expect(mail.sendCode).toHaveBeenCalledTimes(1);
 expect(db.query.mock.calls.every(([sql])=>sql.startsWith('SELECT'))).toBe(true);
});
test('expired code is rejected', async () => {const code=await challenge();time+=600001;expect(()=>service.verify('test@example.test',code)).toThrow(/caducado/);});
test('five wrong attempts invalidate even the correct code', async () => {
 const code=await challenge();const wrong=code==='000000'?'111111':'000000';
 for(let i=0;i<5;i++)expect(()=>service.verify('test@example.test',wrong)).toThrow();
 expect(()=>service.verify('test@example.test',code)).toThrow();
});
test('valid code exchanges once; ticket updates password once using bcrypt', async () => {
 const code=await challenge();const {token}=service.verify('test@example.test',code);
 expect(()=>service.verify('test@example.test',code)).toThrow();
 expect(token).toMatch(/^[a-f0-9]{64}$/);
 await service.reset('test@example.test',token,'new-safe-password');
 const [sql,params]=db.query.mock.calls.find(([sql])=>sql.startsWith('UPDATE'));
 expect(sql).toContain('AND clave_hash=$3 AND activo=true');
 expect(await bcrypt.compare('new-safe-password',params[0])).toBe(true);
 await expect(service.reset('test@example.test',token,'other-password')).rejects.toThrow();
});
test('expired ticket cannot write', async () => {const code=await challenge();const {token}=service.verify('test@example.test',code);time+=300001;await expect(service.reset('test@example.test',token,'new-password')).rejects.toThrow();expect(db.query.mock.calls.some(([sql])=>sql.startsWith('UPDATE'))).toBe(false);});
test('resend cooldown and hourly cap do not send extra emails', async () => {
 await challenge();await expect(service.request('test@example.test')).rejects.toMatchObject({status:429});
 for(let i=0;i<4;i++){time+=60001;await service.request('test@example.test');await flush();}
 time+=60001;await expect(service.request('test@example.test')).rejects.toMatchObject({status:429});
 expect(sent).toHaveLength(5);
});
test('missing SMTP is explicit and does not query or change accounts', async () => {
 mail.configured=()=>false;await expect(service.request('test@example.test')).rejects.toMatchObject({status:503});expect(db.query).not.toHaveBeenCalled();
});
test('parallel ticket replay results in one update only', async () => {
 const code=await challenge();const {token}=service.verify('test@example.test',code);
 const results=await Promise.allSettled([service.reset('test@example.test',token,'new-password'),service.reset('test@example.test',token,'new-password')]);
 expect(results.filter(r=>r.status==='fulfilled')).toHaveLength(1);
 expect(db.query.mock.calls.filter(([sql])=>sql.startsWith('UPDATE'))).toHaveLength(1);
});
test('SMTP failure does not leave a usable code', async () => {
 mail.sendCode.mockRejectedValue(new Error('private SMTP detail'));
 const log=jest.spyOn(console,'error').mockImplementation(()=>{});
 await service.request('test@example.test');await flush();
 expect(()=>service.verify('test@example.test','000000')).toThrow();
 expect(log).toHaveBeenCalledWith('Recuperación: no se pudo entregar el correo. Revisa SMTP.');log.mockRestore();
});
