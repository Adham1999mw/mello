import { createClient } from "@/lib/supabase/client";
import type { Json, OrderCallStatus, ReviewStatus, Tables } from "@/lib/supabase/database.types";
import { productImageUrl } from "@/lib/catalog/products";
import type { ImageFit } from "@/lib/catalog/types";

/**
 * Admin reads and writes. They use the logged-in user's session (anon key + login),
 * never the service_role key. The database only allows writes for users in public.admins.
 */
const supabase = () => createClient();
const BUCKET = "product-images";

export type AdminCategory = Tables<"categories">;
export type AdminColor = Tables<"colors">;
export type AdminSize = Tables<"sizes">;

export type AdminProductRow = Pick<
  Tables<"products">,
  "id" | "slug" | "name_ar" | "name_en" | "is_active" | "is_featured" | "updated_at"
> & {
  category: { name_ar: string; name_en: string } | null;
  cover: string | null;
  variantCount: number;
  totalStock: number;
  minPrice: number | null;
};

/** The product form: everything about one product. */
export type ProductForm = {
  id: number | null;
  slug: string;
  category_id: number | null;
  name_ar: string;
  name_en: string;
  description_ar: string;
  description_en: string;
  is_active: boolean;
  /** Shown in the homepage lookbook. */
  is_featured: boolean;
  /** Ships for free. An order's delivery is free only when every piece in it is. */
  free_shipping: boolean;
  /** The special lookbook image: Storage path or full URL, or null to use the cover photo. */
  feature_image_url: string | null;
  feature_image_alt_ar: string;
  feature_image_alt_en: string;
  feature_image_fit: ImageFit;
  /** "Fabric & care" + fit details (text fields; "" = not set). */
  specs: SpecsForm;
  variants: VariantForm[];
  images: ImageForm[];
};

export type SpecsForm = {
  fabric_ar: string;
  fabric_en: string;
  /** g/m², digits only */
  fabric_weight_gsm: string;
  origin_ar: string;
  origin_en: string;
  care_ar: string;
  care_en: string;
  /** cm, digits only */
  model_height_cm: string;
  /** a size code, "" = not set */
  model_size_code: string;
  delivery_note_ar: string;
  delivery_note_en: string;
};

const emptySpecs = (): SpecsForm => ({
  fabric_ar: "",
  fabric_en: "",
  fabric_weight_gsm: "",
  origin_ar: "",
  origin_en: "",
  care_ar: "",
  care_en: "",
  model_height_cm: "",
  model_size_code: "",
  delivery_note_ar: "",
  delivery_note_en: "",
});

export type VariantForm = {
  color_id: number;
  size_id: number;
  sku: string;
  price: string;
  compare_at_price: string;
  stock: string;
  is_active: boolean;
};

export type ImageForm = {
  /** null = new (uploaded, not saved yet) */
  id: number | null;
  /** Storage path or full URL, as saved in product_images.url */
  url: string;
  color_id: number | null;
  alt_ar: string;
  alt_en: string;
};

export const emptyProduct = (): ProductForm => ({
  id: null,
  slug: "",
  category_id: null,
  name_ar: "",
  name_en: "",
  description_ar: "",
  description_en: "",
  is_active: true,
  is_featured: false,
  free_shipping: false,
  feature_image_url: null,
  feature_image_alt_ar: "",
  feature_image_alt_en: "",
  feature_image_fit: "contain",
  specs: emptySpecs(),
  variants: [],
  images: [],
});

/** "Layla Maxi Dress!" -> "layla-maxi-dress" */
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// ---------- products ----------

