import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "https://iyenagbegodswillgodswill-debug.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
};
const ADMIN_USER_ID = "53862359-f3de-43d9-a61a-a54ad875088c";
const API_URL = "https://api.kingflexygh.com/api/v2/bundles/purchase";
function reply(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: cors });
}
function serviceKey(): string {
  const direct = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (direct) return direct;
  const raw = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (!raw) return "";
  try { return JSON.parse(raw).default || ""; } catch { return ""; }
}
function publicKey(): string {
  const direct = Deno.env.get("SUPABASE_ANON_KEY") || "";
  if (direct) return direct;
  const raw = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
  if (!raw) return "";
  try { return JSON.parse(raw).default || ""; } catch { return ""; }
}
function safeOrder(o: any) {
  return {
    id: o.id, created_at: o.created_at, network: o.network,
    product_type: o.product_type, product_family: o.product_family,
    product_name: o.product_name, product_size: o.product_size,
    validity: o.validity, supplier_amount_ghs: o.supplier_amount_ghs,
    retail_price_ghs: o.retail_price_ghs, recipient_phone: o.recipient_phone,
    payer_phone: o.payer_phone, payment_reference: o.payment_reference,
    supplier_reference: o.supplier_reference, payment_status: o.payment_status,
    fulfillment_status: o.fulfillment_status, payment_approved_at: o.payment_approved_at,
    provider_order_id: o.provider_order_id, provider_message: o.provider_message,
    delivered_at: o.delivered_at,
  };
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ success: false, error: "POST requests only." }, 405);
  try {
    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\\s+/i, "");
    if (!token) return reply({ success: false, error: "Sign in required." }, 401);
    const url = Deno.env.get("SUPABASE_URL") || "";
    const pub = publicKey();
    const secret = serviceKey();
    if (!url || !pub || !secret) return reply({ success: false, error: "Admin service configuration is incomplete." }, 503);

    const userClient = createClient(url, pub, {
      global: { headers: { Authorization: "Bearer " + token } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: authData, error: authError } = await userClient.auth.getUser(token);
    if (authError || !authData.user) return reply({ success: false, error: "Your admin session is invalid. Sign in again." }, 401);
    const { data: admin, error: adminError } = await userClient.from("admin_users")
      .select("user_id").eq("user_id", authData.user.id).maybeSingle();
    if (adminError || !admin || authData.user.id !== ADMIN_USER_ID) {
      return reply({ success: false, error: "This account is not authorised for Data2Coin administration." }, 403);
    }

    const db = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
    const body = await req.json();
    const action = String(body?.action || "");

    if (action === "list") {
      const { data, error } = await db.from("additional_bundle_orders")
        .select("*").order("created_at", { ascending: false }).limit(200);
      if (error) return reply({ success: false, error: "Could not load additional bundle orders." }, 500);
      return reply({ success: true, orders: (data || []).map(safeOrder) });
    }

    const orderId = String(body?.order_id || "");
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(orderId)) {
      return reply({ success: false, error: "A valid order ID is required." }, 400);
    }

    if (action === "confirm_payment") {
      const note = String(body?.note || "Manually verified against the incoming MoMo receipt.").slice(0, 500);
      const { data, error } = await db.from("additional_bundle_orders")
        .update({
          payment_status: "paid",
          payment_approved_by: authData.user.id,
          payment_approved_at: new Date().toISOString(),
          payment_approval_method: "manual_momo_admin",
          payment_approval_note: note,
          paid_at: new Date().toISOString(),
        })
        .eq("id", orderId).eq("payment_status", "pending").eq("fulfillment_status", "not_started")
        .select("*").maybeSingle();
      if (error) return reply({ success: false, error: "Could not record payment approval." }, 500);
      if (!data) return reply({ success: false, error: "Order is no longer awaiting payment. No changes were made." }, 409);
      return reply({ success: true, message: "Manual MoMo payment confirmation recorded. Supplier delivery has NOT started.", order: safeOrder(data) });
    }


    if (action === "reconcile") {
      const { data: order, error: readError } = await db.from("additional_bundle_orders")
        .select("*").eq("id", orderId).maybeSingle();
      if (readError || !order) return reply({ success: false, error: "Order not found." }, 404);
      if (!["processing", "pending_provider", "manual_review"].includes(order.fulfillment_status)) {
        return reply({ success: false, error: "This order is not awaiting supplier reconciliation.", order: safeOrder(order) }, 409);
      }
      const apiKey = (Deno.env.get("KINGFLEXY_COMMISSION_API_KEY") || "").trim();
      if (!apiKey) return reply({ success: false, error: "Commission Services key is not configured. No supplier request was sent." }, 503);
      const statusUrl = "https://api.kingflexygh.com/api/v2/bundles/orders/" + encodeURIComponent(order.supplier_reference);
      let response: Response;
      let raw = "";
      try {
        response = await fetch(statusUrl, {
          method: "GET",
          headers: { Authorization: apiKey, Accept: "application/json" },
          signal: AbortSignal.timeout(15000),
        });
        raw = await response.text();
      } catch (_error) {
        return reply({ success: false, error: "Could not retrieve supplier status. The order remains unchanged; do not send another purchase." }, 502);
      }
      let payload: any;
      try { payload = JSON.parse(raw); } catch { payload = { message: "Supplier returned a non-JSON response." }; }
      if (!response.ok) {
        return reply({ success: false, error: "Supplier status lookup returned HTTP " + response.status + ". The order remains unchanged.", supplier_reference: order.supplier_reference }, 502);
      }
      const status = String(payload?.data?.status || payload?.status || "").toLowerCase();
      if (!status) return reply({ success: false, error: "Supplier response did not contain a recognised order status. The order remains unchanged.", supplier_reference: order.supplier_reference }, 502);
      const terminalDelivered = status === "completed" || status === "delivered";
      const terminalFailed = status === "failed" || status === "refunded";
      const next = terminalDelivered ? "delivered" : terminalFailed ? "failed" : "pending_provider";
      const { data: saved, error: saveError } = await db.from("additional_bundle_orders").update({
        fulfillment_status: next,
        provider_order_id: payload?.data?.order_id || payload?.order_id || order.provider_order_id,
        provider_order_reference: payload?.data?.order_reference || order.supplier_reference,
        provider_message: String(payload?.message || payload?.data?.message || ("Supplier status: " + status)).slice(0, 1000),
        provider_response: { http_status: response.status, body: payload },
        delivered_at: terminalDelivered ? (order.delivered_at || new Date().toISOString()) : null,
      }).eq("id", orderId).select("*").maybeSingle();
      if (saveError || !saved) return reply({ success: false, error: "Could not save supplier status. Do not send another purchase." }, 500);
      return reply({ success: true, supplier_status: status, order: safeOrder(saved) });
    }

    if (action === "fulfill") {
      const { data: order, error: readError } = await db.from("additional_bundle_orders")
        .select("*").eq("id", orderId).maybeSingle();
      if (readError || !order) return reply({ success: false, error: "Order not found." }, 404);
      if (order.payment_status !== "paid" || !order.payment_approved_at || !order.payment_approved_by) {
        return reply({ success: false, error: "Manual MoMo approval is required before supplier fulfilment." }, 409);
      }
      if (order.fulfillment_status !== "not_started") {
        return reply({ success: false, error: "This order has already entered fulfilment or requires manual reconciliation. No second purchase was sent.", order: safeOrder(order) }, 409);
      }

      // Claim the order before contacting the supplier. This prevents two admin clicks
      // from creating concurrent supplier purchases.
      const { data: claimed, error: claimError } = await db.from("additional_bundle_orders")
        .update({ fulfillment_status: "processing", provider_message: "Admin-authorised supplier request is being sent." })
        .eq("id", orderId).eq("payment_status", "paid").eq("fulfillment_status", "not_started")
        .select("*").maybeSingle();
      if (claimError || !claimed) return reply({ success: false, error: "Order could not be claimed for fulfilment. Check its current status before doing anything else." }, 409);

      const apiKey = (Deno.env.get("KINGFLEXY_COMMISSION_API_KEY") || "").trim();
      if (!apiKey) {
        await db.from("additional_bundle_orders").update({
          fulfillment_status: "not_started",
          provider_message: "Commission Services key is not configured. No supplier request was sent; fulfilment can be attempted after server configuration is corrected.",
        }).eq("id", orderId).eq("fulfillment_status", "processing");
        return reply({ success: false, error: "Supplier key is not configured. No supplier purchase was sent." }, 503);
      }

      const supplierBody: Record<string, unknown> = {
        beneficiary_phone: order.recipient_phone,
        reference: order.supplier_reference,
      };
      if (order.product_type === "special") {
        if (!order.supplier_pack_id) {
          await db.from("additional_bundle_orders").update({ fulfillment_status: "manual_review", provider_message: "Missing Special Bundle pack ID. No supplier request was sent." }).eq("id", orderId);
          return reply({ success: false, error: "Special Bundle pack ID is missing. No supplier request was sent." }, 422);
        }
        supplierBody.pack_id = order.supplier_pack_id;
      } else {
        if (!order.supplier_value || !order.supplier_amount_ghs) {
          await db.from("additional_bundle_orders").update({ fulfillment_status: "manual_review", provider_message: "Missing exact Standard Bundle catalogue identifiers. No supplier request was sent." }).eq("id", orderId);
          return reply({ success: false, error: "Exact Standard Bundle catalogue values are missing. No supplier request was sent." }, 422);
        }
        supplierBody.network = order.network;
        supplierBody.value = order.supplier_value;
        supplierBody.amount = Number(order.supplier_amount_ghs);
      }

      let upstream: Response;
      let raw = "";
      try {
        upstream = await fetch(API_URL, {
          method: "POST",
          headers: { Authorization: apiKey, "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(supplierBody),
          signal: AbortSignal.timeout(20000),
        });
        raw = await upstream.text();
      } catch (_error) {
        await db.from("additional_bundle_orders").update({
          fulfillment_status: "manual_review",
          provider_message: "Supplier request outcome is unknown because the connection ended. Do not retry with a new reference; reconcile this exact reference first.",
        }).eq("id", orderId).eq("fulfillment_status", "processing");
        return reply({ success: false, error: "Supplier response was not received. Order moved to manual review; no automatic retry will occur." }, 502);
      }

      let payload: any;
      try { payload = JSON.parse(raw); } catch { payload = { message: "Supplier returned a non-JSON response." }; }
      if (!upstream.ok) {
        await db.from("additional_bundle_orders").update({
          fulfillment_status: "manual_review",
          provider_message: "Supplier returned HTTP " + upstream.status + ". Reconcile the same supplier reference before any retry.",
          provider_response: { http_status: upstream.status, body: payload },
        }).eq("id", orderId).eq("fulfillment_status", "processing");
        return reply({ success: false, error: "Supplier did not confirm the request (HTTP " + upstream.status + "). Order moved to manual review; do not retry yet." }, 502);
      }

      const status = String(payload?.data?.status || payload?.status || "pending").toLowerCase();
      const terminal = status === "completed" || status === "delivered";
      const failed = status === "failed" || status === "refunded";
      const nextFulfillment = terminal ? "delivered" : failed ? "failed" : "pending_provider";
      const { data: saved, error: saveError } = await db.from("additional_bundle_orders").update({
        fulfillment_status: nextFulfillment,
        provider_order_id: payload?.data?.order_id || payload?.order_id || null,
        provider_order_reference: order.supplier_reference,
        provider_message: String(payload?.message || payload?.data?.message || "Supplier accepted the request; final status must be reconciled.") .slice(0, 1000),
        provider_response: { http_status: upstream.status, body: payload },
        delivered_at: terminal ? new Date().toISOString() : null,
      }).eq("id", orderId).eq("fulfillment_status", "processing").select("*").maybeSingle();
      if (saveError || !saved) {
        // Supplier may have accepted. Keep the claim locked so no second purchase is sent.
        return reply({ success: false, error: "Supplier may have accepted the order, but saving its response failed. Do not retry; reconcile the exact supplier reference.", supplier_reference: order.supplier_reference }, 500);
      }
      return reply({ success: true, supplier_status: status, order: safeOrder(saved) });
    }

    return reply({ success: false, error: "Unknown action. Use list, confirm_payment, reconcile, or fulfill." }, 400);
  } catch (error) {
    console.error("additional-bundle-admin:", error);
    return reply({ success: false, error: "The additional bundle admin request could not be completed." }, 500);
  }
});