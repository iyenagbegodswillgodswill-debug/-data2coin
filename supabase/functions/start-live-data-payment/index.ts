import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type, x-supabase-api-version","Access-Control-Allow-Methods":"GET, POST, OPTIONS","Access-Control-Max-Age":"86400","Vary":"Origin","Content-Type":"application/json","Cache-Control":"no-store"};
function reply(data: unknown,status=200){return new Response(JSON.stringify(data),{status,headers:cors});}
function ghPhone(value:unknown):string{let d=String(value??"").replace(/\D/g,"");if(d.startsWith("233"))d="0"+d.slice(3);if(d.length===9)d="0"+d;return d;}
function getSecretKey():string{const direct=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");if(direct)return direct;const keys=Deno.env.get("SUPABASE_SECRET_KEYS");if(!keys)return "";try{return JSON.parse(keys).default||"";}catch{return "";}}
const NETWORK_MAP: Record<string, string> = {
  "MTN": "MTN",
  "TELECEL": "Telecel",
  "AT": "AT-iShare",
  "AT-ISHARE": "AT-iShare",
  "AT-BIGTIME": "AT-BigTime"
};
function supplierNetwork(value: unknown): string {
  const raw = String(value ?? "MTN").trim();
  return NETWORK_MAP[raw.toUpperCase()] || "";
}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return reply({success:false,error:"POST requests only."},405);
 try{
  const body=await req.json();const network=supplierNetwork(body.network);const recipient=ghPhone(body.recipient_phone);const payer=ghPhone(body.payment_phone);const volumeGb=Number(body.volume_gb);
  if(!network)return reply({success:false,error:"Choose MTN, Telecel, AT-iShare or AT-BigTime."},400);
  const validPhone=/^(?:020|023|024|025|026|027|028|029|050|053|054|055|056|057|059)\d{7}$/;
  if(!validPhone.test(recipient)||!validPhone.test(payer))return reply({success:false,error:"Enter valid Ghana mobile numbers for both the buyer and recipient."},400);
  if(!Number.isFinite(volumeGb)||volumeGb<=0)return reply({success:false,error:"Please select a valid "+network+" package."},400);
  const supabaseUrl=Deno.env.get("SUPABASE_URL");const supabaseKey=getSecretKey();const kingflexyKey=(Deno.env.get("KINGFLEXY_API_KEY")||"").trim();
  if(!supabaseUrl||!supabaseKey||!kingflexyKey)return reply({success:false,error:"Order service or live supplier catalogue is not configured."},503);
  const supabase=createClient(supabaseUrl,supabaseKey,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:settings,error:settingsError}=await supabase.from("data2coin_ai_settings").select("sales_paused").eq("id",1).single();
  if(settingsError||settings?.sales_paused)return reply({success:false,error:"Data orders are temporarily unavailable while we resolve existing orders. No payment has been requested."},503);
  const catalogResponse=await fetch("https://api.kingflexygh.com/api/v2/packages?network="+encodeURIComponent(network),{headers:{"Authorization":kingflexyKey,"Accept":"application/json"},signal:AbortSignal.timeout(12000)});
  const raw=await catalogResponse.text();let catalog:any;try{catalog=JSON.parse(raw);}catch{catalog={};}
  const packages=catalog?.data?.packages||catalog?.result?.data?.packages||catalog?.packages||[];
  if(!catalogResponse.ok||!Array.isArray(packages))return reply({success:false,error:"Could not verify the live "+network+" package price. Please try again."},502);
  const selected=packages.find((p:any)=>Number(p.volume_gb)===volumeGb&&Number(p.price??p.price_ghs??p.cost??p.amount)>0);
  if(!selected)return reply({success:false,error:"This "+network+" package is no longer available. Refresh the package list."},409);
  const supplierCost=Number(selected.price??selected.price_ghs??selected.cost??selected.amount);const retail=Math.round((supplierCost*1.05+Number.EPSILON)*100)/100;
  const size=String(selected.size||selected.bundle_size||(volumeGb+" GB"));const orderId=crypto.randomUUID();const paymentReference="D2C-MOMO-"+orderId.replace(/-/g,"").toUpperCase();
  const {data:order,error:insertError}=await supabase.from("live_data_orders").insert({id:orderId,network,package_size:size,volume_gb:volumeGb,recipient_phone:recipient,payer_phone:payer,customer_email:"order-"+orderId+"@no-reply.data2coin.app",supplier_cost_ghs:supplierCost,retail_price_ghs:retail,supplier_reference:"D2C-SUP-"+orderId.replace(/-/g,"").toUpperCase(),payment_reference:paymentReference,provider_message:"Awaiting manual MoMo payment confirmation. No supplier order has been sent yet."}).select("id,tracking_token,retail_price_ghs,package_size,network,payer_phone,recipient_phone,payment_reference,customer_reference").single();
  if(insertError||!order){console.error("Manual MoMo order insert failed:",insertError);return reply({success:false,error:"Could not create the checkout order."},500);}
  return reply({success:true,mode:"manual_momo",order_id:order.id,tracking_token:order.tracking_token,network:order.network,package_size:order.package_size,amount_ghs:Number(order.retail_price_ghs),payer_phone:order.payer_phone,recipient_phone:order.recipient_phone,payment_reference:order.payment_reference,customer_reference:order.customer_reference,receiving_account_name:"Haruna Sambiani",receiving_account_number:"055 389 7766",payment_status:"pending",fulfillment_status:"not_started",message:"Manual MoMo checkout created. Pay the exact amount to the Data2Coin MoMo account. Delivery starts after administrator confirmation."});
 }catch(error){console.error("start-live-data-payment:",error);return reply({success:false,error:"Something went wrong while preparing your checkout."},500);}
});