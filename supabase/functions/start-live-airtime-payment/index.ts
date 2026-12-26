import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors = {
  "Access-Control-Allow-Origin": "https://iyenagbegodswillgodswill-debug.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
  "Cache-Control": "no-store"
};
function reply(data: unknown, status = 200) { return new Response(JSON.stringify(data), { status, headers: cors }); }
function ghPhone(value: unknown): string {
  let d = String(value ?? "").replace(/\D/g, "");
  if (d.startsWith("233")) d = "0" + d.slice(3);
  if (d.length === 9) d = "0" + d;
  return d;
}
const NETWORKS = new Set(["MTN", "TELECEL", "AT"]);
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ success: false, error: "POST requests only." }, 405);
  try {
    const body = await req.json();
    const network = String(body.network || "").trim().toUpperCase();
    const recipient = ghPhone(body.recipient_phone);
    const payer = ghPhone(body.payment_phone);
    const amount = Number(body.amount_ghs);
    const validPhone = /^(?:020|023|024|025|026|027|028|029|050|053|054|055|056|057|059)\d{7}$/;
    if (!NETWORKS.has(network)) return reply({ success: false, error: "Choose MTN, Telecel or AT airtime." }, 400);
    if (!validPhone.test(recipient) || !validPhone.test(payer)) return reply({ success: false, error: "Enter valid Ghana mobile numbers for the buyer and recipient." }, 400);
    if (!Number.isInteger(amount) || amount < 1 || amount > 500) return reply({ success: false, error: "Enter an airtime amount from GH₵1 to GH₵500." }, 400);
    const url = Deno.env.get("SUPABASE_URL");
    const keys = Deno.env.get("SUPABASE_SECRET_KEYS");
    let dbKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
    if (!dbKey && keys) { try { dbKey = JSON.parse(keys).default || ""; } catch { dbKey = ""; } }
    if (!url || !dbKey) return reply({ success: false, error: "The order service is not configured." }, 503);
    const db = createClient(url, dbKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: settings, error: settingsError } = await db.from("data2coin_ai_settings")
      .select("sales_paused,sales_pause_reason").eq("id", 1).single();
    if (settingsError || settings?.sales_paused) {
      return reply({ success: false, error: settings?.sales_pause_reason || "Airtime sales are paused by the Data2Coin safety control. No payment has been requested." }, 503);
    }
    const retail = Math.round((amount * 1.05 + Number.EPSILON) * 100) / 100;
    const id = crypto.randomUUID();
    const supplierReference = "D2C-AIR-" + id.replace(/-/g, "").toUpperCase();
    const paymentReference = "D2C-MOMO-" + id.replace(/-/g, "").toUpperCase();
    const { data: order, error: insertError } = await db.from("live_airtime_orders").insert({
      id, network, recipient_phone: recipient, payer_phone: payer, amount_ghs: amount,
      supplier_cost_ghs: amount, retail_price_ghs: retail, payment_reference: paymentReference,
      supplier_reference: supplierReference,
      provider_message: "TEST MODE: manual MoMo checkout preview only. Payment verification and airtime fulfilment are disabled."
    }).select("id,tracking_token,network,recipient_phone,payer_phone,amount_ghs,retail_price_ghs,payment_reference,customer_reference").single();
    if (insertError || !order) {
      console.error("Airtime manual checkout insert failed:", insertError);
      return reply({ success: false, error: "Could not create the airtime checkout record." }, 500);
    }
    return reply({
      success: true, mode: "test_only", order_id: order.id, tracking_token: order.tracking_token,
      network: order.network, recipient_phone: order.recipient_phone, payer_phone: order.payer_phone,
      airtime_amount_ghs: Number(order.amount_ghs), amount_ghs: Number(order.retail_price_ghs),
      payment_reference: order.payment_reference, customer_reference: order.customer_reference, receiving_account_name: "Haruna Sambiani",
      receiving_account_number: "055 389 7766", payment_status: "pending", fulfillment_status: "not_started",
      message: "Test checkout created. Do not send money; payment verification and supplier delivery are not enabled."
    });
  } catch (error) {
    console.error("start-live-airtime-payment:", error);
    return reply({ success: false, error: "Something went wrong while preparing your airtime checkout." }, 500);
  }
});