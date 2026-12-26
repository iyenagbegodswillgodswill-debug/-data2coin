import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"https://iyenagbegodswillgodswill-debug.github.io","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json","Cache-Control":"no-store"};
function reply(data:unknown,status=200){return new Response(JSON.stringify(data),{status,headers:cors});}
function ghPhone(v:unknown){let d=String(v??"").replace(/\D/g,"");if(d.startsWith("233"))d="0"+d.slice(3);if(d.length===9)d="0"+d;return d;}
const VALID=new Set(["ecg","ghana_water","dstv","gotv","startimes"]);
Deno.serve(async(req:Request)=>{if(req.method==="OPTIONS")return new Response("ok",{headers:cors});if(req.method!=="POST")return reply({success:false,error:"POST requests only."},405);try{
const b=await req.json(),biller=String(b.biller||"").toLowerCase(),account=String(b.account||"").trim(),phone=ghPhone(b.lookup_phone),payer=ghPhone(b.payer_phone),amount=Number(b.amount_ghs),customerConfirmed=b.customer_confirmed===true,validPhone=/^(?:020|023|024|025|026|027|028|029|050|053|054|055|056|057|059)\d{7}$/;
if(!VALID.has(biller)||!account||account.length>30)return reply({success:false,error:"Invalid biller or account number."},400);
if(!customerConfirmed)return reply({success:false,error:"Confirm the verified bill account details before continuing."},400);
if((biller==="ecg"||biller==="ghana_water")&&!validPhone.test(phone))return reply({success:false,error:"Enter a valid registered Ghana phone number."},400);
if(!validPhone.test(payer))return reply({success:false,error:"Enter a valid Ghana MoMo payer number."},400);
if(!Number.isFinite(amount)||amount<1||amount>5000||Math.round(amount*100)!==amount*100)return reply({success:false,error:"Enter a bill amount from GH₵1 to GH₵5,000."},400);
const url=Deno.env.get("SUPABASE_URL"),keys=Deno.env.get("SUPABASE_SECRET_KEYS");let dbKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";if(!dbKey&&keys){try{dbKey=JSON.parse(keys).default||""}catch{}}
if(!url||!dbKey)return reply({success:false,error:"Bill checkout is not configured."},503);
const db=createClient(url,dbKey,{auth:{persistSession:false,autoRefreshToken:false}});
const {data:settings,error:settingsError}=await db.from("data2coin_ai_settings").select("sales_paused,sales_pause_reason").eq("id",1).single();
if(settingsError||settings?.sales_paused)return reply({success:false,error:settings?.sales_pause_reason||"Bill payments are temporarily paused for safety. No payment has been requested."},503);
const key=Deno.env.get("KINGFLEXY_COMMISSION_API_KEY");if(!key)return reply({success:false,error:"The live bill-payment service is not configured."},503);
const q=new URLSearchParams({biller,account});if(phone)q.set("phone",phone);
const verify=await fetch("https://api.kingflexygh.com/api/v2/utilities/lookup?"+q.toString(),{headers:{Authorization:key,Accept:"application/json"}});
const verified=await verify.json().catch(()=>null);if(!verify.ok||!verified)return reply({success:false,error:"Account verification failed. Please verify the account again."},422);
const id=crypto.randomUUID(),reference="D2C-MOMO-"+id.replace(/-/g,"").toUpperCase(),supplierReference="D2C-KF-BILL-"+id.replace(/-/g,"").toUpperCase(),retail=Math.round((amount*1.05+Number.EPSILON)*100)/100;
const labels:any={ecg:"ECG",ghana_water:"Ghana Water",dstv:"DStv",gotv:"GOtv",startimes:"StarTimes"};
const {data:order,error}=await db.from("live_utility_orders").insert({id,biller,biller_label:labels[biller],account_number:account,lookup_phone:phone||null,lookup_payload:verified,face_value_ghs:amount,retail_price_ghs:retail,payer_phone:payer,payment_reference:reference,supplier_reference:supplierReference,payment_status:"pending",fulfillment_status:"not_started",approval_status:"pending",provider_message:"Awaiting MoMo payment confirmation. No bill has been paid."}).select("id,tracking_token,biller_label,account_number,face_value_ghs,retail_price_ghs,payer_phone,payment_reference,customer_reference,approval_status,payment_status,fulfillment_status").single();
if(error||!order){console.error("utility order insert",error);return reply({success:false,error:"Could not save this bill checkout."},500);}
return reply({success:true,mode:"manual_momo",order,receiving_account_name:"Haruna Sambiani",receiving_account_number:"055 389 7766",message:"Bill checkout created. Pay the exact customer total using the reference shown. The order will remain pending until payment is verified; no bill has been paid yet."});
}catch(e){console.error("create utility checkout",e);return reply({success:false,error:"Could not prepare this bill checkout."},500);}});