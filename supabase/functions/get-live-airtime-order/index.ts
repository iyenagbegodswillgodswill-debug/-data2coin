import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"https://iyenagbegodswillgodswill-debug.github.io","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json"};
function reply(data:unknown,status=200){return new Response(JSON.stringify(data),{status,headers:cors});}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return reply({success:false,error:"POST requests only."},405);
 try{
  const body=await req.json();
  if(typeof body.order_id!=="string"||typeof body.tracking_token!=="string")return reply({success:false,error:"Order details are missing."},400);
  const url=Deno.env.get("SUPABASE_URL"),keys=Deno.env.get("SUPABASE_SECRET_KEYS");
  const dbKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||(keys?JSON.parse(keys).default:"");
  if(!url||!dbKey)return reply({success:false,error:"Order service is unavailable."},500);
  const db=createClient(url,dbKey,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:order,error}=await db.from("live_airtime_orders")
   .select("id,network,recipient_phone,amount_ghs,retail_price_ghs,payment_status,fulfillment_status,provider_message,created_at,delivered_at,supplier_reference,tracking_token")
   .eq("id",body.order_id).eq("tracking_token",body.tracking_token).maybeSingle();
  if(error||!order)return reply({success:false,error:"Order not found."},404);

  if(order.payment_status==="paid"&&["pending_provider","processing"].includes(order.fulfillment_status)){
   const apiKey=Deno.env.get("KINGFLEXY_COMMISSION_API_KEY");
   if(!apiKey)return reply({success:true,order:{...order,tracking_token:undefined}});
   try{
    const upstream=await fetch("https://api.kingflexygh.com/api/v2/airtime/orders/"+encodeURIComponent(order.supplier_reference),{
     headers:{"Authorization":apiKey,"Accept":"application/json"}
    });
    const raw=await upstream.text();let result:any={};try{result=JSON.parse(raw)}catch{result={message:"Supplier returned a non-JSON response."}}
    if(upstream.ok&&result?.success===true){
     const state=String(result?.data?.status||result?.status||"").toLowerCase();
     if(["completed","success","successful","delivered"].includes(state)){
      await db.from("live_airtime_orders").update({fulfillment_status:"delivered",provider_order_id:String(result?.data?.order_id||result?.data?.id||order.provider_order_id||""),provider_message:String(result?.message||"Airtime delivery confirmed by supplier."),delivered_at:new Date().toISOString()}).eq("id",order.id);
     }else if(["failed","refunded","rejected","cancelled"].includes(state)){
      await db.from("live_airtime_orders").update({fulfillment_status:"manual_review",payment_status:"refund_required",provider_message:"Supplier status: "+state+". Check the supplier wallet/order and arrange a customer refund if required."}).eq("id",order.id);
     }else{
      await db.from("live_airtime_orders").update({fulfillment_status:"pending_provider",provider_message:String(result?.message||"Supplier is still processing the airtime order.")}).eq("id",order.id);
     }
    }else{
     await db.from("live_airtime_orders").update({provider_message:"Could not refresh supplier status. The order remains under monitoring."}).eq("id",order.id);
    }
   }catch(_){/* Keep the last known status; never repeat a purchase here. */}
  }
  const {data:latest}=await db.from("live_airtime_orders")
   .select("id,network,recipient_phone,amount_ghs,retail_price_ghs,payment_status,fulfillment_status,provider_message,created_at,delivered_at")
   .eq("id",order.id).single();
  return reply({success:true,order:latest});
 }catch(error){console.error("get-live-airtime-order",error);return reply({success:false,error:"Could not check this airtime order."},500);}
});