
import { TextStyleKit } from '@tiptap/extension-text-style'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Image from "@tiptap/extension-image";
import { MenuBar } from './Menu'
import { useEffect } from "react";



const extensions = [TextStyleKit, StarterKit,Image]

export function TiptapEditor({ content }) {
  const editor = useEditor({
    extensions: [
      StarterKit,
      Image
    ],
    content: "",   // start empty
  })

  useEffect(() => {
    if (editor && content) {
      editor.commands.setContent(content)
    }
  }, [editor, content])

  if (!editor) return null

  return (
    <div className='flex flex-col gap-10 my-2 h-[calc(100vh-136px)] items-center '>
      <MenuBar editor={editor} />
      <div className='mx-10 h-full overflow-y-auto'>
      <EditorContent editor={editor} />
      </div>
    </div>
  )
}