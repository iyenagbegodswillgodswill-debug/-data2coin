import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"GET, OPTIONS","Content-Type":"application/json","Cache-Control":"no-store"};
const CATALOG_URL="https://api.kingflexygh.com/api/v2/bundles/catalog";
function reply(data:unknown,status=200){return new Response(JSON.stringify(data),{status,headers:cors});}
function serviceKey(){const direct=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");if(direct)return direct;try{return JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS")||"{}").default||""}catch{return ""}}
function field(o:any,names:string[]){for(const n of names){const k=Object.keys(o||{}).find(x=>x.toLowerCase()===n.toLowerCase());if(k!==undefined&&o[k]!==null&&o[k]!=="")return o[k]}return undefined}
function flatten(root:any,network:string){
 const out:any[]=[];const seen=new Set<object>();
 const walk=(v:any)=>{if(!v||typeof v!=="object"||seen.has(v))return;seen.add(v);if(Array.isArray(v)){for(const x of v)walk(x);return}
  const pack=field(v,["pack_id","packId"]);const value=field(v,["value"]);const amount=Number(field(v,["amount","price","price_ghs","supplier_price","cost"]));
  if((pack!==undefined||value!==undefined)&&Number.isFinite(amount)&&amount>0){
   const family=field(v,["family_label","family","category","bundle_type"]);
   const size=field(v,["size","bundle_size","volume","data"]);
   const name=field(v,["name","title","label","product_name","package_name","plan"])||size||family||"Data bundle";
   out.push({network,product_type:pack!==undefined?"special":"standard",product_name:String(name),product_size:size===undefined?null:String(size),family:family===undefined?null:String(family),validity:field(v,["validity","validity_period","duration"])??null,amount_ghs:amount,supplier_value:value===undefined?null:String(value),supplier_pack_id:pack===undefined?null:String(pack)});
  }
  for(const x of Object.values(v))walk(x);
 };
 walk(root);return out;
}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="GET")return reply({success:false,error:"GET requests only."},405);
 const raw=new URL(req.url).searchParams.get("network")||"";
 const n=raw.trim().toLowerCase();const network=n==="mtn"?"MTN":n==="telecel"?"Telecel":n==="at"||n==="airteltigo"?"AT":"";
 if(!network)return reply({success:false,error:"Choose MTN, Telecel, or AT."},400);
 const supabaseUrl=Deno.env.get("SUPABASE_URL")||"";const key=serviceKey();const supplierKey=(Deno.env.get("KINGFLEXY_COMMISSION_API_KEY")||"").trim();
 if(!supabaseUrl||!key||!supplierKey)return reply({success:false,error:"Catalogue service is not configured."},503);
 try{
  const db=createClient(supabaseUrl,key,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:cached}=await db.from("additional_bundle_catalog_cache").select("catalogue,fetched_at,etag").eq("network",network).maybeSingle();
  let payload=cached?.catalogue;let cache="fresh";
  if(!payload||Date.now()-new Date(cached.fetched_at).getTime()>=5*60*1000){
   const u=new URL(CATALOG_URL);u.searchParams.set("network",network);
   const headers:Record<string,string>={Authorization:supplierKey,Accept:"application/json"};
   if(cached?.etag)headers["If-None-Match"]=cached.etag;
   const response=await fetch(u.toString(),{method:"GET",headers,signal:AbortSignal.timeout(15000)});
   if(response.status===304&&cached?.catalogue){payload=cached.catalogue;cache="revalidated";await db.from("additional_bundle_catalog_cache").update({fetched_at:new Date().toISOString()}).eq("network",network)}
   else{
    const rawBody=await response.text();try{payload=JSON.parse(rawBody)}catch{payload=null}
    if(!response.ok||!payload)return reply({success:false,error:"Supplier catalogue could not be refreshed."},502);
    const {error}=await db.from("additional_bundle_catalog_cache").upsert({network,catalogue:payload,fetched_at:new Date().toISOString(),etag:response.headers.get("ETag"),supplier_status:response.status},{onConflict:"network"});
    if(error)return reply({success:false,error:"Catalogue cache could not be updated safely."},503);
    cache="refreshed";
   }
  }
  const products=flatten(payload,network).map((p:any)=>({network:p.network,product_type:p.product_type,product_name:p.product_name,product_size:p.product_size,family:p.family,validity:p.validity,retail_price_ghs:Math.round((p.amount_ghs*1.05+Number.EPSILON)*100)/100,supplier_value:p.supplier_value,supplier_pack_id:p.supplier_pack_id}));
  return reply({success:true,network,products,catalogue_cache:cache,read_only:true,checkout_enabled:false,message:"Catalogue preview only. Checkout is not open yet."});
 }catch(error){console.error("additional-bundle-public-catalog:",error);return reply({success:false,error:"Unable to load the bundle catalogue."},502)}
});