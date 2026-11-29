"""Run existing release checks against a frozen set of reviewed article inputs."""
import datetime, hashlib, json, os, subprocess, time
from pathlib import Path
OUT=Path(__file__).resolve().parent
ROOT=OUT.parents[1]
SITE=ROOT/'projects/site'
contract=json.loads((OUT/'reviewed-article-contract.json').read_text())
plan=json.loads((OUT/'build-plan.json').read_text())
env=dict(os.environ)
env['PATH']='/Users/ahimanikya/.nvm/versions/node/v25.8.1/bin:'+env.get('PATH','')
env['ASTRO_TELEMETRY_DISABLED']='1'
logs=OUT/'checks';logs.mkdir(exist_ok=True)
results=[]
pdf=json.loads((ROOT/'projects/odia-dhaga/pdf-delivery.json').read_text())
def pdf_hash():
 path=ROOT/'projects/odia-dhaga/odia-dhaga-book.pdf'
 assert path.stat().st_size==pdf['bytes'],'Actual Dhaga PDF size changed'
 digest=hashlib.sha256(path.read_bytes()).hexdigest()
 assert digest==pdf['sha256'],'Actual Dhaga PDF bytes changed'
 return digest
def current():
 return {p:hashlib.sha256((ROOT/p).read_bytes()).hexdigest() for p in contract['source_hashes']}
for item in plan:
 assert current()==contract['source_hashes'],'Frozen inputs changed before '+item['stage']
 before_pdf=pdf_hash()
 start=time.monotonic()
 with (logs/(item['stage']+'.log')).open('w') as stream:
  result=subprocess.run(item['command'],cwd=SITE,env=env,stdout=stream,stderr=subprocess.STDOUT)
 after=current();after_pdf=pdf_hash()
 results.append({**item,'exit_code':result.returncode,'elapsed_seconds':round(time.monotonic()-start,2),'source_hashes':after,'dhaga_pdf_sha256_before':before_pdf,'dhaga_pdf_sha256_after':after_pdf,'frozen_inputs_exact':after==contract['source_hashes'],'finished_at':datetime.datetime.now(datetime.timezone.utc).isoformat(),'log':str((logs/(item['stage']+'.log')).relative_to(ROOT))})
 (OUT/'build-results.json').write_text(json.dumps(results,indent=2)+'\n')
 print(item['stage'],result.returncode,flush=True)
 if result.returncode or after!=contract['source_hashes']:raise SystemExit(result.returncode or 1)
