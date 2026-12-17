'use strict';
// Ejecutar desde la raíz de WareBet. No modifica el repositorio.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const { createRequire } = require('node:module');
const { spawnSync } = require('node:child_process');

const root = process.cwd();
const backend = path.join(root, 'backend');
if (!fs.existsSync(path.join(backend, 'src', 'server.js'))) {
    console.error('Ejecuta este script desde la raíz del repositorio WareBet.');
    process.exit(1);
}
const req = createRequire(path.join(backend, 'package.json'));
const { parse } = req('dotenv');
const dir = path.join(os.homedir(), '.local', 'share', 'warebet-security');
const adminFile = path.join(dir, 'postgres.env');
const configFile = path.join(dir, '.env.security');
const accountsFile = path.join(dir, 'cuentas-postman.txt');
const envFile = path.join(dir, 'WareBet_Seguridad_Local.postman_environment.json');
const local = { host: '127.0.0.1', port: 5433, database: 'warebet_test', ssl: false };
const roles = [
    ['Administrador de pruebas', 'admin.pruebas.postman@example.test', 'ADMIN'],
    ['Gestor de pruebas', 'gestor.pruebas.postman@example.test', 'GESTOR'],
    ['Apostador Postman', 'warebet.postman@example.test', 'APOSTADOR'],
    ...Array.from({ length: 4 }, (_, i) => ['Apostador ficticio ' + (i+2), 'apostador' + (i+2) + '@example.test', 'APOSTADOR'])
];
const counts = ['usuarios','eventos_deportivos','apuestas','detalle_apuestas'];
function ensureDocker() {
    const r = spawnSync('docker', ['port','warebet-security-db','5432/tcp'], {encoding:'utf8'});
    if (r.status !== 0 || r.stdout.trim() !== '127.0.0.1:5433')
        throw new Error('El contenedor warebet-security-db no está publicado exclusivamente en 127.0.0.1:5433.');
}
function privateWrite(file, body) {
    fs.writeFileSync(file, body, {mode:0o600,flag:'wx'});
}
function docker(args, extra = {}) {
    const r = spawnSync('docker', args, { encoding: 'utf8', ...extra });
    if (r.error || r.status !== 0) throw new Error(r.error?.message || r.stderr?.trim() || 'Docker no pudo ejecutar '+args[0]);
    return r.stdout?.trim() || '';
}
async function init() {
    docker(['info','--format','{{.ServerVersion}}']);
    fs.mkdirSync(dir,{recursive:true,mode:0o700});
    const exists=spawnSync('docker',['container','inspect','warebet-security-db'],{stdio:'ignore'}).status===0;
    const volumeExists=spawnSync('docker',['volume','inspect','warebet-security-data'],{stdio:'ignore'}).status===0;
    if (!fs.existsSync(adminFile)) {
        if (exists || volumeExists) throw new Error('Ya existe un contenedor o volumen sin su postgres.env. No se tocará.');
        privateWrite(adminFile, 'POSTGRES_USER=warebet_admin\nPOSTGRES_PASSWORD='+crypto.randomBytes(24).toString('hex')+'\nPOSTGRES_DB=warebet_test\n');
    }
    const admin=parse(fs.readFileSync(adminFile));
    if(admin.POSTGRES_USER!=='warebet_admin'||admin.POSTGRES_DB!==local.database||!admin.POSTGRES_PASSWORD)
        throw new Error('postgres.env no corresponde a esta base de pruebas.');
    if (!exists) {
        docker(['run','-d','--name','warebet-security-db','--env-file',adminFile,
            '-p','127.0.0.1:5433:5432','-v','warebet-security-data:/var/lib/postgresql','postgres:18'],
            {stdio:'inherit'});
    } else {
        const info=JSON.parse(docker(['inspect','warebet-security-db']))[0];
        if(info.Config.Image!=='postgres:18' || !info.Mounts.some(m=>m.Name==='warebet-security-data'&&m.Destination==='/var/lib/postgresql'))
            throw new Error('El contenedor existente no coincide con la configuración esperada.');
        if(!info.State.Running) docker(['start','warebet-security-db']);
    }
    ensureDocker();
    let ready=false;
    for(let i=0;i<60;i++){
        const p=spawnSync('docker',['exec','warebet-security-db','pg_isready','-h','127.0.0.1','-U','warebet_admin','-d','warebet_test'],{stdio:'ignore'});
        if(p.status===0){ready=true;break;}
        await new Promise(resolve=>setTimeout(resolve,1000));
    }
    if(!ready) throw new Error('PostgreSQL no quedó disponible en 60 segundos.');
    const cmd=['exec','warebet-security-db','psql','-X','-U','warebet_admin','-d','warebet_test','-At','-v','ON_ERROR_STOP=1','-c',
        "SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename"];
    const found=docker(cmd).split(/\r?\n/).filter(Boolean);
    if(found.length===0) {
        const schema=fs.readFileSync(path.join(__dirname,'schema.sql'));
        const p=spawnSync('docker',['exec','-i','warebet-security-db','psql','-X','-U','warebet_admin','-d','warebet_test','-v','ON_ERROR_STOP=1','--single-transaction'],
            {input:schema,encoding:'utf8'});
        if(p.status!==0) throw new Error(p.stderr||'Error importando el esquema.');
        console.log('Esquema importado en Docker.');
    } else if(found.join(',')!==[...counts].sort().join(',')) {
        throw new Error('La estructura local no coincide con las cuatro tablas esperadas. No se modificarán.');
    } else console.log('Esquema existente: se conserva.');
    if ([configFile,accountsFile,envFile].every(f=>fs.existsSync(f))) {
        console.log('La configuración local ya existe. Usa el comando start; no se regeneran datos.');
        return;
    }
    await setup();
}
async function setup() {
    ensureDocker();
    for (const f of [configFile, accountsFile, envFile]) {
        if (fs.existsSync(f)) throw new Error('Ya existe '+f+'. No se sobrescribirá ni se duplicarán datos.');
    }
    const admin = parse(fs.readFileSync(adminFile));
    if (admin.POSTGRES_USER !== 'warebet_admin' || admin.POSTGRES_DB !== local.database || !admin.POSTGRES_PASSWORD)
        throw new Error('postgres.env no corresponde a la base local indicada.');
    const { Client } = req('pg');
    const bcrypt = req('bcryptjs');
    const db = new Client({...local,user:admin.POSTGRES_USER,password:admin.POSTGRES_PASSWORD,connectionTimeoutMillis:5000});
    const appPassword = crypto.randomBytes(24).toString('hex');
    const jwt = crypto.randomBytes(48).toString('hex');
    const fixturePassword = 'Wb!'+crypto.randomBytes(12).toString('hex')+'9';
    const hash = await bcrypt.hash(fixturePassword,12);
    await db.connect();
    try {
        const identity = await db.query('SELECT current_database() AS db, current_user AS who');
        if (identity.rows[0].db !== local.database || identity.rows[0].who !== 'warebet_admin')
            throw new Error('No es la base local esperada.');
        await db.query('BEGIN');
        for (const t of counts) {
            const r = await db.query('SELECT count(*)::integer AS n FROM public.'+t);
            if (r.rows[0].n !== 0) throw new Error('La tabla '+t+' no está vacía. No se modificarán registros existentes.');
        }
        const role = await db.query("SELECT 1 FROM pg_roles WHERE rolname='warebet_app'");
        if (role.rowCount) throw new Error('El rol warebet_app ya existe; no se cambiará su contraseña.');
        // El valor interpolado es hexadecimal generado localmente, no entrada del usuario.
        await db.query("CREATE ROLE warebet_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '"+appPassword+"'");
        await db.query('GRANT CONNECT ON DATABASE warebet_test TO warebet_app');
        await db.query('GRANT USAGE ON SCHEMA public TO warebet_app');
        await db.query('GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO warebet_app');
        await db.query('GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO warebet_app');
        const bettors=[];
        for (const [name,email,profile] of roles) {
            const r = await db.query("INSERT INTO public.usuarios(nombre,correo,clave_hash,perfil,opciones_menu,saldo_virtual,activo) VALUES ($1,$2,$3,$4,'[]'::jsonb,$5,true) RETURNING id_usuario",
                [name,email,hash,profile,profile==='APOSTADOR'?955:0]);
            if (profile==='APOSTADOR') bettors.push(r.rows[0].id_usuario);
        }
        const events=[];
        for(let i=0;i<10;i++){
            const r=await db.query("INSERT INTO public.eventos_deportivos(deporte,competencia,equipo_local,equipo_visitante,fecha_inicio,cuota_local,cuota_empate,cuota_visitante,estado) VALUES ('FUTBOL','Liga ficticia de pruebas',$1,$2,NOW()+($3::integer * interval '1 day'),1.800,3.200,2.400,'PROGRAMADO') RETURNING id_evento",
                ['Equipo ficticio '+(i*2+1),'Equipo ficticio '+(i*2+2),i+1]);
            events.push(r.rows[0].id_evento);
        }
        for(let u=0;u<bettors.length;u++){
            for(let j=0;j<3;j++){
                const combo=j===2, monto=10+j*5, odds=combo?4.32:1.8;
                const r=await db.query("INSERT INTO public.apuestas(id_usuario,tipo,monto,cuota_total,premio_potencial,estado) VALUES ($1,$2,$3,$4,$5,'PENDIENTE') RETURNING id_apuesta",
                    [bettors[u],combo?'COMBINADA':'SIMPLE',monto,odds.toFixed(4),(monto*odds).toFixed(2)]);
                const id=r.rows[0].id_apuesta;
                const e=(u*2+j)%10;
                await db.query("INSERT INTO public.detalle_apuestas(id_apuesta,id_evento,seleccion,cuota_fijada,estado) VALUES ($1,$2,'LOCAL',1.800,'PENDIENTE')",[id,events[e]]);
                if(combo) await db.query("INSERT INTO public.detalle_apuestas(id_apuesta,id_evento,seleccion,cuota_fijada,estado) VALUES ($1,$2,'VISITANTE',2.400,'PENDIENTE')",[id,events[(e+1)%10]]);
            }
        }
        const result={};
        for (const t of counts) result[t]=(await db.query('SELECT count(*)::integer AS n FROM public.'+t)).rows[0].n;
        if (result.usuarios!==7 || result.eventos_deportivos!==10 || result.apuestas!==15 || result.detalle_apuestas!==20) throw new Error('Recuento inesperado.');
        await db.query('COMMIT');
        // Estos archivos contienen exclusivamente valores nuevos de este laboratorio.
        privateWrite(configFile, [
            'PORT=3000','DATABASE_URL=postgresql://warebet_app:'+appPassword+'@127.0.0.1:5433/warebet_test',
            'JWT_SECRET='+jwt,'JWT_EXPIRES_IN=8h','CORS_ORIGIN=*','NODE_ENV=development',
            'SMTP_HOST=','SMTP_PORT=587','SMTP_SECURE=false','SMTP_USER=','SMTP_PASS=','MAIL_FROM=','PGSSLMODE=disable',''
        ].join('\n'));
        const vars={baseUrl:'http://localhost:3000', correoAdmin:roles[0][1],claveAdmin:fixturePassword,
            correoGestor:roles[1][1],claveGestor:fixturePassword,correoApostador:roles[2][1],claveApostador:fixturePassword,
            permitirEscrituras:'false',permitirRecuperacion:'false'};
        privateWrite(accountsFile, Object.entries(vars).map(([k,v])=>k+'='+v).join('\n')+'\n');
        privateWrite(envFile,JSON.stringify({id:crypto.randomUUID(),name:'WareBet - Seguridad LOCAL (Docker)',
            values:Object.entries(vars).map(([key,value])=>({key,value,type:key.startsWith('clave')?'secret':'default',enabled:true})),
            _postman_variable_scope:'environment'},null,2)+'\n');
        console.table(result);
        console.log('Configuración local creada. SMTP real deshabilitado.');
        console.log('Archivo para importar en Postman: '+envFile);
        console.log('Valores alternativos para las variables de colección: '+accountsFile);
    } catch(e) {
        await db.query('ROLLBACK').catch(()=>{});
        throw e;
    } finally {await db.end();}
}
function start() {
    ensureDocker();
    const config=parse(fs.readFileSync(configFile));
    const url=new URL(config.DATABASE_URL);
    if (url.hostname!=='127.0.0.1'||url.port!=='5433'||url.pathname!=='/warebet_test'||url.username!=='warebet_app')
        throw new Error('Configuración insegura: la conexión no corresponde a Docker local.');
    if (config.PORT!=='3000'||!config.JWT_SECRET||['SMTP_HOST','SMTP_USER','SMTP_PASS','MAIL_FROM'].some(k=>config[k]!=='')) throw new Error('Puerto, JWT o aislamiento SMTP incorrectos.');
    const run=spawnSync(process.execPath,[path.join(backend,'src','server.js')],{cwd:backend,stdio:'inherit',env:{...process.env,...config}});
    if(run.error) throw run.error;
    process.exitCode=run.status??(run.signal==='SIGINT'?130:1);
}
(async()=>{
    const action=process.argv[2];
    if(action==='init') await init();
    else if(action==='setup') await setup();
    else if(action==='start') start();
    else throw new Error('Uso: node warebet-seguridad-local.cjs init|setup|start');
})().catch(e=>{console.error('Error:',e.message);process.exitCode=1;});
