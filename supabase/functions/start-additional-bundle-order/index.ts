import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "https://iyenagbegodswillgodswill-debug.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
};
const CATALOG_URL = "https://api.kingflexygh.com/api/v2/bundles/catalog";
const VALID_PHONE = /^(?:020|023|024|025|026|027|028|029|050|053|054|055|056|057|059)\d{7}$/;

function reply(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: cors });
}
function getServiceKey(): string {
  const direct = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (direct) return direct;
  const raw = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (!raw) return "";
  try { return JSON.parse(raw).default || ""; } catch { return ""; }
}
function phone(value: unknown): string {
  let digits = String(value ?? "").replace(/\D/g, "");
  if (digits.startsWith("233")) digits = "0" + digits.slice(3);
  if (digits.length === 9) digits = "0" + digits;
  return digits;
}
function findValue(obj: Record<string, any>, names: string[]): any {
  for (const name of names) {
    const key = Object.keys(obj).find(k => k.toLowerCase() === name.toLowerCase());
    if (key !== undefined && obj[key] !== null && obj[key] !== "") return obj[key];
  }
  return undefined;
}
function collectProducts(root: unknown): Record<string, any>[] {
  const found: Record<string, any>[] = [];
  const seen = new Set<object>();
  const walk = (value: unknown) => {
    if (!value || typeof value !== "object") return;
    if (seen.has(value as object)) return;
    seen.add(value as object);
    if (Array.isArray(value)) { for (const item of value) walk(item); return; }
    const obj = value as Record<string, any>;
    const hasIdentity = findValue(obj, ["value", "pack_id", "packId"]) !== undefined;
    const hasPrice = findValue(obj, ["amount", "price", "price_ghs", "supplier_price", "cost"]) !== undefined;
    if (hasIdentity && hasPrice) found.push(obj);
    for (const child of Object.values(obj)) walk(child);
  };
  walk(root);
  return found;
}
function numericAmount(item: Record<string, any>): number {
  const raw = findValue(item, ["amount", "price", "price_ghs", "supplier_price", "cost"]);
  const value = Number(String(raw ?? "").replace(/[^0-9.]/g, ""));
  return Number.isFinite(value) ? value : 0;
}
function safeSnapshot(value: any): any {
  if (Array.isArray(value)) return value.map(safeSnapshot);
  if (value && typeof value === "object") {
    const out: Record<string, any> = {};
    for (const [key, child] of Object.entries(value)) {
      if (/key|token|secret|authorization|credential|password/i.test(key)) continue;
      out[key] = safeSnapshot(child);
    }
    return out;
  }
  return value;
}
function firstText(item: Record<string, any>, names: string[]): string | null {
  const value = findValue(item, names);
  if (value === undefined) return null;
  return String(value).slice(0, 160);
}
async function getCatalogue(db: any, network: string, apiKey: string) {
  const { data: cached } = await db.from("additional_bundle_catalog_cache")
    .select("catalogue,fetched_at,etag").eq("network", network).maybeSingle();
  if (cached?.catalogue && Date.now() - new Date(cached.fetched_at).getTime() < 5 * 60 * 1000) {
    return { payload: cached.catalogue, cache: "fresh" };
  }
  const url = new URL(CATALOG_URL);
  url.searchParams.set("network", network);
  const response = await fetch(url.toString(), {
    method: "GET",
    headers: { Authorization: apiKey, Accept: "application/json", ...(cached?.etag ? { "If-None-Match": cached.etag } : {}) },
    signal: AbortSignal.timeout(15000),
  });
  if (response.status === 304 && cached?.catalogue) {
    await db.from("additional_bundle_catalog_cache").update({ fetched_at: new Date().toISOString() }).eq("network", network);
    return { payload: cached.catalogue, cache: "revalidated" };
  }
  const raw = await response.text();
  let payload: any;
  try { payload = JSON.parse(raw); } catch { payload = null; }
  if (!response.ok || !payload) throw new Error("Supplier catalogue could not be refreshed (HTTP " + response.status + ").");
  await db.from("additional_bundle_catalog_cache").upsert({
    network, catalogue: payload, fetched_at: new Date().toISOString(),
    etag: response.headers.get("ETag"), supplier_status: response.status,
  }, { onConflict: "network" });
  return { payload, cache: "refreshed" };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ success: false, error: "POST requests only." }, 405);
  try {
    const body = await req.json();
    const networkRaw = String(body?.network || "").trim().toLowerCase();
    const network = networkRaw === "mtn" ? "MTN" : networkRaw === "telecel" ? "Telecel" : networkRaw === "at" || networkRaw === "airteltigo" ? "AT" : "";
    const productType = String(body?.product_type || "").trim().toLowerCase();
    const recipient = phone(body?.recipient_phone);
    const payer = phone(body?.payer_phone);
    const identity = String(productType === "special" ? body?.supplier_pack_id ?? "" : body?.supplier_value ?? "");

    if (!network) return reply({ success: false, error: "Choose MTN, Telecel, or AirtelTigo." }, 400);
    if (!["standard", "special"].includes(productType)) return reply({ success: false, error: "Invalid bundle type." }, 400);
    if (!identity || identity.length > 180) return reply({ success: false, error: "The selected bundle identifier is missing or invalid." }, 400);
    if (!VALID_PHONE.test(recipient) || !VALID_PHONE.test(payer)) return reply({ success: false, error: "Enter valid Ghana mobile numbers for both payer and recipient." }, 400);

    const url = Deno.env.get("SUPABASE_URL") || "";
    const key = getServiceKey();
    const supplierKey = (Deno.env.get("KINGFLEXY_COMMISSION_API_KEY") || "").trim();
    if (!url || !key || !supplierKey) return reply({ success: false, error: "The additional bundle order service is not fully configured." }, 503);
    const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

    const { data: settings, error: settingsError } = await db.from("data2coin_ai_settings")
      .select("sales_paused").eq("id", 1).single();
    if (settingsError || !settings) return reply({ success: false, error: "Order availability could not be verified. No payment has been requested." }, 503);
    if (settings.sales_paused) return reply({ success: false, error: "New orders are temporarily unavailable. No payment has been requested." }, 503);

    const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const { count, error: rateError } = await db.from("additional_bundle_orders")
      .select("id", { count: "exact", head: true }).eq("payer_phone", payer).gte("created_at", since);
    if (rateError) return reply({ success: false, error: "Could not prepare checkout safely. No payment has been requested." }, 503);
    if ((count || 0) >= 3) return reply({ success: false, error: "Too many checkout attempts. Please wait a few minutes before trying again." }, 429);

    const catalogueResult = await getCatalogue(db, network, supplierKey);
    const products = collectProducts(catalogueResult.payload);
    const selected = products.find(item => {
      const itemIdentity = String(findValue(item, productType === "special" ? ["pack_id", "packId"] : ["value"]) ?? "");
      return itemIdentity === identity;
    });
    if (!selected) return reply({ success: false, error: "This bundle is no longer in the live supplier catalogue. Refresh the bundle list and try again." }, 409);

    const supplierAmount = numericAmount(selected);
    if (!(supplierAmount > 0)) return reply({ success: false, error: "The supplier catalogue did not provide a valid price. No payment has been requested." }, 409);
    const retailPrice = Math.round((supplierAmount * 1.05 + Number.EPSILON) * 100) / 100;
    const id = crypto.randomUUID();
    const ref = id.replace(/-/g, "").toUpperCase();
    const name = firstText(selected, ["name", "title", "label", "product_name", "package_name", "plan"]) || firstText(selected, ["size", "bundle_size"]) || firstText(selected, ["family_label", "family", "category"]) || "Data bundle";
    const size = firstText(selected, ["size", "bundle_size", "volume", "data", "description"]);
    const validity = firstText(selected, ["validity", "validity_period", "duration"]);
    const family = firstText(selected, ["family_label", "family", "category", "bundle_type", "type"]);
    const supplierValue = productType === "standard" ? identity : null;
    const supplierPackId = productType === "special" ? identity : null;

    const insert = {
      id, network, product_type: productType, product_family: family,
      product_name: name, product_size: size, validity,
      supplier_value: supplierValue, supplier_pack_id: supplierPackId,
      supplier_amount_ghs: supplierAmount, supplier_cost_ghs: supplierAmount,
      supplier_product_snapshot: safeSnapshot(selected),
      retail_price_ghs: retailPrice, markup_rate: 0.05,
      recipient_phone: recipient, payer_phone: payer,
      customer_reference: String(body?.customer_reference || "").slice(0, 80) || null,
      payment_reference: "D2C-ADD-MOMO-" + ref,
      supplier_reference: "D2C-ADD-SUP-" + ref,
    };
    const { data: order, error: insertError } = await db.from("additional_bundle_orders")
      .insert(insert).select("id,tracking_token,network,product_type,product_name,product_size,validity,retail_price_ghs,recipient_phone,payer_phone,payment_reference,payment_status,fulfillment_status").single();
    if (insertError || !order) {
      console.error("Additional bundle pending order insert failed:", insertError);
      return reply({ success: false, error: "Could not create the checkout order. No payment has been requested." }, 500);
    }

    return reply({
      success: true, mode: "manual_momo", order_id: order.id,
      tracking_token: order.tracking_token, network: order.network,
      product_type: order.product_type, product_name: order.product_name,
      product_size: order.product_size, validity: order.validity,
      amount_ghs: Number(order.retail_price_ghs),
      payer_phone: order.payer_phone, recipient_phone: order.recipient_phone,
      payment_reference: order.payment_reference,
      receiving_account_name: "Haruna Sambiani",
      receiving_account_number: "055 389 7766",
      payment_status: "pending", fulfillment_status: "not_started",
      supplier_purchase_sent: false,
      message: "Checkout prepared. Pay the exact amount using the reference shown. Delivery starts only after an administrator manually verifies the incoming MoMo payment.",
      catalogue_cache: catalogueResult.cache,
    });
  } catch (error) {
    console.error("start-additional-bundle-order:", error);
    return reply({ success: false, error: error instanceof Error ? error.message : "Could not prepare the additional bundle checkout. No payment has been requested." }, 503);
  }
});