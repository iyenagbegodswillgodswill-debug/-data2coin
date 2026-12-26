import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"https://iyenagbegodswillgodswill-debug.github.io","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json"};
function reply(data:unknown,status=200){return new Response(JSON.stringify(data),{status,headers:cors});}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return reply({success:false,error:"POST requests only."},405);
 try{
  const token=(req.headers.get("Authorization")||"").replace(/^Bearer\s+/i,"");
  if(!token)return reply({success:false,error:"Sign in required."},401);
  const url=Deno.env.get("SUPABASE_URL"),pubs=Deno.env.get("SUPABASE_PUBLISHABLE_KEYS"),secretKeys=Deno.env.get("SUPABASE_SECRET_KEYS");
  let publicKey=Deno.env.get("SUPABASE_ANON_KEY")||"";
  if(!publicKey&&pubs){try{publicKey=JSON.parse(pubs).default||""}catch{}}
  const serviceKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||(secretKeys?JSON.parse(secretKeys).default:"");
  if(!url||!publicKey||!serviceKey)return reply({success:false,error:"Admin service configuration is incomplete."},500);
  const userClient=createClient(url,publicKey,{global:{headers:{Authorization:"Bearer "+token}},auth:{persistSession:false,autoRefreshToken:false}});
  const {data:userData,error:userError}=await userClient.auth.getUser(token);
  if(userError||!userData.user)return reply({success:false,error:"Your admin session is invalid. Sign in again."},401);
  const {data:admin,error:adminError}=await userClient.from("admin_users").select("user_id").eq("user_id",userData.user.id).maybeSingle();
  if(adminError||!admin||userData.user.id!=="53862359-f3de-43d9-a61a-a54ad875088c")return reply({success:false,error:"This account is not authorised for the Data2Coin admin dashboard."},403);

  const db=createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
  const [dataResult,airtimeResult,utilityResult,legacyResult,momoResult,settingsResult]=await Promise.all([
   db.from("live_data_orders").select("id,created_at,package_size,volume_gb,recipient_phone,payer_phone,supplier_cost_ghs,retail_price_ghs,payment_fee_ghs,payment_reference,customer_reference,supplier_reference,payment_status,fulfillment_status,provider_order_id,provider_message,paid_at,delivered_at").order("created_at",{ascending:false}).limit(300),
   db.from("live_airtime_orders").select("id,created_at,network,recipient_phone,payer_phone,amount_ghs,supplier_cost_ghs,retail_price_ghs,payment_fee_ghs,payment_reference,customer_reference,supplier_reference,payment_status,fulfillment_status,provider_order_id,provider_message,paid_at,delivered_at").order("created_at",{ascending:false}).limit(300),
   db.from("live_utility_orders").select("id,created_at,biller,biller_label,account_number,lookup_phone,customer_name,face_value_ghs,retail_price_ghs,payer_phone,payment_reference,customer_reference,supplier_reference,supplier_order_id,payment_status,fulfillment_status,approval_status,approved_at,paid_at,delivered_at,provider_message").order("created_at",{ascending:false}).limit(300),
   db.from("data_orders").select("id,created_at,buyer_contact,amount_ghs,status,delivery_status,delivered_at").order("created_at",{ascending:false}).limit(100),
   db.from("data2coin_ai_events").select("id,created_at,severity,action,reason,result,metadata").eq("event_type","mtn_momo_sms_received").order("created_at",{ascending:false}).limit(100),
   db.from("data2coin_ai_settings").select("sales_paused,sales_pause_reason,payment_approval_mode,manual_payment_review_enabled,ai_payment_review_enabled").eq("id",1).single()
  ]);
  if(dataResult.error||airtimeResult.error||utilityResult.error){console.error("Admin purchase queries failed",dataResult.error,airtimeResult.error,utilityResult.error);return reply({success:false,error:"Could not load direct-purchase records."},500)}
  if(legacyResult.error)console.error("Legacy order history unavailable",legacyResult.error);
  if(settingsResult.error||!settingsResult.data)return reply({success:false,error:"Payment approval settings could not be loaded. Approval controls are disabled until settings are available."},503);
  const dataOrders=(dataResult.data||[]).map((o:any)=>({...o,service_type:"data",supplier_cost_ghs:Number(o.supplier_cost_ghs||0),payment_fee_ghs:o.payment_fee_ghs===null?null:Number(o.payment_fee_ghs||0)}));
  const airtimeOrders=(airtimeResult.data||[]).map((o:any)=>({...o,service_type:"airtime",package_size:o.network+" airtime · GH₵"+Number(o.amount_ghs).toFixed(2),supplier_cost_ghs:Number(o.supplier_cost_ghs??o.amount_ghs??0),payment_fee_ghs:o.payment_fee_ghs===null?null:Number(o.payment_fee_ghs||0)}));
  const utilityOrders=(utilityResult.data||[]).map((o:any)=>({...o,service_type:"utility",package_size:o.biller_label+" bill · "+o.account_number,recipient_phone:o.lookup_phone||"—",network:o.biller,supplier_cost_ghs:Number(o.face_value_ghs||0),retail_price_ghs:Number(o.retail_price_ghs||0),payment_fee_ghs:0,provider_order_id:o.supplier_order_id,provider_message:o.provider_message||("Approval: "+o.approval_status)}));
  const allOrders=[...dataOrders,...airtimeOrders,...utilityOrders].sort((a:any,b:any)=>new Date(b.created_at).getTime()-new Date(a.created_at).getTime());
  // Show genuine customer orders from all live service tables. Keep TEST MODE previews out of the active feed without deleting their audit records.
  const orders=allOrders.filter((o:any)=>!String(o.provider_message||"").startsWith("TEST MODE:"));
  const paid=orders.filter((o:any)=>["paid","refund_required"].includes(o.payment_status));
  const delivered=orders.filter((o:any)=>o.fulfillment_status==="delivered");
  const pending=orders.filter((o:any)=>o.payment_status==="pending");
  const rejected=orders.filter((o:any)=>o.payment_status==="rejected");
  const attention=orders.filter((o:any)=>["manual_review","pending_provider"].includes(o.fulfillment_status)||o.payment_status==="refund_required");
  const customers=new Set(orders.filter((o:any)=>o.payer_phone).map((o:any)=>o.payer_phone));
  const revenue=paid.reduce((sum:number,o:any)=>sum+Number(o.retail_price_ghs||0),0);
  const supplierCost=delivered.reduce((sum:number,o:any)=>sum+Number(o.supplier_cost_ghs||0),0);
  const grossMarkup=delivered.reduce((sum:number,o:any)=>sum+Number(o.retail_price_ghs||0)-Number(o.supplier_cost_ghs||0),0);
  const paymentFees=delivered.reduce((sum:number,o:any)=>sum+(o.payment_fee_ghs===null?Number(o.retail_price_ghs||0)*0.0195:Number(o.payment_fee_ghs)),0);
  const estimatedNetProfit=delivered.reduce((sum:number,o:any)=>sum+Number(o.retail_price_ghs||0)-Number(o.supplier_cost_ghs||0)-(o.payment_fee_ghs===null?Number(o.retail_price_ghs||0)*0.0195:Number(o.payment_fee_ghs)),0);
  const enrichedOrders=orders.map((o:any)=>({...o,gross_markup_ghs:Number((Number(o.retail_price_ghs||0)-Number(o.supplier_cost_ghs||0)).toFixed(2)),payment_fee_is_estimated:o.payment_fee_ghs===null,estimated_net_profit_ghs:o.fulfillment_status==="delivered"?Number((Number(o.retail_price_ghs||0)-Number(o.supplier_cost_ghs||0)-(o.payment_fee_ghs===null?Number(o.retail_price_ghs||0)*0.0195:Number(o.payment_fee_ghs))).toFixed(2)):null}));
  if(momoResult.error)console.error("MoMo notification inbox unavailable",momoResult.error);
  return reply({success:true,sales_paused:!!settingsResult.data.sales_paused,sales_pause_reason:settingsResult.data.sales_pause_reason||"",payment_approval_mode:settingsResult.data.payment_approval_mode,manual_payment_review_enabled:!!settingsResult.data.manual_payment_review_enabled,ai_payment_review_enabled:!!settingsResult.data.ai_payment_review_enabled,momo_notifications:[],summary:{total_orders:orders.length,customers:customers.size,verified_payments:paid.length,awaiting_payment:pending.length,rejected_payments:rejected.length,delivered:delivered.length,attention_required:attention.length,recorded_sales_ghs:Number(revenue.toFixed(2)),markup_rate:0.05,delivered_gross_markup_ghs:Number(grossMarkup.toFixed(2)),delivered_supplier_cost_ghs:Number(supplierCost.toFixed(2)),delivered_payment_fees_ghs:Number(paymentFees.toFixed(2)),estimated_net_profit_ghs:Number(estimatedNetProfit.toFixed(2))},orders:enrichedOrders,legacy_orders:[],legacy_history_warning:"These are preserved records from the former marketplace. Reconcile the paid/completed records before closing the old workflow."});
 }catch(error){console.error("admin-orders-dashboard",error);return reply({success:false,error:"Unable to load the admin dashboard."},500)}
});