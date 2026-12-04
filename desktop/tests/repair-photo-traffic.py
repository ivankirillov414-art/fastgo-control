"""Synthetic Chromium regression, no live services. CHROMIUM=/path/to/chrome python3 this-file"""
import json, os, struct
from pathlib import Path
from playwright.sync_api import sync_playwright
source=(Path(__file__).resolve().parents[1]/'web/workshop/repair-steps.js').read_text(encoding='utf-8')
pixels=bytes([0x80,0xA0,0x10])*256*256
image=b'BM'+struct.pack('<IHHI',54+len(pixels),0,0,54)+struct.pack('<IiiHHIIiiII',40,256,256,1,24,0,len(pixels),0,0,0,0)+pixels
files=['one.bmp','two.bmp','three.bmp']
entry="""
import {renderStepRepair} from './repair-steps.js';
window.state={actor:'A',role:'owner',project:'P',paths:['one.bmp','two.bmp','three.bmp'],token:1};
window.openRepair=async(step='card')=>{
 const token=++state.token;
 const ctx={get token(){return state.token}, me:{role:state.role,profile_id:state.actor},catalog:async()=>({services:[]}),setDirty(){},href:()=>'#',mount:html=>{document.body.innerHTML=html;return true}};
 await renderStepRepair(ctx,{id:'fixture',step},token);
};
"""
core="""
export const esc=String,money=String,date=String,fio=()=>'',number=()=>1;
export async function api(action,params){
 if(action==='get')return {record:{id:'fixture',status:'repair',model:'Fixture',works:[],step_state:{},fault_photo_paths:state.paths},events:[],payments:[]};
 if(action!=='signed_url')throw Error('Unexpected action');
 const response=await fetch('/sign?'+new URLSearchParams({...params,actor:state.actor,role:state.role,project:state.project}));
 if(!response.ok)throw Error('Denied');
 const result=await response.json();
 if(window.hold){window.hold=false;await new Promise(done=>window.resume=done);}
 return result;
}
"""
stubs={'core.js':core,'service-editor.js':'export const canServiceEdit=()=>false,serviceManager=()=>false,editServiceRepair=()=>{};',
       'parts-pickup.js':'export const showPartsPickup=()=>{};', 'photo-upload.js':'export const uploadOrderFiles=()=>{};',
       'repair-payment-code.js':'export const repairPaymentLink=()=>"";', 'print-client.js':'export const enqueueRepairCompletion=()=>{};'}
from urllib.parse import urlsplit,parse_qs
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ['CHROMIUM'])
 page=browser.new_page(); sign=[]; gets=[]; lengths=[]; errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 def route(r):
  u=urlsplit(r.request.url); p=u.path.lstrip('/');assert u.hostname=='photo-fixture.invalid'
  if not p:return r.fulfill(content_type='text/html',body='<body><script type="module" src="/entry.js"></script></body>')
  if p=='sign':
   q={k:v[0] for k,v in parse_qs(u.query).items()};sign.append(q)
   denied=q['role']=='denied' or q['actor']!='A' or q['project']!='P'
   body='{}' if denied else json.dumps({'url':'https://photo-fixture.invalid/pixels/'+str(len(sign)).zfill(5)})
   lengths.append(len(body.encode()));return r.fulfill(status=403 if denied else 200,content_type='application/json',body=body)
  if p.startswith('pixels/'):
   gets.append(p);return r.fulfill(content_type='image/bmp',body=image,headers={'Cache-Control':'no-store'})
  modules={**stubs,'entry.js':entry,'repair-steps.js':source}
  return r.fulfill(content_type='application/javascript',body=modules[p])
 page.route('**/*',route);page.goto('https://photo-fixture.invalid');page.wait_for_function("typeof openRepair==='function'")
 page.evaluate("window.hold=true;openRepair()");page.wait_for_function("typeof resume==='function'")
 page.click('#rs-photos');page.wait_for_function("document.querySelectorAll('#rs-photo-grid img').length===3 && [...document.images].every(x=>x.naturalWidth===256)")
 page.evaluate('resume()');page.evaluate('new Promise(r=>setTimeout(r,200))');page.wait_for_load_state('networkidle')
 copies=page.locator('#rs-photo-grid img').count()
 page.click('[data-step=works]');page.evaluate('new Promise(r=>setTimeout(r,200))');page.wait_for_load_state('networkidle')
 result={'signed':len(sign),'downloads':len(gets),'image_body_bytes':len(gets)*len(image),'sign_body_bytes':sum(lengths),'gallery_images':copies}
 print(result,flush=True)
 assert result['signed']==4 and result['downloads']==3 and copies==3
 for field,value in [('actor','B'),('role','denied'),('project','Q')]:
  page.evaluate("([key,v])=>{Object.assign(state,{actor:'A',role:'owner',project:'P'});state[key]=v;return openRepair('photos')}",[field,value])
  page.evaluate('new Promise(r=>setTimeout(r,200))');page.wait_for_load_state('networkidle');assert page.locator('#rs-photo-grid img').count()==0 and len(gets)==3
 page.evaluate("Object.assign(state,{actor:'A',role:'owner',project:'P',paths:['replacement.bmp']});openRepair()")
 page.wait_for_function("document.querySelector('#rs-cover img')?.naturalWidth===256");assert sign[-1]['path']=='replacement.bmp'
 assert not errors,errors
 browser.close()
