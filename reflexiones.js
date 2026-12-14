import { neon } from '@neondatabase/serverless';
function conectar(){
  if(!process.env.DATABASE_URL) throw new Error('Conecta Neon al proyecto y habilita DATABASE_URL para este entorno.');
  return neon(process.env.DATABASE_URL);
}

let inicializacion;
async function preparar(sql) {
  if (!inicializacion) inicializacion = (async () => {
    await sql`CREATE TABLE IF NOT EXISTS anuario_notas (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, texto text NOT NULL CHECK(char_length(texto) BETWEEN 1 AND 800), estado text NOT NULL DEFAULT 'pendiente' CHECK(estado IN ('pendiente','aprobada')))`;
  })().catch(error => { inicializacion = undefined; throw error; });
  await inicializacion;
}
export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  try{
    const sql=conectar();
    await preparar(sql);
    if(req.method==='GET'){
      const reflexiones=await sql`SELECT texto FROM anuario_notas WHERE estado='aprobada' ORDER BY id DESC`;
      return res.json({reflexiones});
    }
    if(req.method!=='POST')return res.status(405).end();
    const texto=typeof req.body?.texto==='string'?req.body.texto.trim():'';
    if(!texto||[...texto].length>800||texto.includes('\u0000'))return res.status(422).json({error:'Revisa el texto'});
    await sql`INSERT INTO anuario_notas(texto,estado) VALUES(${texto},'aprobada')`;
    return res.status(201).json({estado:'publicada'});
  }catch{return res.status(503).json({error:'Notas no disponibles'});}
}
