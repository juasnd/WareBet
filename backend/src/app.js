require('./config/env');
const express=require('express'),cors=require('cors'),helmet=require('helmet'),rateLimit=require('express-rate-limit');
const {Server}=require('socket.io');const http=require('http');const auth=require('./middlewares/auth');const crud=require('./repositories/crudRepository');const {fields}=require('./utils/sql');const {pool,query,inspectSchema}=require('./config/db');const betting=require('./services/bettingService');const authC=require('./controllers/authController');const {notFound,errors}=require('./middlewares/errors');
const app=express();const server=http.createServer(app);const io=new Server(server,{cors:{origin:process.env.CORS_ORIGIN||'*'}});app.set('io',io);
app.use(helmet());app.use(cors({origin:process.env.CORS_ORIGIN==='*'?true:(process.env.CORS_ORIGIN||true)}));app.use(express.json({limit:'1mb'}));app.use(rateLimit({windowMs:15*60*1000,limit:300,standardHeaders:true,legacyHeaders:false}));
app.use('/api/auth/recovery',require('./routes/passwordRecovery'));
app.get('/api/health',async(req,res)=>{try{await query('SELECT NOW()');res.json({status:'ok',database:'connected'});}catch{res.status(503).json({status:'degraded',database:'disconnected'});}});
app.get('/api/schema',auth.authenticate,auth.authorize('usuarios:read'),async(req,res,next)=>{try{res.json(await inspectSchema());}catch(e){next(e);}});
app.post('/api/auth/register',(req,res,next)=>{if(!req.body.nombre||!req.body.correo||!req.body.clave||String(req.body.clave).length<8)return res.status(400).json({error:'Nombre, correo y contraseña de al menos 8 caracteres son obligatorios'});authC.register(req,res,next);});
app.post('/api/auth/login',(req,res,next)=>authC.login(req,res,next));app.get('/api/auth/me',auth.authenticate,(req,res,next)=>authC.me(req,res,next));app.patch('/api/auth/password',auth.authenticate,(req,res,next)=>{if(!req.body.clave_actual||!req.body.clave_nueva||String(req.body.clave_nueva).length<8)return res.status(400).json({error:'Indica contraseña actual y nueva de al menos 8 caracteres'});authC.changePassword(req,res,next);});app.get('/api/menu',auth.authenticate,(req,res,next)=>authC.menu(req,res,next));
app.patch('/api/auth/me',auth.authenticate,async(req,res,next)=>{try{const data=fields('usuarios',req.body,['id_usuario','correo','clave_hash','perfil','saldo_virtual','activo','opciones_menu','creado_en','actualizado_en']);if(data.nombre===undefined&&Object.keys(data).length===0)return res.status(400).json({error:'No hay campos de perfil permitidos'});data.actualizado_en=new Date();res.json(authC.safe(await crud.update('usuarios',req.user.id_usuario,data)));}catch(e){next(e);}});
const descriptors={usuarios:{read:'usuarios:read',write:'usuarios:write',private:true},eventos:{read:'eventos:read',write:'eventos:write'},apuestas:{read:'apuestas:read',write:'apuestas:write',private:true},detalles:{read:'apuestas:read',write:'apuestas:write',private:true}};
function registerCrud(resource,path){const d=descriptors[resource];
 
    app.get(`/api/${path}`, auth.authenticate, auth.authorize(d.read), async (req, res, next) => {
        try {
            const rawLimit = req.query.limit;
            const rawOffset = req.query.offset;

            const limit = rawLimit === undefined ? 100 : Number(rawLimit);
            const offset = rawOffset === undefined ? 0 : Number(rawOffset);

            if (
                (rawLimit !== undefined &&
                    (typeof rawLimit !== 'string' || !/^\d+$/.test(rawLimit))) ||
                !Number.isSafeInteger(limit) ||
                limit < 1 ||
                limit > 200
            ) {
                return res.status(400).json({
                    error: 'limit debe ser un número entero entre 1 y 200'
                });
            }

            if (
                (rawOffset !== undefined &&
                    (typeof rawOffset !== 'string' || !/^\d+$/.test(rawOffset))) ||
                !Number.isSafeInteger(offset) ||
                offset < 0
            ) {
                return res.status(400).json({
                    error: 'offset debe ser un número entero no negativo'
                });
            }

            const list = await crud.list(resource, { limit, offset });

            if (resource === 'usuarios') {
                return res.json(list.map(authC.safe));
            }

            if (resource === 'apuestas' && req.user.perfil === 'APOSTADOR') {
                return res.json(await query(
                    'SELECT * FROM apuestas WHERE id_usuario=$1 ORDER BY fecha_creacion DESC LIMIT $2 OFFSET $3',
                    [req.user.id_usuario, limit, offset]
                ).then(r => r.rows));
            }

            if (resource === 'detalles' && req.user.perfil === 'APOSTADOR') {
                return res.json(await query(
                    'SELECT d.* FROM detalle_apuestas d JOIN apuestas a USING(id_apuesta) WHERE a.id_usuario=$1 ORDER BY d.id_detalle LIMIT $2 OFFSET $3',
                    [req.user.id_usuario, limit, offset]
                ).then(r => r.rows));
            }

            res.json(list);
        } catch (e) {
            next(e);
        }
    });
 app.get(`/api/${path}/:id`,auth.authenticate,auth.authorize(d.read),async(req,res,next)=>{try{let row=await crud.get(resource,req.params.id);if(resource==='apuestas'&&req.user.perfil==='APOSTADOR'&&String(row?.id_usuario)!==String(req.user.id_usuario))return res.sendStatus(404);if(resource==='detalles'&&req.user.perfil==='APOSTADOR'){const owner=await query('SELECT id_usuario FROM apuestas WHERE id_apuesta=$1',[row?.id_apuesta]);if(String(owner.rows[0]?.id_usuario)!==String(req.user.id_usuario))return res.sendStatus(404);}if(resource==='usuarios'&&row&&req.user.perfil!=='ADMIN'&&String(row.id_usuario)!==String(req.user.id_usuario))return res.sendStatus(404);if(resource==='usuarios')row=authC.safe(row);res.json(row||{error:'Registro no encontrado'});}catch(e){next(e);}});
 app.post(`/api/${path}`,auth.authenticate,auth.authorize(d.write),async(req,res,next)=>{try{if(resource==='apuestas'){const row=await betting.createDraft(req.user.id_usuario,req.body);return res.status(201).json(row);}if(resource==='detalles')return res.status(201).json(await betting.mutateDetail(req.user.id_usuario,req.user.perfil,null,req.body,'create'));const data=fields(resource,req.body,['id_usuario','clave_hash','creado_en','actualizado_en']);
 if (resource === 'eventos') {
  const cuotas = ['cuota_local', 'cuota_empate', 'cuota_visitante'];
  const cuotaInvalida = cuotas.some((campo) => data[campo] !== undefined &&
   (!Number.isFinite(Number(data[campo])) || Number(data[campo]) <= 1));
  if (cuotaInvalida) {
   return res.status(400).json({ error: 'Las cuotas deben ser mayores que 1' });
  }
 }
 if(resource==='usuarios'){if(!req.body.clave)return res.status(400).json({error:'Falta clave'});data.clave_hash=await require('bcryptjs').hash(req.body.clave,12);data.perfil=req.body.perfil||'APOSTADOR';data.opciones_menu=JSON.stringify(Array.isArray(data.opciones_menu)?data.opciones_menu:[]);data.activo=true;if(data.perfil==='APOSTADOR')data.saldo_virtual=1000;delete data.clave;}const row=await crud.insert(resource,data);res.status(201).json(resource==='usuarios'?authC.safe(row):row);}catch(e){next(e);}});
 app.patch(`/api/${path}/:id`,auth.authenticate,auth.authorize(d.write),async(req,res,next)=>{try{if(resource==='apuestas'){if(req.body.confirmar)return res.json(await betting.confirm(req.user.id_usuario,req.params.id));return res.json(await betting.updateDraft(req.user.id_usuario,req.params.id,req.body));}if(resource==='detalles')return res.json(await betting.mutateDetail(req.user.id_usuario,req.user.perfil,req.params.id,req.body,'update'));const data=fields(resource,req.body,['id_usuario','clave_hash','creado_en','actualizado_en']);if(resource==='usuarios'&&req.body.opciones_menu!==undefined){if(!Array.isArray(req.body.opciones_menu))return res.status(400).json({error:'opciones_menu debe ser una lista'});data.opciones_menu=JSON.stringify(req.body.opciones_menu);}if(resource==='usuarios'&&req.body.clave){data.clave_hash=await require('bcryptjs').hash(req.body.clave,12);delete data.clave;}if(resource==='eventos'&&Object.keys(req.body).some(k=>k.startsWith('cuota_')))for(const k of ['cuota_local','cuota_empate','cuota_visitante'])if(req.body[k]!==undefined&&(+req.body[k]<=1||!Number.isFinite(+req.body[k])))return res.status(400).json({error:'Las cuotas deben ser mayores que 1'});const row=await crud.update(resource,req.params.id,data);if(resource==='eventos'&&row&&Object.keys(req.body).some(k=>k.startsWith('cuota_')))io.emit('odds:updated',{evento:row});if(resource==='eventos'&&row&&['FINALIZADO','CANCELADO'].includes(row.estado)){const out=await betting.settleEvent(row.id_evento);return res.json({evento:row,liquidacion:out});}res.json(resource==='usuarios'?authC.safe(row):row);}catch(e){next(e);}});
 app.delete(`/api/${path}/:id`,auth.authenticate,auth.authorize(d.write),async(req,res,next)=>{try{if(resource==='apuestas')return res.json(await betting.deleteDraft(req.user.id_usuario,req.params.id));if(resource==='detalles')return res.json(await betting.mutateDetail(req.user.id_usuario,req.user.perfil,req.params.id,{},'delete'));res.json(await crud.remove(resource,req.params.id));}catch(e){next(e);}});
}
registerCrud('usuarios','usuarios');registerCrud('eventos','eventos');registerCrud('apuestas','apuestas');registerCrud('detalles','detalles');
app.get('/api/apuestas/:id/detalles',auth.authenticate,async(req,res,next)=>{try{const a=await crud.get('apuestas',req.params.id);if(!a)return res.sendStatus(404);if(req.user.perfil==='APOSTADOR'&&String(a.id_usuario)!==String(req.user.id_usuario))return res.sendStatus(404);res.json((await query('SELECT * FROM detalle_apuestas WHERE id_apuesta=$1',[req.params.id])).rows);}catch(e){next(e);}});
app.get('/api/reportes',auth.authenticate,auth.authorize('reportes:read'),async(req,res,next)=>{try{const result=await query('SELECT (SELECT count(*) FROM usuarios) usuarios,(SELECT count(*) FROM usuarios WHERE activo) usuarios_activos,(SELECT count(*) FROM eventos_deportivos) eventos,(SELECT count(*) FROM eventos_deportivos WHERE estado=\'PROGRAMADO\') eventos_programados,(SELECT count(*) FROM eventos_deportivos WHERE estado=\'FINALIZADO\') eventos_finalizados,(SELECT count(*) FROM apuestas) apuestas,(SELECT count(*) FROM apuestas WHERE estado=\'PENDIENTE\') apuestas_pendientes,(SELECT count(*) FROM apuestas WHERE estado=\'GANADA\') apuestas_ganadas,(SELECT count(*) FROM apuestas WHERE estado=\'PERDIDA\') apuestas_perdidas,(SELECT coalesce(sum(monto),0) FROM apuestas WHERE estado<>\'BORRADOR\') creditos_apostados,(SELECT coalesce(sum(premio_potencial-monto),0) FROM apuestas WHERE estado=\'GANADA\') ganancias_virtuales');res.json(result.rows[0]);}catch(e){next(e);}});
app.use(notFound);app.use(errors);module.exports={app,server,pool};