export async function listAdminProducts(opts: { search?: string; page: number; pageSize: number }) {
  const from = (opts.page - 1) * opts.pageSize;
  let query = supabase()
    .from("products")
    .select(
      `id, slug, name_ar, name_en, is_active, is_featured, updated_at,
       category:categories ( name_ar, name_en ),
       images:product_images ( url, sort_order ),
       variants:product_variants ( price, stock )`,
      { count: "exact" },
    )
    .order("updated_at", { ascending: false })
    .order("id", { ascending: false })
    .range(from, from + opts.pageSize - 1);

  const search = opts.search?.trim().replace(/[%,()]/g, " ");
  if (search) query = query.or(`name_ar.ilike.%${search}%,name_en.ilike.%${search}%,slug.ilike.%${search}%`);

  const { data, count, error } = await query;
  if (error?.code === "PGRST103") return { items: [] as AdminProductRow[], total: 0 };
  if (error) throw error;

  const items: AdminProductRow[] = (data ?? []).map((p) => {
    const cover = [...p.images].sort((a, b) => a.sort_order - b.sort_order)[0];
    const prices = p.variants.map((v) => Number(v.price));
    return {
      id: p.id,
      slug: p.slug,
      name_ar: p.name_ar,
      name_en: p.name_en,
      is_active: p.is_active,
      is_featured: p.is_featured,
      updated_at: p.updated_at,
      category: p.category,
      cover: productImageUrl(cover?.url ?? null),
      variantCount: p.variants.length,
      totalStock: p.variants.reduce((sum, v) => sum + v.stock, 0),
      minPrice: prices.length ? Math.min(...prices) : null,
    };
  });
  return { items, total: count ?? 0 };
}

