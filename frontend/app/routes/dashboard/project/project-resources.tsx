import { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router";
import {
  Download,
  Eye,
  ExternalLink,
  File,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Link2,
  Paperclip,
  Plus,
  Trash2,
  Upload,
  Video,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { Loader } from "@/components/loader";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  useResourcesQuery,
  useCreateResource,
  useDeleteResource,
  fetchResourceFile,
  type Resource,
  type ResourceInput,
  type ResourceType,
} from "@/hooks/use-resource";
import { useAuth } from "@/provider/auth-context";

const TYPES: ResourceType[] = ["Document", "Image", "Video", "Link", "Other"];
const MAX_FILE_BYTES = 10 * 1024 * 1024;

const TYPE_META: Record<
  ResourceType,
  { Icon: typeof FileText; badge: string; tint: string }
> = {
  Document: {
    Icon: FileText,
    badge: "bg-blue-100 text-blue-800 dark:bg-blue-950/40 dark:text-blue-300",
    tint: "text-blue-600 dark:text-blue-400",
  },
  Image: {
    Icon: ImageIcon,
    badge:
      "bg-pink-100 text-pink-800 dark:bg-pink-950/40 dark:text-pink-300",
    tint: "text-pink-600 dark:text-pink-400",
  },
  Video: {
    Icon: Video,
    badge:
      "bg-purple-100 text-purple-800 dark:bg-purple-950/40 dark:text-purple-300",
    tint: "text-purple-600 dark:text-purple-400",
  },
  Link: {
    Icon: Link2,
    badge: "bg-teal-100 text-teal-800 dark:bg-teal-950/40 dark:text-teal-300",
    tint: "text-teal-600 dark:text-teal-400",
  },
  Other: {
    Icon: File,
    badge: "bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200",
    tint: "text-slate-600 dark:text-slate-300",
  },
};

const fmtDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "";
  }
};

const fmtSize = (bytes?: number) => {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const b64toBlob = (b64: string, type: string) => {
  const bytes = atob(b64);
  const arr = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i);
  return new Blob([arr], { type: type || "application/octet-stream" });
};

// Guess the resource category from an uploaded file's MIME type.
const guessType = (mime: string, current: ResourceType): ResourceType => {
  if (mime.startsWith("image/")) return "Image";
  if (mime.startsWith("video/")) return "Video";
  if (mime === "application/pdf" || mime.includes("word") || mime.includes("document"))
    return "Document";
  return current === "Link" ? "Other" : current;
};

// Pull the file bytes on demand (authenticated) and save to the user's device.
const downloadResourceFile = async (r: Resource) => {
  try {
    const { fileName, fileType, fileData } = await fetchResourceFile(r._id);
    const url = URL.createObjectURL(b64toBlob(fileData, fileType));
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName || r.title;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  } catch {
    toast.error("Failed to download file");
  }
};

