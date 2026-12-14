import { neon } from '@neondatabase/serverless';
function conectar(){
  if(!process.env.DATABASE_URL) throw new Error('Conecta Neon al proyecto y habilita DATABASE_URL para este entorno.');
  return neon(process.env.DATABASE_URL);
}

const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
let inicializacion;
async function preparar(sql) {
  if (!inicializacion) inicializacion = (async () => {
    await sql`CREATE TABLE IF NOT EXISTS anuario_votos (votante uuid PRIMARY KEY, opcion smallint NOT NULL CHECK(opcion BETWEEN 0 AND 2))`;
  })().catch(error => { inicializacion = undefined; throw error; });
  await inicializacion;
}
export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  if(!['GET','POST'].includes(req.method)) return res.status(405).end();
  const post=req.method==='POST';
  const id=post?req.body?.votante:req.query.votante;
  if(typeof id!=='string'||!uuid.test(id)) return res.status(400).json({error:'Votante inválido'});
  const opcion=req.body?.opcion;
  if(post && ![0,1,2].includes(opcion)) return res.status(400).json({error:'Opción inválida'});
  try{
    const sql=conectar();
    await preparar(sql);
    if(post) await sql`INSERT INTO anuario_votos(votante,opcion) VALUES(${id},${opcion}) ON CONFLICT(votante) DO UPDATE SET opcion=EXCLUDED.opcion`;
    const rows=await sql`SELECT opcion, count(*) AS total, bool_or(votante=${id}::uuid) AS propio FROM anuario_votos GROUP BY opcion`;
    const conteos=[0,0,0];let seleccion=-1;
    for(const row of rows){conteos[row.opcion]=Number(row.total);if(row.propio)seleccion=Number(row.opcion);}
    return res.json({conteos,opcion:seleccion});
  }catch{return res.status(503).json({error:'Conteo no disponible'});}
}