export async function getAdminProduct(id: number): Promise<ProductForm | null> {
  const { data, error } = await supabase()
    .from("products")
    .select(
      `*, images:product_images ( id, url, color_id, alt_ar, alt_en, sort_order ),
       variants:product_variants ( color_id, size_id, sku, price, compare_at_price, stock, is_active )`,
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return {
    id: data.id,
    slug: data.slug,
    category_id: data.category_id,
    name_ar: data.name_ar,
    name_en: data.name_en,
    description_ar: data.description_ar ?? "",
    description_en: data.description_en ?? "",
    is_active: data.is_active,
    is_featured: data.is_featured,
    free_shipping: data.free_shipping ?? false,
    feature_image_url: data.feature_image_url,
    feature_image_alt_ar: data.feature_image_alt_ar ?? "",
    feature_image_alt_en: data.feature_image_alt_en ?? "",
    feature_image_fit: data.feature_image_fit === "cover" ? "cover" : "contain",
    specs: {
      fabric_ar: data.fabric_ar ?? "",
      fabric_en: data.fabric_en ?? "",
      fabric_weight_gsm: data.fabric_weight_gsm == null ? "" : String(data.fabric_weight_gsm),
      origin_ar: data.origin_ar ?? "",
      origin_en: data.origin_en ?? "",
      care_ar: data.care_ar ?? "",
      care_en: data.care_en ?? "",
      model_height_cm: data.model_height_cm == null ? "" : String(data.model_height_cm),
      model_size_code: data.model_size_code ?? "",
      delivery_note_ar: data.delivery_note_ar ?? "",
      delivery_note_en: data.delivery_note_en ?? "",
    },
    variants: data.variants.map((v) => ({
      color_id: v.color_id,
      size_id: v.size_id,
      sku: v.sku,
      price: String(v.price),
      compare_at_price: v.compare_at_price == null ? "" : String(v.compare_at_price),
      stock: String(v.stock),
      is_active: v.is_active,
    })),
    images: [...data.images]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((img) => ({
        id: img.id,
        url: img.url,
        color_id: img.color_id,
        alt_ar: img.alt_ar ?? "",
        alt_en: img.alt_en ?? "",
      })),
  };
}

/**
 * Saves the product, its variants and its images in one transaction
 * (see admin_save_product in supabase/migrations). Returns the product id.
 * `removedImages` are Storage files to delete after a successful save.
 */
export async function saveProduct(form: ProductForm, removedImages: string[] = []): Promise<number> {
  const product = {
    id: form.id,
    slug: form.slug.trim(),
    category_id: form.category_id,
    name_ar: form.name_ar.trim(),
    name_en: form.name_en.trim(),
    description_ar: form.description_ar.trim(),
    description_en: form.description_en.trim(),
    is_active: form.is_active,
    is_featured: form.is_featured,
    free_shipping: form.free_shipping,
    feature_image_url: form.feature_image_url,
    feature_image_alt_ar: form.feature_image_alt_ar.trim(),
    feature_image_alt_en: form.feature_image_alt_en.trim(),
    feature_image_fit: form.feature_image_fit,
    // Specs: "" clears a field (see admin_save_product in 20261128000000_product_specs.sql).
    fabric_ar: form.specs.fabric_ar.trim(),
    fabric_en: form.specs.fabric_en.trim(),
    fabric_weight_gsm: form.specs.fabric_weight_gsm.trim(),
    origin_ar: form.specs.origin_ar.trim(),
    origin_en: form.specs.origin_en.trim(),
    care_ar: form.specs.care_ar.trim(),
    care_en: form.specs.care_en.trim(),
    model_height_cm: form.specs.model_height_cm.trim(),
    model_size_code: form.specs.model_size_code,
    delivery_note_ar: form.specs.delivery_note_ar.trim(),
    delivery_note_en: form.specs.delivery_note_en.trim(),
  };
  const variants = form.variants.map((v) => ({
    color_id: v.color_id,
    size_id: v.size_id,
    sku: v.sku.trim(),
    price: Number(v.price),
    compare_at_price: v.compare_at_price.trim() === "" ? null : Number(v.compare_at_price),
    stock: Math.max(0, Math.floor(Number(v.stock) || 0)),
    is_active: v.is_active,
  }));
  const images = form.images.map((img) => ({
    id: img.id,
    url: img.url,
    color_id: img.color_id,
    alt_ar: img.alt_ar.trim(),
    alt_en: img.alt_en.trim(),
  }));

  const { data, error } = await supabase().rpc("admin_save_product", {
    product: product as Json,
    variants: variants as Json,
    images: images as Json,
  });
  if (error) throw error;
  await deleteStorageFiles(removedImages);
  return data;
}

/** Deletes a product (its variants and image rows go with it) and its photos in Storage. */
export async function deleteProduct(id: number) {
  const client = supabase();
  const [{ data: images }, { data: product }] = await Promise.all([
    client.from("product_images").select("url").eq("product_id", id),
    client.from("products").select("feature_image_url").eq("id", id).maybeSingle(),
  ]);
  const { error } = await client.from("products").delete().eq("id", id);
  if (error) throw error;
  const files = (images ?? []).map((i) => i.url);
  if (product?.feature_image_url) files.push(product.feature_image_url);
  await deleteStorageFiles(files);
}

// ---------- photos ----------

/** Uploads a photo to Storage and returns its path (saved in product_images.url). */
export async function uploadProductImage(file: File): Promise<string> {
  const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
  const path = `products/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase().storage.from(BUCKET).upload(path, file, {
    cacheControl: "31536000",
    contentType: file.type || undefined,
  });
  if (error) throw error;
  return path;
}

/** Only files in our bucket are deleted; full URLs (e.g. placeholders) are skipped. */
export async function deleteStorageFiles(urls: string[]) {
  const paths = urls.filter((u) => u && !/^https?:\/\//.test(u));
  if (paths.length === 0) return;
  // A leftover file is harmless, so a failure here doesn't fail the save.
  await supabase().storage.from(BUCKET).remove(paths);
}

// ---------- categories, colors, sizes ----------

export async function getCatalogOptions() {
  const client = supabase();
  const [categories, colors, sizes] = await Promise.all([
    client.from("categories").select("*").order("sort_order").order("id"),
    client.from("colors").select("*").order("sort_order").order("id"),
    client.from("sizes").select("*").order("sort_order").order("id"),
  ]);
  for (const r of [categories, colors, sizes]) if (r.error) throw r.error;
  return { categories: categories.data ?? [], colors: colors.data ?? [], sizes: sizes.data ?? [] };
}

export type OptionTable = "categories" | "colors" | "sizes";
type OptionRow<T extends OptionTable> = Tables<T>;
type OptionInput<T extends OptionTable> = Omit<OptionRow<T>, "id" | "created_at"> & { id?: number };

export async function saveOption<T extends OptionTable>(table: T, row: OptionInput<T>) {
  const { id, ...values } = row as OptionInput<OptionTable> & { id?: number };
  const client = supabase();
  // The table name is a generic here, so the row type is checked by OptionInput instead.
  const query = id
    ? client.from(table as "colors").update(values as never).eq("id", id)
    : client.from(table as "colors").insert(values as never);
  const { error } = await query;
  if (error) throw error;
}

export async function deleteOption(table: OptionTable, id: number) {
  const { error } = await supabase().from(table).delete().eq("id", id);
  if (error) throw error;
}

// ---------- delivery settings (store_settings, one row) ----------

export type DeliverySettingsForm = {
  delivery_ar: string;
  delivery_en: string;
  /** EGP, "" = no free delivery */
  free_shipping_threshold: string;
  cairo_days_min: string;
  cairo_days_max: string;
  other_days_min: string;
  other_days_max: string;
  exchange_days: string;
  cod_enabled: boolean;
};

export async function getDeliverySettings(): Promise<DeliverySettingsForm> {
  const { data, error } = await supabase().from("store_settings").select("*").single();
  if (error) throw error;
  return {
    delivery_ar: data.delivery_ar,
    delivery_en: data.delivery_en,
    free_shipping_threshold: data.free_shipping_threshold == null ? "" : String(Number(data.free_shipping_threshold)),
    cairo_days_min: String(data.cairo_days_min),
    cairo_days_max: String(data.cairo_days_max),
    other_days_min: String(data.other_days_min),
    other_days_max: String(data.other_days_max),
    exchange_days: String(data.exchange_days),
    cod_enabled: data.cod_enabled,
  };
}

export async function saveDeliverySettings(form: DeliverySettingsForm) {
  const int = (v: string) => Math.max(0, Math.floor(Number(v) || 0));
  const { error } = await supabase()
    .from("store_settings")
    .update({
      delivery_ar: form.delivery_ar.trim(),
      delivery_en: form.delivery_en.trim(),
      free_shipping_threshold: form.free_shipping_threshold.trim() === "" ? null : Number(form.free_shipping_threshold),
      cairo_days_min: int(form.cairo_days_min),
      cairo_days_max: int(form.cairo_days_max),
      other_days_min: int(form.other_days_min),
      other_days_max: int(form.other_days_max),
      exchange_days: int(form.exchange_days),
      cod_enabled: form.cod_enabled,
    })
    .eq("id", true);
  if (error) throw error;
}

// ---------- reviews ----------

export type AdminReview = {
  id: number;
  display_name: string | null;
  rating: number;
  body: string;
  is_verified: boolean;
  status: ReviewStatus;
  created_at: string;
  product: { id: number; slug: string; name_ar: string; name_en: string } | null;
};

/** Reviews in one status, newest first (admins see every status). */
export async function listAdminReviews(opts: { status: ReviewStatus; page: number; pageSize: number }) {
  const from = (opts.page - 1) * opts.pageSize;
  const { data, count, error } = await supabase()
    .from("reviews")
    .select(
      `id, display_name, rating, body, is_verified, status, created_at,
       product:products ( id, slug, name_ar, name_en )`,
      { count: "exact" },
    )
    .eq("status", opts.status)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(from, from + opts.pageSize - 1);
  if (error?.code === "PGRST103") return { items: [] as AdminReview[], total: 0 };
  if (error) throw error;
  return { items: (data ?? []) as AdminReview[], total: count ?? 0 };
}

/** Approve / reject a review, or mark it "Verified buyer". */
export async function updateAdminReview(id: number, patch: { status?: ReviewStatus; is_verified?: boolean }) {
  const { error } = await supabase().from("reviews").update(patch).eq("id", id);
  if (error) throw error;
}

export async function deleteAdminReview(id: number) {
  const { error } = await supabase().from("reviews").delete().eq("id", id);
  if (error) throw error;
}

/** Turns a Supabase / Postgres error into a message key the UI can translate. */
export function errorKey(error: unknown):
  | "duplicate"
  | "inUse"
  | "forbidden"
  | "invalid"
  | "network"
  | "unknown" {
  const e = (error ?? {}) as { code?: string; message?: string; statusCode?: string };
  if (e.code === "23505") return "duplicate";
  if (e.code === "23503") return "inUse";
  if (e.code === "42501" || e.statusCode === "403" || /row-level security/i.test(e.message ?? "")) return "forbidden";
  // 22023: a step that isn't allowed (e.g. an order that is already cancelled).
  if (e.code === "23514" || e.code === "22P02" || e.code === "23502" || e.code === "22023") return "invalid";
  if (/fetch|network/i.test(e.message ?? "")) return "network";
  return "unknown";
}

// ---------- Shipping: governorates, areas and their delivery fees ----------
// Admins see every governorate and area (also the turned-off ones). Customers see only active
// ones, through /api/locations/. Fees are EGP.

export type AdminArea = Tables<"areas">;
export type AdminGovernorate = Tables<"governorates"> & { areas: AdminArea[] };
export type AreaInput = Pick<AdminArea, "governorate_id" | "name_en" | "name_ar" | "shipping_fee" | "is_active"> & { id?: number };

export async function listShippingZones(): Promise<AdminGovernorate[]> {
  const { data, error } = await supabase()
    .from("governorates")
    .select("*, areas ( * )")
    .order("sort_order")
    .order("sort_order", { referencedTable: "areas" })
    .order("name_en", { referencedTable: "areas" });
  if (error) throw error;
  return (data ?? []).map((g) => ({ ...g, areas: (g.areas ?? []).map((a) => ({ ...a, shipping_fee: Number(a.shipping_fee) })) }));
}

/** Adds an area (no id) or changes one. Returns the saved row. */
export async function saveArea(area: AreaInput): Promise<AdminArea> {
  const row = {
    governorate_id: area.governorate_id,
    name_en: area.name_en.trim(),
    name_ar: area.name_ar.trim(),
    shipping_fee: area.shipping_fee,
    is_active: area.is_active,
  };
  const query = area.id
    ? supabase().from("areas").update(row).eq("id", area.id).select().single()
    : supabase().from("areas").insert(row).select().single();
  const { data, error } = await query;
  if (error) throw error;
  return { ...data, shipping_fee: Number(data.shipping_fee) };
}

export async function deleteArea(id: number) {
  const { error } = await supabase().from("areas").delete().eq("id", id);
  if (error) throw error;
}

/** Turns delivery to a whole governorate on or off (its areas keep their fees). */
export async function setGovernorateActive(id: number, isActive: boolean) {
  const { error } = await supabase().from("governorates").update({ is_active: isActive }).eq("id", id);
  if (error) throw error;
}

/** One fee for every area of a governorate. */
export async function setGovernorateFee(governorateId: number, fee: number) {
  const { error } = await supabase().from("areas").update({ shipping_fee: fee }).eq("governorate_id", governorateId);
  if (error) throw error;
}

// ---------- Orders (/admin/orders/) ----------

export type OrderStatus = Tables<"orders">["status"];
export const ORDER_STATUSES: OrderStatus[] = ["placed", "confirmed", "shipped", "delivered", "cancelled"];

/** Where an order can go next (same rules as admin_set_order_status in the database). */
export const NEXT_STATUS: Record<OrderStatus, OrderStatus[]> = {
  placed: ["confirmed", "cancelled"],
  confirmed: ["shipped", "cancelled"],
  shipped: ["delivered", "cancelled"],
  delivered: [],
  cancelled: [],
};

export type AdminOrderRow = Pick<
  Tables<"orders">,
  | "call_status"
  | "call_attempts"
  | "id"
  | "number"
  | "status"
  | "recipient_name"
  | "phone"
  | "governorate_name_en"
  | "governorate_name_ar"
  | "area_name_en"
  | "area_name_ar"
  | "pieces"
  | "total"
  | "created_at"
>;

export type AdminOrder = Tables<"orders"> & { items: Tables<"order_items">[]; calls: Tables<"order_calls">[] };

export type CallOutcome = Tables<"order_calls">["outcome"];
/** The results she can log after a call, in the order the buttons show. */
export const CALL_OUTCOMES: CallOutcome[] = ["confirmed", "no_answer", "call_later", "wrong_number", "customer_cancelled"];

/** Orders, newest first: one status (or all), searched by number, name or phone. */
export async function listAdminOrders(opts: {
  status: OrderStatus | "all";
  call?: OrderCallStatus | "all";
  search?: string;
  page: number;
  pageSize: number;
}) {
  const from = (opts.page - 1) * opts.pageSize;
  let query = supabase()
    .from("orders")
    .select(
      "id, number, status, call_status, call_attempts, recipient_name, phone, governorate_name_en, governorate_name_ar, area_name_en, area_name_ar, pieces, total, created_at",
      { count: "exact" },
    )
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(from, from + opts.pageSize - 1);
  if (opts.status !== "all") query = query.eq("status", opts.status);
  if (opts.call && opts.call !== "all") query = query.eq("call_status", opts.call);
  const q = opts.search?.trim().replace(/[%,()]/g, " ");
  if (q) {
    // "01012345678", "1012345678" or "+20 10 1234 5678" all find the same phone.
    const digits = q.replace(/\D/g, "").replace(/^(20|0020)(?=1)/, "");
    const filters = [`number.ilike.%${q}%`, `recipient_name.ilike.%${q}%`];
    if (digits.length >= 4) filters.push(`phone.ilike.%${digits}%`);
    query = query.or(filters.join(","));
  }
  const { data, count, error } = await query;
  if (error?.code === "PGRST103") return { items: [] as AdminOrderRow[], total: 0 };
  if (error) throw error;
  return { items: (data ?? []).map((o) => ({ ...o, total: Number(o.total) })) as AdminOrderRow[], total: count ?? 0 };
}

/** One order with its pieces. */
export async function getAdminOrder(id: number): Promise<AdminOrder | null> {
  const { data, error } = await supabase()
    .from("orders")
    .select("*, items:order_items(*), calls:order_calls(*)")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const order = data as unknown as AdminOrder;
  order.items = [...order.items].sort((a, b) => a.id - b.id);
  // Newest call first.
  order.calls = [...(order.calls ?? [])].sort((a, b) => b.id - a.id);
  return order;
}

/** Moves an order to its next status (cancelling puts the pieces back in stock). */
export async function setOrderStatus(id: number, status: OrderStatus) {
  const { error } = await supabase().rpc("admin_set_order_status", { order_id: id, new_status: status });
  if (error) throw error;
}

/**
 * Saves what happened on a call. "confirmed" also confirms a New order; "customer_cancelled"
 * cancels it (pieces back in stock). Returns the order's status after the call.
 */
export async function logOrderCall(id: number, outcome: CallOutcome, note?: string): Promise<OrderStatus> {
  const { data, error } = await supabase().rpc("admin_log_order_call", { order_id: id, outcome, note: note?.trim() || null });
  if (error) throw error;
  return data as OrderStatus;
}

/** How many orders are in each status. */
export async function orderCounts(): Promise<Record<OrderStatus | "all", number>> {
  const counts = { all: 0, placed: 0, confirmed: 0, shipped: 0, delivered: 0, cancelled: 0 };
  const { data, error } = await supabase().rpc("admin_order_counts");
  if (error) throw error;
  for (const row of data ?? []) {
    if (row.status in counts) counts[row.status as OrderStatus] = row.total;
    counts.all += row.total;
  }
  return counts;
}

// ---------- Bags (/admin/carts/) ----------
// Who has pieces in their bag right now, and which. Read only. Totals come from the database.

export type AdminCartLine = {
  sku: string;
  product_id: number;
  product_slug: string;
  name_en: string;
  name_ar: string;
  color_en: string;
  color_ar: string;
  color_hex: string;
  size: string;
  quantity: number;
  price: number;
  compare_at_price: number | null;
  stock: number;
  available: boolean;
  image_url: string | null;
  added_at: string;
};

export type AdminCart = {
  userId: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  area: { en: string; ar: string } | null;
  governorate: { en: string; ar: string } | null;
  pieces: number;
  itemsTotal: number;
  lastChangedAt: string;
  items: AdminCartLine[];
};

/** Customers with pieces in their bag, the most recently changed first; search by name, email or phone. */
export async function listAdminCarts(opts: { search?: string; page: number; pageSize: number }) {
  const { data, error } = await supabase().rpc("admin_carts", {
    search: opts.search?.trim() || null,
    page_limit: opts.pageSize,
    page_offset: (opts.page - 1) * opts.pageSize,
  });
  if (error) throw error;
  const rows = data ?? [];
  const items: AdminCart[] = rows.map((r) => ({
    userId: r.user_id,
    name: r.full_name,
    email: r.email,
    phone: r.phone,
    area: r.area_name_en && r.area_name_ar ? { en: r.area_name_en, ar: r.area_name_ar } : null,
    governorate: r.governorate_en && r.governorate_ar ? { en: r.governorate_en, ar: r.governorate_ar } : null,
    pieces: r.pieces,
    itemsTotal: Number(r.items_total),
    lastChangedAt: r.last_changed_at,
    items: ((r.items as unknown as AdminCartLine[]) ?? []).map((l) => ({
      ...l,
      price: Number(l.price),
      compare_at_price: l.compare_at_price == null ? null : Number(l.compare_at_price),
    })),
  }));
  return { items, total: rows[0]?.total_count ?? 0 };
}

// ---------- Promo codes (/admin/promos/) ----------
// The discount itself is worked out by the database (promo_quote) at the bag and at the order.

export type AdminPromo = Tables<"promo_codes"> & { uses: number };
export type PromoInput = Omit<Tables<"promo_codes">, "id" | "created_at" | "updated_at"> & { id?: number };

/** Every code, newest first, with how many orders used it (cancelled orders don't count). */
export async function listPromoCodes(): Promise<AdminPromo[]> {
  const { data, error } = await supabase()
    .from("promo_codes")
    .select("*, promo_redemptions(count)")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((row) => {
    const { promo_redemptions, ...promo } = row as typeof row & { promo_redemptions: { count: number }[] };
    return {
      ...promo,
      value: Number(promo.value),
      max_discount: promo.max_discount == null ? null : Number(promo.max_discount),
      min_order: promo.min_order == null ? null : Number(promo.min_order),
      uses: promo_redemptions?.[0]?.count ?? 0,
    } as AdminPromo;
  });
}

export async function savePromoCode({ id, ...input }: PromoInput) {
  const row = { ...input, code: input.code.trim().toUpperCase() };
  const { error } = id
    ? await supabase().from("promo_codes").update(row).eq("id", id)
    : await supabase().from("promo_codes").insert(row);
  if (error) throw error;
}

export async function setPromoActive(id: number, isActive: boolean) {
  const { error } = await supabase().from("promo_codes").update({ is_active: isActive }).eq("id", id);
  if (error) throw error;
}

/** Deletes a code nobody used yet (a used one can only be turned off: the orders keep it). */
export async function deletePromoCode(id: number) {
  const { error } = await supabase().from("promo_codes").delete().eq("id", id);
  if (error) throw error;
}
