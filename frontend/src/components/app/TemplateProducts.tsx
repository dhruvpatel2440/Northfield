import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "zod";
import { BillingForm } from "./Billing";
import { Panel, Status } from "./Workspace";
import {
  RecordPages,
  WorkspaceBoard,
  useListPreference,
} from "./WorkspaceLayout";
import { money, parseRupees } from "@/lib/billing-contract";
import {
  motifs,
  productContent,
  productPresentation,
  type ManagedProduct,
} from "@/lib/template-products";
import { ProductArtwork } from "../site/ProductArtwork";
import { primaryAction, secondaryAction } from "../site/Content";

type Content = z.infer<typeof productContent>;
const empty: Content = {
  title: "",
  description: "",
  category: "",
  collection_slug: "",
  price_paise: 0,
  thumbnail: "",
  previews: [],
  motif: "type",
  count: 0,
  dimensions: "",
  canva: "Free",
  license_version: "",
  terms: "",
  rights_note: "",
  rights_confirmed: false,
  media_public_confirmed: false,
  delivery_url: "",
};
function contentOf(row: ManagedProduct): Content {
  return Object.fromEntries(
    Object.keys(empty).map((key) => [key, Reflect.get(row, key)]),
  ) as Content;
}
function PreviewUpload({ onUploaded }: { onUploaded: (url: string) => void }) {
  const requestKey = useRef(crypto.randomUUID());
  const [file, setFile] = useState<File>(),
    [confirmed, setConfirmed] = useState(false),
    [pending, setPending] = useState(false),
    [message, setMessage] = useState("");
  async function upload() {
    if (!file || !confirmed || pending) return;
    setPending(true);
    setMessage("");
    try {
      const response = await fetch("/api/billing?founder=1&preview=1", {
        method: "POST",
        headers: {
          "Content-Type": "application/octet-stream",
          "x-file-name": encodeURIComponent(file.name),
          "x-public-preview-confirmed": "true",
          "x-preview-key": requestKey.current,
        },
        body: file,
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message);
      onUploaded(result.url);
      setMessage("Public preview uploaded.");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Upload could not be confirmed.",
      );
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="workspace-inset border p-4">
      <label className="field">
        Public preview image
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={(event) => {
            setFile(event.target.files?.[0]);
            requestKey.current = crypto.randomUUID();
          }}
        />
      </label>
      <label className="mt-3 flex items-start gap-3 text-sm">
        <input
          type="checkbox"
          checked={confirmed}
          onChange={(event) => setConfirmed(event.target.checked)}
        />
        I approved this image for public preview. It contains preview artwork
        intended for everyone.
      </label>
      <button
        type="button"
        className={secondaryAction + " mt-3"}
        disabled={!file || !confirmed || pending}
        onClick={() => void upload()}
      >
        {pending ? "Uploading…" : "Upload public preview"}
      </button>
      <p role="status" className="mt-3 text-sm">
        {message}
      </p>
    </div>
  );
}
function ProductEditor({
  row,
  onSaved,
  onDirty,
}: {
  row?: ManagedProduct;
  onSaved: () => Promise<void>;
  onDirty?: (dirty: boolean) => void;
}) {
  const [previewText, setPreviewText] = useState(
    row?.previews.join("\n") ?? "",
  );
  const [slug, setSlug] = useState(row?.slug ?? ""),
    [draft, setDraft] = useState<Content>(() => (row ? contentOf(row) : empty));
  const [price, setPrice] = useState(
      row ? (row.price_paise / 100).toFixed(2) : "",
    ),
    [base, setBase] = useState(row?.revision ?? 0),
    [dirty, setDirty] = useState(false);
  useEffect(() => {
    if (row && !dirty && row.revision > base) {
      setDraft(contentOf(row));
      setPreviewText(row.previews.join("\n"));
      setPrice((row.price_paise / 100).toFixed(2));
      setBase(row.revision);
    }
  }, [row, dirty, base]);
  function change<K extends keyof Content>(key: K, value: Content[K]) {
    setDraft((previous) => ({ ...previous, [key]: value }));
    if (key === "previews") setPreviewText((value as string[]).join("\n"));
    setDirty(true);
    onDirty?.(true);
  }
  const content = () => ({ ...draft, price_paise: parseRupees(price) });
  function discard() {
    if (row) {
      setDraft(contentOf(row));
      setPreviewText(row.previews.join("\n"));
      setBase(row.revision);
      setPrice((row.price_paise / 100).toFixed(2));
      setDirty(false);
      onDirty?.(false);
    }
  }
  return (
    <div className="grid gap-4">
      {dirty && row && row.revision !== base && (
        <p role="status">
          A newer version is available. Your draft is preserved. Review the
          latest version before saving.
        </p>
      )}
      <BillingForm
        title={row ? "Edit template" : "New template draft"}
        resetOnSaved={false}
        validate={() => {
          const parsed = productContent.safeParse(content());
          if (!parsed.success) return parsed.error.issues[0]?.message;
          if (!/^[a-z0-9-]{2,80}$/.test(slug))
            return "Use a unique lowercase slug with letters, numbers and hyphens.";
          return undefined;
        }}
        build={() => ({
          action: row ? "save_product" : "create_product",
          slug,
          ...(row ? { revision: base } : {}),
          content: content(),
        })}
        onSaved={async (result) => {
          setDirty(false);
          onDirty?.(false);
          setBase((result as { revision?: number }).revision ?? base + 1);
          await onSaved();
        }}
        successMessage="Template saved. Publication and sale are managed separately."
      >
        <label className="field">
          Slug
          <input
            value={slug}
            disabled={!!row}
            required
            maxLength={80}
            pattern="[a-z0-9-]{2,80}"
            onChange={(event) => setSlug(event.target.value)}
          />
        </label>
        <label className="field">
          Title
          <input
            required
            minLength={2}
            maxLength={160}
            value={draft.title}
            onChange={(event) => change("title", event.target.value)}
          />
        </label>
        <label className="field">
          Description
          <textarea
            required
            minLength={10}
            maxLength={2000}
            rows={4}
            value={draft.description}
            onChange={(event) => change("description", event.target.value)}
          />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="field">
            Category
            <input
              required
              minLength={2}
              maxLength={80}
              value={draft.category}
              onChange={(event) => change("category", event.target.value)}
            />
          </label>
          <label className="field">
            Collection slug
            <input
              required
              pattern="[a-z0-9-]{2,80}"
              value={draft.collection_slug}
              maxLength={80}
              onChange={(event) =>
                change("collection_slug", event.target.value)
              }
            />
          </label>
          <label className="field">
            Price · INR
            <input
              required
              type="number"
              min={1}
              max={1000000}
              step="0.01"
              value={price}
              onChange={(event) => {
                setPrice(event.target.value);
                setDirty(true);
                onDirty?.(true);
              }}
            />
          </label>
          <label className="field">
            Editable layouts
            <input
              required
              type="number"
              min={1}
              max={10000}
              value={draft.count || ""}
              onChange={(event) => change("count", Number(event.target.value))}
            />
          </label>
        </div>
        <label className="field">
          Sizes
          <input
            required
            maxLength={300}
            value={draft.dimensions}
            onChange={(event) => change("dimensions", event.target.value)}
          />
        </label>
        <label className="field">
          Canva requirements
          <select
            value={draft.canva}
            onChange={(event) =>
              change("canva", event.target.value as Content["canva"])
            }
          >
            <option>Free</option>
            <option>Pro elements</option>
          </select>
        </label>
        <label className="field">
          Artwork motif
          <select
            value={draft.motif}
            onChange={(event) =>
              change("motif", event.target.value as Content["motif"])
            }
          >
            {motifs.map((motif) => (
              <option key={motif}>{motif}</option>
            ))}
          </select>
        </label>
        <label className="field">
          Thumbnail public image path
          <input
            maxLength={2000}
            value={draft.thumbnail}
            onChange={(event) => change("thumbnail", event.target.value)}
            placeholder="/media/..."
          />
        </label>
        <label className="field">
          Public preview image paths · one per line
          <textarea
            rows={3}
            value={previewText}
            onChange={(event) => {
              setPreviewText(event.target.value);
              setDraft((previous) => ({
                ...previous,
                previews: event.target.value
                  .split("\n")
                  .map((value) => value.trim())
                  .filter(Boolean),
              }));
              setDirty(true);
              onDirty?.(true);
            }}
          />
        </label>
        <label className="flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            checked={draft.media_public_confirmed}
            onChange={(event) =>
              change("media_public_confirmed", event.target.checked)
            }
          />
          These images are approved public previews.
        </label>
        <label className="field">
          Licence version
          <input
            maxLength={100}
            value={draft.license_version}
            onChange={(event) => change("license_version", event.target.value)}
          />
        </label>
        <label className="field">
          Buyer licence and support terms
          <textarea
            rows={4}
            maxLength={4000}
            value={draft.terms}
            onChange={(event) => change("terms", event.target.value)}
          />
        </label>
        <label className="field">
          Private rights review
          <textarea
            rows={3}
            maxLength={1000}
            value={draft.rights_note}
            onChange={(event) => change("rights_note", event.target.value)}
          />
        </label>
        <label className="flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            checked={draft.rights_confirmed}
            onChange={(event) =>
              change("rights_confirmed", event.target.checked)
            }
          />
          I reviewed and approved these assets and buyer terms for sale.
        </label>
        <label className="field">
          Private Canva delivery link
          <input
            type="url"
            maxLength={2000}
            value={draft.delivery_url}
            onChange={(event) => change("delivery_url", event.target.value)}
            placeholder="https://www.canva.com/design/..."
          />
        </label>
      </BillingForm>
      {row && dirty && (
        <button type="button" className={secondaryAction} onClick={discard}>
          Discard draft and load latest version
        </button>
      )}
      <PreviewUpload
        onUploaded={(url) => {
          if (!draft.thumbnail) change("thumbnail", url);
          else
            change(
              "previews",
              [...new Set([...draft.previews, url])].slice(0, 6),
            );
          change("media_public_confirmed", true);
        }}
      />
    </div>
  );
}
function ProductCard({
  row,
  onSaved,
}: {
  row: ManagedProduct;
  onSaved: () => Promise<void>;
}) {
  const [dirty, setDirty] = useState(false);
  const actions = row.archived_at
    ? []
    : [
        row.published
          ? ["unpublish_product", "Unpublish"]
          : ["publish_product", "Publish"],
        row.sale_enabled
          ? ["disable_product_sale", "Disable sale"]
          : ["enable_product_sale", "Enable sale"],
        ["archive_product", "Archive"],
        ...(!row.published && !row.sale_enabled
          ? [["delete_product", "Delete unreferenced draft"]]
          : []),
      ];
  return (
    <Panel title={row.title}>
      <div className="flex flex-wrap gap-3">
        <Status>
          {row.archived_at
            ? "Archived"
            : row.sale_enabled
              ? "Sale enabled"
              : row.published
                ? "Published"
                : "Draft"}
        </Status>
        <p>
          {money(row.price_paise)} · Revision {row.revision}
        </p>
      </div>
      <p className="mt-3 break-words text-sm">
        {row.slug} · {row.category}
      </p>
      <div className="mt-4 max-w-xs overflow-hidden rounded-xl">
        <ProductArtwork product={productPresentation(row)} />
      </div>
      <details className="workspace-disclosure mt-4">
        <summary>Edit product details</summary>
        <div className="p-3">
          <ProductEditor row={row} onSaved={onSaved} onDirty={setDirty} />
        </div>
      </details>
      {dirty ? (
        <p className="mt-4 text-sm">
          Save or discard changes before publishing or changing sale state.
        </p>
      ) : (
        <div className="mt-4 grid gap-3">
          {actions.map(([action, label]) => (
            <details className="workspace-disclosure" key={action}>
              <summary>{label}</summary>
              <div className="p-3">
                <BillingForm
                  title={label!}
                  build={(fields) => ({
                    action,
                    slug: row.slug,
                    revision: row.revision,
                    confirmed: fields.has("confirmed"),
                  })}
                  onSaved={onSaved}
                >
                  <label className="flex items-start gap-3 text-sm">
                    <input name="confirmed" type="checkbox" required />I confirm{" "}
                    {label!.toLowerCase()} for {row.title}. Existing purchase
                    history is retained.
                  </label>
                </BillingForm>
              </div>
            </details>
          ))}
        </div>
      )}
    </Panel>
  );
}
export function TemplateProducts() {
  const [q, setQ] = useListPreference<string>("products-search", ""),
    [category, setCategory] = useListPreference<string>(
      "products-category",
      "",
    ),
    [status, setStatus] = useListPreference<string>("products-status", "");
  const [offset, setOffset] = useState(0),
    [open, setOpen] = useState(false),
    [cache, setCache] = useState<ManagedProduct[]>([]),
    [current, setCurrent] = useState<string[]>([]),
    [total, setTotal] = useState(0),
    [categories, setCategories] = useState<string[]>([]),
    [message, setMessage] = useState(""),
    [loading, setLoading] = useState(true),
    [revision, setRevision] = useState(0);
  const refresh = useCallback(async () => {
    setRevision((value) => value + 1);
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setMessage("");
    const query = new URLSearchParams({
      founder: "1",
      products: "1",
      q,
      category,
      status,
      offset: String(offset),
    });
    fetch("/api/billing?" + query, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) {
          if ([401, 403].includes(response.status)) setCache([]);
          throw new Error(result.message);
        }
        if (controller.signal.aborted) return;
        setCache((previous) => [
          ...previous.filter(
            (row) =>
              !result.rows.some(
                (incoming: ManagedProduct) => incoming.slug === row.slug,
              ),
          ),
          ...result.rows,
        ]);
        setCurrent(result.rows.map((row: ManagedProduct) => row.slug));
        setTotal(result.total);
        setCategories(result.categories);
      })
      .catch((error) => {
        if (!controller.signal.aborted) setMessage(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [q, category, status, offset, revision]);
  return (
    <WorkspaceBoard
      tools={
        <>
          <Panel title="Template products" accent>
            <button
              type="button"
              className={primaryAction}
              onClick={() => setOpen((value) => !value)}
            >
              {open ? "Close new template" : "Add Template"}
            </button>
            <button
              type="button"
              className={secondaryAction + " ml-3"}
              disabled={loading}
              onClick={() => void refresh()}
            >
              Refresh products
            </button>
            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              <label className="field">
                Search products
                <input
                  type="search"
                  maxLength={100}
                  value={q}
                  onChange={(event) => {
                    setQ(event.target.value);
                    setOffset(0);
                  }}
                />
              </label>
              <label className="field">
                Category
                <select
                  value={category}
                  onChange={(event) => {
                    setCategory(event.target.value);
                    setOffset(0);
                  }}
                >
                  <option value="">All categories</option>
                  {categories.map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </select>
              </label>
              <label className="field">
                Product status
                <select
                  value={status}
                  onChange={(event) => {
                    setStatus(event.target.value);
                    setOffset(0);
                  }}
                >
                  <option value="">All products</option>
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                  <option value="sale">Sale enabled</option>
                  <option value="archived">Archived</option>
                </select>
              </label>
            </div>
            {loading && (
              <p role="status" className="mt-3">
                Loading products…
              </p>
            )}
            {message && (
              <p role="alert" className="mt-3">
                {message}
              </p>
            )}
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={offset === 0 || loading}
                className={secondaryAction}
                onClick={() => setOffset((value) => Math.max(0, value - 12))}
              >
                Previous products
              </button>
              <p className="text-sm">{total} matching products</p>
              <button
                type="button"
                disabled={offset + 12 >= total || loading}
                className={secondaryAction}
                onClick={() => setOffset((value) => value + 12)}
              >
                Next products
              </button>
            </div>
          </Panel>
          {open && (
            <Panel title="Add Template">
              <ProductEditor
                onSaved={async () => {
                  setOpen(false);
                  await refresh();
                }}
              />
            </Panel>
          )}
        </>
      }
    >
      <RecordPages
        label="template products"
        items={cache}
        identify={(row) => row.slug + ":" + row.created_at}
        matches={(row) => current.includes(row.slug)}
        filterKey={JSON.stringify([q, category, status, offset])}
        render={(row) => <ProductCard row={row} onSaved={refresh} />}
      />
      {!loading && !current.length && (
        <Panel title="No matching products">
          <p>Create a template draft or adjust your filters.</p>
        </Panel>
      )}
    </WorkspaceBoard>
  );
}
