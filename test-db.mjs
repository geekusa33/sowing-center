// Run the actual migrations in ephemeral Postgres with a minimal Amplify identity fixture.
import {readFileSync,readdirSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createRequire} from 'node:module'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'

const dir=mkdtempSync(join(tmpdir(),'sowing-db-'))
try {
  execFileSync('npm',['install','--ignore-scripts','--prefix',dir,'--no-audit','--no-fund','--fetch-retries=0','@electric-sql/pglite'],{stdio:'inherit'})
  const {PGlite}=createRequire(join(dir,'test.cjs'))('@electric-sql/pglite')
  const db=new PGlite()
  const sql=statement=>db.exec(statement)
  const rows=async statement=>(await db.query(statement)).rows
  const login=async uid=>sql("set role authenticated; set test.actor='"+uid+"';")
  await sql(`
    create role authenticated;
    create role anon;
    grant usage on schema public to authenticated,anon;
    create schema auth;
    grant usage on schema auth to authenticated;
    create table auth."user"(id text primary key,email text);
    insert into auth."user" values ('alice','alice@example.com');
    create function auth.uid() returns text language sql stable as $$select current_setting('test.actor',true)$$;
    create function auth.email() returns text language sql stable as $$select nullif(auth.uid(),'')||'@example.com'$$;
    create function auth.jwt() returns jsonb language sql stable as $$select '{"email_verified":true}'::jsonb$$;
  `)
  const files=readdirSync('migrations').filter(f=>f.endsWith('.sql')).sort()
  const migrate=f=>sql(readFileSync('migrations/'+f,'utf8'))
  await migrate(files[0])
  await sql("insert into public.members values('alice','Author')")
  await login('alice')
  await sql("insert into public.vendors(name) values('Northstar');insert into public.agreements(body,stage,step) values ('{\"title\":\"Existing\",\"vendor\":\"Northstar\"}','Draft',0);reset role;")
  await sql('reset test.actor')
  for(const f of files.slice(1))await migrate(f)
  await login('alice')
  const [{org_id:team,roles}]=await rows('select org_id,roles from seats')
  assert(roles.includes('Admin'))
  const reserve=async(org,writing)=>(await db.query('select reserve_assistance($1,$2) as status',[org,writing])).rows[0].status
  for(let i=0;i<30;i++)assert.equal(await reserve(team,true),'ok')
  assert.equal(await reserve(team,true),'limited')
  assert.equal((await rows('select * from agreements')).length,1)
  await sql(`insert into seats(org_id,email,roles) values ('${team}','bob@example.com',array['Department lead']);
    update organizations set procurement=null, finance=null where id='${team}';
    update agreements set stage='In review', body='{"title":"Work","scope":"Content","vendor":"Northstar","amount":120,"start":"2027-01-01","end":"2027-01-31"}';`)
  await assert.rejects(sql("update agreements set stage='Active',step=1"),/Transition denied/)
  await login('eve')
  assert.equal(await reserve(team,true),'forbidden')
  assert.equal((await rows('select * from seats')).length,0)
  assert.equal((await rows('select * from agreements')).length,0)
  await sql("insert into organizations(name) values('Other')")
  const [{id:other}]=await rows('select id from organizations')
  await sql(`insert into vendors(name,org_id) values ('Northstar','${other}')`)
  assert.equal((await rows('select * from vendors')).length,1)
  await assert.rejects(sql(`insert into vendors(name,org_id) values ('Other','${team}')`))
  await login('bob')
  await assert.rejects(sql("update seats set user_id='bob',roles=array['Admin']"),/Invitation invalid/)
  await sql("update seats set user_id='bob'")
  assert.equal(await reserve(team,true),'forbidden')
  assert.equal(await reserve(team,false),'ok')
  await sql("update agreements set stage='Active',step=1")
  assert.equal((await rows("select stage from agreements"))[0].stage,'Active')
  await login('alice')
  await sql("update seats set active=false where user_id='bob'")
  await login('bob')
  assert.equal((await rows('select * from agreements')).length,0)
  await db.close()
  console.log('Migration, organization isolation, onboarding, routing and revocation passed')
} finally {rmSync(dir,{recursive:true,force:true})}
