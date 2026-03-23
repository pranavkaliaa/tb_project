import { Editor } from '@tiptap/core'

/**
 * State selector for the MenuBar component.
 * Extracts the relevant editor state for rendering menu buttons.
 */
export function menuBarStateSelector(ctx) {
  const editor = ctx.editor

  if (!editor) return {}

  return {
    // Text formatting
    isBold: editor.isActive('bold'),
    canBold: editor.can().chain().toggleBold().run(),
    isItalic: editor.isActive('italic'),
    canItalic: editor.can().chain().toggleItalic().run(),
    isStrike: editor.isActive('strike'),
    canStrike: editor.can().chain().toggleStrike().run(),
    isCode: editor.isActive('code'),
    canCode: editor.can().chain().toggleCode().run(),
    canClearMarks: editor.can().chain().unsetAllMarks().run(),

    // Block types
    isParagraph: editor.isActive('paragraph'),
    isHeading1: editor.isActive('heading', { level: 1 }),
    isHeading2: editor.isActive('heading', { level: 2 }),
    isHeading3: editor.isActive('heading', { level: 3 }),
    isHeading4: editor.isActive('heading', { level: 4 }),
    isHeading5: editor.isActive('heading', { level: 5 }),
    isHeading6: editor.isActive('heading', { level: 6 }),

    // Lists and blocks
    isBulletList: editor.isActive('bulletList'),
    isOrderedList: editor.isActive('orderedList'),
    isCodeBlock: editor.isActive('codeBlock'),
    isBlockquote: editor.isActive('blockquote'),

    // History
    canUndo: editor.can().chain().undo().run(),
    canRedo: editor.can().chain().redo().run(),
  }
}