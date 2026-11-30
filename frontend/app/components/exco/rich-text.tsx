import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { useEffect } from "react";
import DOMPurify from "dompurify";
import { Bold, Italic, List, ListOrdered } from "lucide-react";

// Shared prose styling for both the editor surface and rendered output, so a
// bullet/numbered list looks identical whether you're typing or reading it.
const PROSE =
  "text-[15px] text-foreground leading-relaxed [&_p]:mb-2 [&_p:last-child]:mb-0 " +
  "[&_ul]:list-disc [&_ul]:pl-5 [&_ul]:mb-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:mb-2 " +
  "[&_strong]:font-semibold [&_em]:italic";

// Read-only render of stored rich-text HTML (sanitised against XSS).
export const RichText = ({ html, className }: { html?: string; className?: string }) => {
  const clean = DOMPurify.sanitize(html ?? "");
  return (
    <div
      className={`${PROSE} ${className ?? ""}`}
      dangerouslySetInnerHTML={{ __html: clean }}
    />
  );
};

const ToolbarButton = ({
  active, onClick, title, children,
}: {
  active?: boolean; onClick: () => void; title: string; children: React.ReactNode;
}) => (
  <button
    type="button"
    title={title}
    onMouseDown={(e) => e.preventDefault()}
    onClick={onClick}
    className={`p-1.5 rounded outline-none focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
      active ? "bg-primary/15 text-primary" : "text-foreground/70 hover:bg-muted"
    }`}
  >
    {children}
  </button>
);

// Rich-text editor with a small toolbar (bold, italic, bullet + numbered list).
export const RichTextEditor = ({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
}) => {
  const editor = useEditor({
    extensions: [StarterKit],
    content: value || "",
    // React Router 7 server-renders routes; TipTap requires this to be explicit.
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: `${PROSE} min-h-[160px] w-full rounded-md border border-input bg-transparent px-3 py-2 outline-none focus:ring-2 focus:ring-primary`,
      },
    },
    onUpdate: ({ editor }) => {
      const html = editor.getHTML();
      onChange(html === "<p></p>" ? "" : html);
    },
  });

  // Keep the editor in sync if the caller resets the value (e.g. new target).
  useEffect(() => {
    if (editor && value === "" && editor.getHTML() !== "<p></p>") {
      editor.commands.clearContent();
    }
  }, [value, editor]);

  if (!editor) return null;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1 rounded-md border border-input bg-muted/40 p-1">
        <ToolbarButton title="Bold" active={editor.isActive("bold")} onClick={() => editor.chain().focus().toggleBold().run()}>
          <Bold className="size-4" />
        </ToolbarButton>
        <ToolbarButton title="Italic" active={editor.isActive("italic")} onClick={() => editor.chain().focus().toggleItalic().run()}>
          <Italic className="size-4" />
        </ToolbarButton>
        <span className="mx-0.5 h-5 w-px bg-border" />
        <ToolbarButton title="Bullet list" active={editor.isActive("bulletList")} onClick={() => editor.chain().focus().toggleBulletList().run()}>
          <List className="size-4" />
        </ToolbarButton>
        <ToolbarButton title="Numbered list" active={editor.isActive("orderedList")} onClick={() => editor.chain().focus().toggleOrderedList().run()}>
          <ListOrdered className="size-4" />
        </ToolbarButton>
      </div>
      <EditorContent editor={editor} />
      {placeholder && editor.isEmpty && (
        <p className="text-xs text-muted-foreground">{placeholder}</p>
      )}
    </div>
  );
};
