import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import TextAlign from '@tiptap/extension-text-align';
import Underline from '@tiptap/extension-underline';
import { TextStyle, FontSize } from '@tiptap/extension-text-style';
import Color from '@tiptap/extension-color';
import Highlight from '@tiptap/extension-highlight';
import FontFamily from '@tiptap/extension-font-family';
import Image from '@tiptap/extension-image';
import Link from '@tiptap/extension-link';
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table';

const tools = [
  ['Bold', e => e.chain().focus().toggleBold().run(), e => e.isActive('bold')],
  ['Italic', e => e.chain().focus().toggleItalic().run(), e => e.isActive('italic')],
  ['Underline', e => e.chain().focus().toggleUnderline().run(), e => e.isActive('underline')],
  ['Strike', e => e.chain().focus().toggleStrike().run(), e => e.isActive('strike')],
  ['• List', e => e.chain().focus().toggleBulletList().run(), e => e.isActive('bulletList')],
  ['1. List', e => e.chain().focus().toggleOrderedList().run(), e => e.isActive('orderedList')],
  ['Quote', e => e.chain().focus().toggleBlockquote().run(), e => e.isActive('blockquote')],
  ['←', e => e.chain().focus().setTextAlign('left').run()],
  ['↔', e => e.chain().focus().setTextAlign('center').run()],
  ['→', e => e.chain().focus().setTextAlign('right').run()],
  ['≡', e => e.chain().focus().setTextAlign('justify').run()],
];

export default function QuotationEditor({ value, onChange, editable = true }) {
  const editor = useEditor({
    extensions: [StarterKit, Underline, TextStyle, FontSize, Color, Highlight.configure({ multicolor: true }), FontFamily,
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Link.configure({ openOnClick: false }), Image,
      Table.configure({ resizable: true }), TableRow, TableHeader, TableCell],
    content: value || '<p></p>', editable,
    onUpdate: ({ editor: current }) => onChange?.(current.getHTML()),
  }, [editable]);
  if (!editor) return null;
  const askLink = () => { const href = window.prompt('Enter link URL'); if (href) editor.chain().focus().setLink({ href }).run(); };
  const addImage = () => { const src = window.prompt('Enter image URL'); if (src) editor.chain().focus().setImage({ src, alt: 'Quotation image' }).run(); };
  return <div className="overflow-hidden rounded-xl border border-navy/15 bg-slate-200">
    {editable && <div className="sticky top-0 z-10 border-b border-navy/15 bg-white shadow-sm">
      <div className="border-b border-navy/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-blue-700">Document</div>
      <div className="flex flex-wrap items-center gap-1 p-2">
        <button type="button" title="Undo" className="word-tool" onClick={() => editor.chain().focus().undo().run()}>↶</button><button type="button" title="Redo" className="word-tool" onClick={() => editor.chain().focus().redo().run()}>↷</button><span className="mx-1 h-6 border-l" />
        <select aria-label="Paragraph style" className="word-select" onChange={e => e.target.value === 'p' ? editor.chain().focus().setParagraph().run() : editor.chain().focus().toggleHeading({ level: Number(e.target.value) }).run()}><option value="p">Normal</option><option value="1">Heading 1</option><option value="2">Heading 2</option><option value="3">Heading 3</option></select>
        <select aria-label="Font family" className="word-select" onChange={e => editor.chain().focus().setFontFamily(e.target.value).run()}><option value="Arial">Arial</option><option value="Georgia">Georgia</option><option value="Times New Roman">Times New Roman</option><option value="Courier New">Courier New</option></select>
        <select aria-label="Font size" className="word-select" defaultValue="11px" onChange={e => editor.chain().focus().setFontSize(e.target.value).run()}>{['8px','9px','10px','11px','12px','14px','16px','18px','24px','32px','36px'].map(size => <option key={size} value={size}>{parseInt(size, 10)}</option>)}</select>
        <span className="mx-1 h-6 border-l" />
        {tools.map(([label, run, active]) => <button type="button" key={label} title={label} onClick={() => run(editor)} className={`word-tool ${active?.(editor) ? 'bg-blue-100 text-blue-800' : ''}`}>{label}</button>)}
        <input title="Font color" aria-label="Font color" type="color" className="word-color" onChange={e => editor.chain().focus().setColor(e.target.value).run()} />
        <input title="Highlight color" aria-label="Highlight color" type="color" defaultValue="#fff176" className="word-color" onChange={e => editor.chain().focus().setHighlight({ color: e.target.value }).run()} />
        <span className="mx-1 h-6 border-l" />
        <button type="button" className="word-tool" onClick={askLink}>Link</button><button type="button" className="word-tool" onClick={addImage}>Image</button>
        <button type="button" className="word-tool" onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}>Insert table</button>
        <button type="button" className="word-tool" onClick={() => editor.chain().focus().addRowAfter().run()}>+ Row</button><button type="button" className="word-tool" onClick={() => editor.chain().focus().addColumnAfter().run()}>+ Column</button>
        <button type="button" className="word-tool" onClick={() => editor.chain().focus().deleteTable().run()}>Delete table</button>
        <button type="button" className="word-tool" onClick={() => editor.chain().focus().clearNodes().unsetAllMarks().run()}>Clear formatting</button>
      </div>
    </div>}
    <EditorContent editor={editor} className="quotation-editor-content" />
  </div>;
}