const ProjectResources = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const { user } = useAuth();
  const { data, isLoading, isError } = useResourcesQuery(projectId!);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<Resource | null>(null);
  const [viewing, setViewing] = useState<Resource | null>(null);
  const [filter, setFilter] = useState<ResourceType | "All">("All");
  const deleteResource = useDeleteResource(projectId!);

  const resources = data?.resources ?? [];
  const canManage = data?.permissions?.canManage ?? false;

  // Manager/lead/admin may delete anything; a member may delete only their own.
  const canDelete = (r: Resource) =>
    canManage || (!!r.uploadedBy && r.uploadedBy._id === user?._id);

  const counts = useMemo(() => {
    const c: Record<string, number> = {
      All: resources.length,
      Document: 0,
      Image: 0,
      Video: 0,
      Link: 0,
      Other: 0,
    };
    resources.forEach((r) => c[r.type]++);
    return c;
  }, [resources]);

  if (isLoading) return <Loader />;
  if (isError)
    return <div className="text-muted-foreground">Unable to load resources</div>;

  const shown =
    filter === "All" ? resources : resources.filter((r) => r.type === filter);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <FolderOpen className="size-6 text-primary" /> Resources
        </h1>
        {/* Any project member can upload a resource. */}
        <Button onClick={() => setCreating(true)}>
          <Plus className="size-4 mr-2" /> Add Resource
        </Button>
      </div>

      {/* Type filter pills */}
      <div className="flex flex-wrap gap-2">
        {(["All", ...TYPES] as const).map((t) => (
          <button
            key={t}
            onClick={() => setFilter(t)}
            className={`text-sm font-medium rounded-full border px-3 py-1 transition-colors ${
              filter === t
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-card text-foreground/80 border-border hover:bg-muted"
            }`}
          >
            {t} ({counts[t]})
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <Card className="shadow-md">
          <CardContent className="py-10 text-center text-muted-foreground">
            {resources.length === 0
              ? "No resources uploaded yet."
              : `No ${filter} resources.`}
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {shown.map((r) => {
            const meta = TYPE_META[r.type];
            const { Icon } = meta;
            return (
              <Card key={r._id} className="shadow-md flex flex-col">
                <CardContent className="pt-6 flex flex-col gap-3 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Icon className={`size-5 shrink-0 ${meta.tint}`} />
                      <span
                        className={`text-xs font-semibold px-2 py-0.5 rounded ${meta.badge}`}
                      >
                        {r.type}
                      </span>
                    </div>
                    {canDelete(r) && (
                      <button
                        onClick={() => setDeleting(r)}
                        title="Delete resource"
                        className="text-muted-foreground hover:text-destructive p-1 shrink-0"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    )}
                  </div>

                  <div className="flex-1">
                    <p className="text-base font-semibold text-foreground break-words">
                      {r.title}
                    </p>
                    {r.description && (
                      <p className="text-sm text-foreground/70 mt-1 whitespace-pre-wrap">
                        {r.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-4 flex-wrap">
                    <button
                      onClick={() => setViewing(r)}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline w-fit"
                    >
                      <Eye className="size-4" /> View
                    </button>
                    {r.fileName ? (
                      <button
                        onClick={() => downloadResourceFile(r)}
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline w-fit"
                      >
                        <Download className="size-4" /> Download
                        <span className="text-xs font-normal text-muted-foreground">
                          ({fmtSize(r.fileSize)})
                        </span>
                      </button>
                    ) : r.url ? (
                      <a
                        href={r.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline w-fit"
                      >
                        <ExternalLink className="size-4" /> Open
                      </a>
                    ) : null}
                  </div>

                  <p className="text-xs text-muted-foreground border-t pt-2 mt-1">
                    {r.fileName && (
                      <span className="flex items-center gap-1 mb-0.5 text-foreground/70">
                        <Paperclip className="size-3" /> {r.fileName}
                      </span>
                    )}
                    Uploaded by{" "}
                    <span className="font-medium text-foreground/80">
                      {r.uploadedBy?.name || "Unknown"}
                    </span>{" "}
                    · {fmtDate(r.createdAt)}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {creating && (
        <ResourceEditor
          projectId={projectId!}
          onClose={() => setCreating(false)}
        />
      )}

      {viewing && (
        <ResourceViewer resource={viewing} onClose={() => setViewing(null)} />
      )}

      <Dialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <DialogContent className="sm:max-w-[420px] bg-card">
          <DialogHeader>
            <DialogTitle className="text-2xl">Delete resource?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-foreground/80">
            This removes <strong>{deleting?.title}</strong> from this project.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleting(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() =>
                deleting &&
                deleteResource.mutate(deleting._id, {
                  onSuccess: () => {
                    toast.success("Resource deleted");
                    setDeleting(null);
                  },
                  onError: (e: any) =>
                    toast.error(
                      e?.response?.data?.message || "Failed to delete resource"
                    ),
                })
              }
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ProjectResources;

/* ------------------------------------------------------------------ */
/* Left slide-over preview panel — mirrors v1's slide layout. Previews the
   file inline (image / PDF / video) and offers Download + Close. */
const ResourceViewer = ({
  resource,
  onClose,
}: {
  resource: Resource;
  onClose: () => void;
}) => {
  const [shown, setShown] = useState(false);
  const [objUrl, setObjUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const meta = TYPE_META[resource.type];

  useEffect(() => {
    setShown(true); // triggers the slide-in transition
    let created: string | null = null;
    if (resource.fileName) {
      setLoading(true);
      fetchResourceFile(resource._id)
        .then(({ fileType, fileData }) => {
          created = URL.createObjectURL(b64toBlob(fileData, fileType));
          setObjUrl(created);
        })
        .catch(() => toast.error("Failed to load file"))
        .finally(() => setLoading(false));
    }
    return () => {
      if (created) URL.revokeObjectURL(created);
    };
  }, [resource]);

  const close = () => {
    setShown(false);
    setTimeout(onClose, 200); // let the slide-out finish
  };

  const isImage = resource.fileType?.startsWith("image/");
  const isPdf = resource.fileType === "application/pdf";
  const isVideo = resource.fileType?.startsWith("video/");

  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/50" onClick={close} />
      <div
        className={`absolute left-0 top-0 h-full w-full sm:w-[60%] bg-card shadow-2xl flex flex-col transition-transform duration-200 ${
          shown ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-start justify-between gap-3 border-b p-4">
          <div className="min-w-0">
            <span
              className={`text-xs font-semibold px-2 py-0.5 rounded ${meta.badge}`}
            >
              {resource.type}
            </span>
            <h2 className="text-lg font-semibold text-foreground truncate mt-1">
              {resource.title}
            </h2>
          </div>
          <button
            onClick={close}
            title="Close"
            className="text-muted-foreground hover:text-foreground p-1 shrink-0"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {resource.fileName ? (
            loading ? (
              <p className="text-sm text-muted-foreground">Loading preview…</p>
            ) : objUrl && isImage ? (
              <img
                src={objUrl}
                alt={resource.title}
                className="max-w-full rounded border"
              />
            ) : objUrl && isPdf ? (
              <iframe
                src={objUrl}
                title={resource.title}
                className="w-full h-[70vh] rounded border"
              />
            ) : objUrl && isVideo ? (
              <video src={objUrl} controls className="max-w-full rounded border" />
            ) : (
              <div className="rounded border border-dashed p-8 text-center text-muted-foreground">
                <Paperclip className="size-8 mx-auto mb-2" />
                Preview not available for this file type. Use Download below.
              </div>
            )
          ) : resource.url ? (
            <div className="rounded border border-dashed p-6 text-center">
              <ExternalLink className="size-8 mx-auto mb-2 text-muted-foreground" />
              <a
                href={resource.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary font-semibold break-all hover:underline"
              >
                {resource.url}
              </a>
            </div>
          ) : null}

          {resource.description && (
            <div>
              <p className="text-sm font-semibold text-foreground mb-1">
                Description
              </p>
              <p className="text-sm text-foreground/80 whitespace-pre-wrap">
                {resource.description}
              </p>
            </div>
          )}

          <p className="text-xs text-muted-foreground border-t pt-3">
            {resource.fileName && (
              <span className="flex items-center gap-1 mb-0.5 text-foreground/70">
                <Paperclip className="size-3" /> {resource.fileName}
                {resource.fileSize ? ` · ${fmtSize(resource.fileSize)}` : ""}
              </span>
            )}
            Uploaded by{" "}
            <span className="font-medium text-foreground/80">
              {resource.uploadedBy?.name || "Unknown"}
            </span>{" "}
            · {fmtDate(resource.createdAt)}
          </p>
        </div>

        <div className="border-t p-4 flex gap-2">
          {resource.fileName ? (
            <Button onClick={() => downloadResourceFile(resource)}>
              <Download className="size-4 mr-2" /> Download
            </Button>
          ) : resource.url ? (
            <a href={resource.url} target="_blank" rel="noopener noreferrer">
              <Button>
                <ExternalLink className="size-4 mr-2" /> Open
              </Button>
            </a>
          ) : null}
          <Button variant="outline" onClick={close}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
const ResourceEditor = ({
  projectId,
  onClose,
}: {
  projectId: string;
  onClose: () => void;
}) => {
  const [form, setForm] = useState<ResourceInput>({
    title: "",
    description: "",
    type: "Document",
    url: "",
  });
  const fileRef = useRef<HTMLInputElement>(null);
  const create = useCreateResource(projectId);

  const set = (k: keyof ResourceInput, v: string) =>
    setForm((f) => ({ ...f, [k]: v }));

  const onFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      toast.error("File too large (max 10MB)");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = (reader.result as string).split(",")[1] ?? "";
      setForm((f) => ({
        ...f,
        fileData: base64,
        fileName: file.name,
        fileType: file.type,
        fileSize: file.size,
        type: guessType(file.type, (f.type as ResourceType) ?? "Document"),
        title: f.title?.trim() ? f.title : file.name,
        url: "", // an uploaded file takes precedence over a link
      }));
    };
    reader.readAsDataURL(file);
  };

  const clearFile = () =>
    setForm((f) => ({
      ...f,
      fileData: undefined,
      fileName: undefined,
      fileType: undefined,
      fileSize: undefined,
    }));

  const save = () => {
    if (!form.title?.trim()) {
      toast.error("Title is required");
      return;
    }
    if (!form.fileData && !form.url?.trim()) {
      toast.error("Attach a file or provide a link");
      return;
    }
    create.mutate(form, {
      onSuccess: () => {
        toast.success("Resource added");
        onClose();
      },
      onError: (e: any) =>
        toast.error(e?.response?.data?.message || "Failed to add resource"),
    });
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[560px] max-h-[85vh] overflow-y-auto bg-card">
        <DialogHeader>
          <DialogTitle className="text-2xl">Add Resource</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1">
            <label className="text-sm font-medium">Title</label>
            <Input
              value={form.title ?? ""}
              onChange={(e) => set("title", e.target.value)}
              placeholder="Resource title"
            />
          </div>

          {/* Upload a file from your device (stored in the database). */}
          <div className="space-y-1">
            <label className="text-sm font-medium">Upload a file</label>
            <input
              ref={fileRef}
              type="file"
              className="hidden"
              onChange={onFilePick}
            />
            <div className="flex items-center gap-3 flex-wrap">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fileRef.current?.click()}
              >
                <Upload className="size-4 mr-2" /> Choose file
              </Button>
              {form.fileName ? (
                <span className="text-sm text-foreground/80 flex items-center gap-2 min-w-0">
                  <Paperclip className="size-3 shrink-0" />
                  <span className="truncate max-w-[240px]">{form.fileName}</span>
                  <span className="text-xs text-muted-foreground">
                    ({fmtSize(form.fileSize)})
                  </span>
                  <button
                    type="button"
                    onClick={clearFile}
                    className="text-muted-foreground hover:text-destructive"
                    title="Remove file"
                  >
                    ✕
                  </button>
                </span>
              ) : (
                <span className="text-xs text-muted-foreground">
                  Images, PDFs, docs — up to 10MB
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-sm font-medium">Type</label>
              <Select value={form.type} onValueChange={(v) => set("type", v)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">
                {form.fileName ? "Link (file attached)" : "Or link / URL"}
              </label>
              <Input
                value={form.url ?? ""}
                onChange={(e) => set("url", e.target.value)}
                placeholder="https://…"
                disabled={!!form.fileName}
              />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium">Description</label>
            <Textarea
              rows={3}
              value={form.description ?? ""}
              onChange={(e) => set("description", e.target.value)}
              placeholder="What is this resource for?"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={create.isPending}>
            {create.isPending ? "Saving..." : "Add Resource"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
