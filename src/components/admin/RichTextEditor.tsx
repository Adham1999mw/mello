import { useEffect, useId } from "react";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { IconButton, Typography, cn } from "@/components/ui";
import { useTranslation, type MessageKey } from "@/i18n/useTranslation";
import { isEmptyRichText } from "@/lib/richText";

/**
 * Text editor (Tiptap) for the admin: bold, italic, underline, heading, bullet and numbered
 * lists, link, undo/redo. `value` / `onChange` are HTML; an empty editor gives "".
 * The store cleans this HTML again on the server before showing it (lib/richText/sanitize.ts),
 * so only the tags the product page styles survive.
 *
 *   <RichTextEditor label="Description (Arabic)" dir="rtl" value={html} onChange={setHtml} />
 */
export default function RichTextEditor({
  label,
  value,
  onChange,
  dir,
  helperText,
}: {
  label: string;
  value: string;
  onChange: (html: string) => void;
  dir: "rtl" | "ltr";
  helperText?: string;
}) {
  const { t } = useTranslation();
  const labelId = useId();

  const editor = useEditor({
    // Next renders on the server first; create the editor in the browser only.
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [3] },
        code: false,
        codeBlock: false,
        horizontalRule: false,
        link: { openOnClick: false, autolink: true, defaultProtocol: "https" },
      }),
    ],
    content: value,
    editorProps: {
      attributes: {
        dir,
        "aria-labelledby": labelId,
        "aria-multiline": "true",
        role: "textbox",
        class: "rich-text min-h-32 px-3.5 py-3 text-base text-ink outline-none",
      },
    },
    onUpdate: ({ editor }) => onChange(editor.isEmpty || isEmptyRichText(editor.getHTML()) ? "" : editor.getHTML()),
  });

  // The value can change from outside (product loaded, saved and reloaded).
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    const current = editor.isEmpty ? "" : editor.getHTML();
    if (value !== current) editor.commands.setContent(value || "", { emitUpdate: false });
  }, [editor, value]);

  // Which buttons are on (bold, list, ...), updated as the cursor moves.
  const active = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      e
        ? {
            bold: e.isActive("bold"),
            italic: e.isActive("italic"),
            underline: e.isActive("underline"),
            heading: e.isActive("heading", { level: 3 }),
            bulletList: e.isActive("bulletList"),
            orderedList: e.isActive("orderedList"),
            link: e.isActive("link"),
            canUndo: e.can().undo(),
            canRedo: e.can().redo(),
          }
        : null,
  });

  function toggleLink() {
    if (!editor) return;
    if (editor.isActive("link")) {
      editor.chain().focus().unsetLink().run();
      return;
    }
    const url = window.prompt(t("admin.editor.linkPrompt"), "https://");
    if (!url || url === "https://") return;
    editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
  }

  type Tool = { key: string; label: MessageKey; on?: boolean; disabled?: boolean; run: () => void; icon: React.ReactNode };
  const chain = () => editor?.chain().focus();
  const tools: Tool[] = [
    { key: "bold", label: "admin.editor.bold", on: active?.bold, run: () => chain()?.toggleBold().run(), icon: <b className="font-semibold">B</b> },
    { key: "italic", label: "admin.editor.italic", on: active?.italic, run: () => chain()?.toggleItalic().run(), icon: <i className="font-serif">I</i> },
    { key: "underline", label: "admin.editor.underline", on: active?.underline, run: () => chain()?.toggleUnderline().run(), icon: <u>U</u> },
    { key: "heading", label: "admin.editor.heading", on: active?.heading, run: () => chain()?.toggleHeading({ level: 3 }).run(), icon: <span className="font-display text-lg">H</span> },
    { key: "bulletList", label: "admin.editor.bulletList", on: active?.bulletList, run: () => chain()?.toggleBulletList().run(), icon: <ListIcon /> },
    { key: "orderedList", label: "admin.editor.orderedList", on: active?.orderedList, run: () => chain()?.toggleOrderedList().run(), icon: <NumberedIcon /> },
    { key: "link", label: "admin.editor.link", on: active?.link, run: toggleLink, icon: <LinkIcon /> },
    { key: "undo", label: "admin.editor.undo", disabled: !active?.canUndo, run: () => chain()?.undo().run(), icon: <UndoIcon /> },
    { key: "redo", label: "admin.editor.redo", disabled: !active?.canRedo, run: () => chain()?.redo().run(), icon: <UndoIcon redo /> },
  ];

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Typography variant="bodySm" color="muted" as="span" id={labelId}>
        {label}
      </Typography>
      <div className="overflow-hidden rounded-field border border-ink/20 bg-white focus-within:border-burgundy">
        <div role="toolbar" aria-label={label} className="flex flex-wrap border-b border-ink/10 bg-ivory/60 px-1">
          {tools.map((tool) => (
            <IconButton
              key={tool.key}
              label={t(tool.label)}
              tone="ink"
              aria-pressed={tool.on ?? undefined}
              disabled={!editor || tool.disabled}
              // Keep the text selected while clicking a button.
              onMouseDown={(e) => e.preventDefault()}
              onClick={tool.run}
              className={cn(tool.on && "bg-burgundy/10 text-burgundy")}
            >
              {tool.icon}
            </IconButton>
          ))}
        </div>
        <EditorContent editor={editor} />
      </div>
      {helperText && (
        <Typography variant="caption" color="muted">
          {helperText}
        </Typography>
      )}
    </div>
  );
}

const icon = { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round" as const, "aria-hidden": true };

function ListIcon() {
  return (
    <svg {...icon}>
      <path d="M9 6h11M9 12h11M9 18h11" />
      <circle cx="4.5" cy="6" r="1" fill="currentColor" />
      <circle cx="4.5" cy="12" r="1" fill="currentColor" />
      <circle cx="4.5" cy="18" r="1" fill="currentColor" />
    </svg>
  );
}

function NumberedIcon() {
  return (
    <svg {...icon}>
      <path d="M10 6h10M10 12h10M10 18h10M4 5l1.5-1v5M3.5 14.5a1.5 1.5 0 1 1 2.5 1.1L3.5 19h3" />
    </svg>
  );
}

function LinkIcon() {
  return (
    <svg {...icon}>
      <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
    </svg>
  );
}

function UndoIcon({ redo = false }: { redo?: boolean }) {
  return (
    <svg {...icon} className={cn(redo && "-scale-x-100")}>
      <path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" />
    </svg>
  );
}
