/**
 * Import d'une ou plusieurs images (glisser-déposer ou sélection de fichiers).
 *
 * Deux temps : 1) on choisit les fichiers et la catégorie (rien n'est encore envoyé),
 * 2) on clique sur « Importer ». Ainsi la catégorie choisie s'applique bien à tous les fichiers.
 * Les fichiers sont ensuite envoyés UN PAR UN (3 en parallèle) : chacun a son propre état
 * (prêt, en cours, importé, refusé) et une erreur n'empêche pas les autres.
 */
import { useQueryClient } from "@tanstack/react-query";
import { Check, FileX2, ImageUp, Loader2, X } from "lucide-react";
import { type DragEvent, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";

import { CategorySelect } from "@/components/CategorySelect";
import { Button, Field, IconButton, Modal } from "@/components/ui";
import { api } from "@/lib/api";
import { useCategories } from "@/lib/hooks";
import { cn, formatBytes } from "@/lib/utils";

type Item = { file: File; preview: string; status: "ready" | "uploading" | "done" | "error"; message?: string; id?: number };

const ACCEPT = "image/jpeg,image/png,image/webp,image/bmp,image/tiff,image/gif";
const MAX_MB = 20;

export function UploadDialog({ open, onClose, defaultCategory }: { open: boolean; onClose: () => void; defaultCategory: number | null }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { data: categories = [] } = useCategories();
  const [items, setItems] = useState<Item[]>([]);
  const [category, setCategory] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const touched = useRef(false); // l'utilisateur a-t-il déjà choisi une catégorie lui-même ?

  useEffect(() => {
    if (open) {
      setItems([]);
      setBusy(false);
      touched.current = false;
    }
  }, [open]);
  // Catégorie proposée : celle ouverte dans la galerie (la sienne ou une catégorie de GHIM-10K),
  // y compris si la liste des catégories arrive après l'ouverture de la fenêtre.
  useEffect(() => {
    if (open && !touched.current) setCategory(categories.some((c) => c.id === defaultCategory) ? defaultCategory : null);
  }, [open, defaultCategory, categories]);
  useEffect(() => () => items.forEach((i) => URL.revokeObjectURL(i.preview)), [items]);

  const update = (file: File, patch: Partial<Item>) =>
    setItems((list) => list.map((i) => (i.file === file ? { ...i, ...patch } : i)));

  // 1er temps : on ajoute les fichiers à la liste, SANS les envoyer
  const addFiles = (files: File[]) =>
    setItems((list) => [
      ...list,
      ...files.map((file) =>
        file.size > MAX_MB * 1024 * 1024
          ? { file, preview: URL.createObjectURL(file), status: "error" as const, message: `Refusée : plus de ${MAX_MB} Mo` }
          : { file, preview: URL.createObjectURL(file), status: "ready" as const },
      ),
    ]);

  const uploadOne = async (file: File) => {
    update(file, { status: "uploading" });
    try {
      const r = await api.upload([file], category);
      if (r.images.length) {
        update(file, { status: "done", id: r.images[0].id, message: r.warnings[0] ?? (r.images[0].indexed ? "Importée et indexée" : "Importée") });
      } else {
        update(file, { status: "error", message: "Refusée : " + (r.errors[0]?.error ?? "erreur inconnue") });
      }
    } catch (e) {
      update(file, { status: "error", message: "Refusée : " + (e as Error).message });
    }
  };

  // 2e temps : envoi de tous les fichiers prêts, avec la catégorie choisie
  const startUpload = async () => {
    const queue = items.filter((i) => i.status === "ready").map((i) => i.file);
    setBusy(true);
    const worker = async () => {
      for (let f = queue.shift(); f; f = queue.shift()) await uploadOne(f);
    };
    await Promise.all([worker(), worker(), worker()]); // 3 envois en parallèle au maximum
    setBusy(false);
    qc.invalidateQueries({ queryKey: ["images"] });
    qc.invalidateQueries({ queryKey: ["categories"] });
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    addFiles(Array.from(e.dataTransfer.files));
  };

  const ready = items.filter((i) => i.status === "ready").length;
  const done = items.filter((i) => i.status === "done").length;
  const errors = items.filter((i) => i.status === "error").length;
  const running = items.filter((i) => i.status === "uploading").length;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Importer des images"
      description={`JPEG, PNG, WebP, BMP, TIFF ou GIF · ${MAX_MB} Mo maximum par fichier`}
      width="max-w-[640px]"
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-3">
          <span className="text-[13px] text-muted">
            {items.length
              ? `${ready} prête(s) · ${running} en cours · ${done} importée(s) · ${errors} refusée(s)`
              : "Choisissez des fichiers, puis la catégorie"}
          </span>
          <div className="flex gap-2.5">
            <Button variant="secondary" onClick={onClose} disabled={busy}>
              Fermer
            </Button>
            {ready > 0 || busy ? (
              <Button loading={busy} icon={<ImageUp className="size-[18px]" />} onClick={startUpload}>
                Importer {ready > 0 ? `${ready} image(s)` : ""}
              </Button>
            ) : (
              <Button
                disabled={!done}
                onClick={() => {
                  onClose();
                  navigate(category ? `/?cat=${category}` : "/?scope=mine");
                }}
              >
                Voir dans la galerie
              </Button>
            )}
          </div>
        </div>
      }
    >
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          "relative flex cursor-pointer flex-col items-center gap-2.5 rounded-2xl border-2 border-dashed px-5 py-8 text-center transition-colors",
          dragging ? "border-primary bg-primary-soft" : "border-primary-light bg-[#f7f7ff] hover:bg-primary-soft",
        )}
      >
        <span className="flex size-[52px] items-center justify-center rounded-[14px] bg-primary-soft text-primary">
          <ImageUp className="size-[26px]" aria-hidden />
        </span>
        <span className="text-base font-semibold">Déposez vos images ici</span>
        <span className="text-sm text-muted">
          ou <span className="font-semibold text-primary underline">parcourez vos fichiers</span>, plusieurs à la fois
        </span>
        <input
          type="file"
          multiple
          accept={ACCEPT}
          className="sr-only"
          onChange={(e) => {
            addFiles(Array.from(e.target.files ?? []));
            e.target.value = ""; // permet de reprendre le même fichier
          }}
        />
      </label>

      <Field label="Catégorie de destination" htmlFor="up-cat">
        <CategorySelect
          id="up-cat"
          value={category}
          onChange={(v) => {
            touched.current = true;
            setCategory(v);
          }}
        />
      </Field>

      {items.length > 0 && (
        <ul className="m-0 flex max-h-[280px] list-none flex-col gap-2.5 overflow-y-auto p-0">
          {items.map((it) => (
            <li
              key={it.preview}
              className={cn(
                "flex items-center gap-3.5 rounded-[14px] border p-2.5",
                it.status === "error" ? "border-[#f6c9b8] bg-[#fff6f2]" : "border-line",
              )}
            >
              {it.status === "error" ? (
                <span className="flex h-[42px] w-14 items-center justify-center rounded-lg bg-reject-soft text-reject-ink">
                  <FileX2 className="size-5" aria-hidden />
                </span>
              ) : (
                <img src={it.preview} alt="" className="h-[42px] w-14 rounded-lg object-cover" />
              )}
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex justify-between gap-3 text-sm">
                  <span className="truncate font-semibold">{it.file.name}</span>
                  <span className="shrink-0 text-xs text-muted">{formatBytes(it.file.size)}</span>
                </div>
                {it.status === "uploading" ? (
                  <div className="h-1.5 overflow-hidden rounded-full bg-[#eef0f5]">
                    <div className="h-full w-2/3 animate-pulse rounded-full bg-primary" />
                  </div>
                ) : (
                  <span className={cn("text-xs", it.status === "error" ? "text-reject-ink" : "text-muted")}>
                    {it.status === "ready" ? "Prête à importer" : it.message}
                  </span>
                )}
              </div>
              {it.status === "ready" && !busy && (
                <IconButton label={`Retirer ${it.file.name}`} onClick={() => setItems((l) => l.filter((x) => x !== it))} className="size-8">
                  <X className="size-4" />
                </IconButton>
              )}
              {it.status === "done" && (
                <span className="flex size-7 items-center justify-center rounded-full bg-ok-soft text-ok" aria-label="Importée">
                  <Check className="size-4" strokeWidth={2.8} />
                </span>
              )}
              {it.status === "uploading" && <Loader2 className="size-5 animate-spin text-primary" aria-label="En cours" />}
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
