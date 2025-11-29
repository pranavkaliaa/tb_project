import os
import asyncio
from typing import List, Any, Callable, Dict, Optional
from docx import Document
from docx.enum.text import WD_BREAK
from openpyxl import load_workbook
from pdf2docx import Converter
import re

# Dependencies required:
# pip install python-docx openpyxl pdf2docx

class DocumentReplicaTranslator:
    """
    Handles translation of documents while preserving their original formatting,
    styles, tables, and layout by extracting text, translating it asynchronously,
    and injecting it back into the document structure.
    """

    def __init__(self, translation_callback: Callable):
        """
        :param translation_callback: An async function that takes (texts, source_code, target_code) 
                                     and returns a list of translated strings.
        """
        self.translate_texts = translation_callback

    # =========================================================================
    # DOCX PROCESSING
    # =========================================================================

    async def process_docx_async_safe(self, input_path: str, output_path: str, source_lang_code: str, target_lang_code: str, status_callback: Optional[Callable] = None):
        """
        Safe async wrapper that:
        1. Extracts text, splitting multiline paragraphs (like TOCs).
        2. Detects and preserves PAGE BREAKS.
        3. Translates chunks in BATCHES to report progress.
        4. Reassembles text with correct formatting.
        """
        
        # Step 1: Extraction (Sync wrapper)
        extraction_data = await asyncio.to_thread(self._extract_docx_data, input_path)
        doc_obj = extraction_data['doc']
        text_map = extraction_data['map'] # List of dicts with text and metadata
        texts_to_translate = extraction_data['texts'] # Flat list of strings

        # Step 2: Translation (Async with Batching)
        translated_flat_list = []
        if texts_to_translate:
            total_items = len(texts_to_translate)
            batch_size = 20  # Translate 20 lines at a time
            
            total_batches = (total_items + batch_size - 1) // batch_size
            
            for i in range(0, total_items, batch_size):
                current_batch_num = (i // batch_size) + 1
                batch = texts_to_translate[i : i + batch_size]
                
                # Report Progress
                if status_callback:
                    progress = min(100, int((i / total_items) * 100))
                    await status_callback({
                        "type": "progress",
                        "message": f"Translating DOCX: Batch {current_batch_num}/{total_batches}...",
                        "value": progress/100
                    })

                # Translate this batch
                batch_results = await self.translate_texts(batch, source_lang_code, target_lang_code)
                translated_flat_list.extend(batch_results)
            
            # Step 3: Replacement & Save (Sync wrapper)
            if status_callback:
                await status_callback({"type": "status", "message": "Applying formatting, page breaks, and saving..."})
                
            await asyncio.to_thread(self._apply_docx_formatting_and_save, doc_obj, text_map, translated_flat_list, output_path)
        else:
            # Just save extraction if nothing to translate
            await asyncio.to_thread(doc_obj.save, output_path)

        return output_path

    def _extract_docx_data(self, input_path):
        """
        Extracts paragraphs and detects PAGE BREAKS using XML inspection.
        """
        doc = Document(input_path)
        text_map = [] 
        texts_to_translate = []

        def collect(paragraph):
            raw_text = paragraph.text
            
            # --- PAGE BREAK DETECTION ---
            # 1. Check Paragraph-level property (Standard "Page Break Before")
            has_para_break = paragraph.paragraph_format.page_break_before
            
            # 2. Check Run-level hard breaks (Ctrl+Enter)
            # FIX: We check the underlying XML because 'break_type' is not a read-attribute
            has_run_break = False
            for r in paragraph.runs:
                # Look for <w:br w:type="page"/> in the XML
                if 'type="page"' in r._element.xml and 'br' in r._element.xml:
                    has_run_break = True
                    break
            
            # Split by newline for TOC/Multiline fixes
            lines = raw_text.split('\n')
            valid_lines = []
            for line in lines:
                if line.strip() and any(c.isalnum() for c in line):
                    valid_lines.append(line)
            
            if valid_lines:
                text_map.append({
                    'obj': paragraph, 
                    'count': len(valid_lines),
                    'has_para_break': has_para_break,
                    'has_run_break': has_run_break
                })
                texts_to_translate.extend(valid_lines)

        # 1. Main Body Paragraphs
        for paragraph in doc.paragraphs:
            collect(paragraph)
            
        # 2. Main Body Tables
        for table in doc.tables:
            self._iter_table_items(table, collect)

        # 3. Headers and Footers
        for section in doc.sections:
            for header in [section.header, section.first_page_header, section.even_page_header]:
                if header:
                    for paragraph in header.paragraphs:
                        collect(paragraph)
                    for table in header.tables:
                        self._iter_table_items(table, collect)
            for footer in [section.footer, section.first_page_footer, section.even_page_footer]:
                if footer:
                    for paragraph in footer.paragraphs:
                        collect(paragraph)
                    for table in footer.tables:
                        self._iter_table_items(table, collect)

        return {'doc': doc, 'map': text_map, 'texts': texts_to_translate}

    def _iter_table_items(self, table, collect_func):
        """Recursive helper to iterate over tables."""
        for row in table.rows:
            for cell in row.cells:
                for paragraph in cell.paragraphs:
                    collect_func(paragraph)
                for nested_table in cell.tables:
                    self._iter_table_items(nested_table, collect_func)

    def _apply_docx_formatting_and_save(self, doc, text_map, translated_texts, output_path):
        """
        Reconstructs the paragraphs and RESTORES PAGE BREAKS.
        """
        current_idx = 0
        
        for item in text_map:
            paragraph = item['obj']
            count = item['count']
            has_para_break = item['has_para_break']
            has_run_break = item['has_run_break']
            
            chunk = translated_texts[current_idx : current_idx + count]
            current_idx += count
            
            if not chunk:
                continue

            combined_text = "\n".join(chunk)
            
            # Apply text and style
            self._set_paragraph_text_preserving_style(paragraph, combined_text)
            
            # --- RESTORE PAGE BREAKS ---
            # 1. Restore Paragraph Property
            if has_para_break:
                paragraph.paragraph_format.page_break_before = True
            
            # 2. Restore Hard Break (append to the last run)
            if has_run_break:
                if paragraph.runs:
                    paragraph.runs[-1].add_break(WD_BREAK.PAGE)

        doc.save(output_path)

    def _set_paragraph_text_preserving_style(self, paragraph, new_text):
        """
        Captures style, clears paragraph, and re-applies text with explicit Format Breaks.
        """
        if not paragraph.runs:
            paragraph.text = new_text
            return

        # 1. Capture Style
        style_data = {}
        ref_run = paragraph.runs[0]
        
        for r in paragraph.runs:
            if r.text.strip():
                ref_run = r
                break
        
        style_data['bold'] = ref_run.bold
        style_data['italic'] = ref_run.italic
        style_data['underline'] = ref_run.underline
        style_data['font_name'] = ref_run.font.name
        style_data['font_size'] = ref_run.font.size
        style_data['color'] = ref_run.font.color.rgb if ref_run.font.color else None
        style_data['highlight'] = ref_run.font.highlight_color

        # 2. Clear content
        for _ in range(len(paragraph.runs)):
            p = paragraph._p
            if p.r_lst:
                p.remove(p.r_lst[0])

        # 3. Add new text with Newline handling
        lines = new_text.split('\n')
        total_lines = len(lines)

        for i, line in enumerate(lines):
            new_run = paragraph.add_run(line)
            
            try:
                new_run.bold = style_data['bold']
                new_run.italic = style_data['italic']
                new_run.underline = style_data['underline']
                if style_data['font_name']: new_run.font.name = style_data['font_name']
                if style_data['font_size']: new_run.font.size = style_data['font_size']
                if style_data['color']: new_run.font.color.rgb = style_data['color']
                if style_data['highlight']: new_run.font.highlight_color = style_data['highlight']
            except Exception:
                pass 

            if i < total_lines - 1:
                new_run.add_break()
    # =========================================================================
    # XLSX PROCESSING
    # =========================================================================

    async def process_xlsx_async_safe(self, input_path: str, output_path: str, source_lang_code: str, target_lang_code: str, status_callback: Optional[Callable] = None):
        extraction_data = await asyncio.to_thread(self._extract_xlsx_data, input_path)
        cells = extraction_data['cells']
        texts = extraction_data['texts']
        wb_obj = extraction_data['wb']

        translated_texts = []
        if texts:
            total_items = len(texts)
            batch_size = 50 # Excel cells are usually smaller, can handle larger batch
            total_batches = (total_items + batch_size - 1) // batch_size

            for i in range(0, total_items, batch_size):
                current_batch_num = (i // batch_size) + 1
                batch = texts[i : i + batch_size]

                # Report Progress
                if status_callback:
                    progress = min(100, int((i / total_items) * 100))
                    await status_callback({
                        "type": "progress",
                        "message": f"Translating Excel: Batch {current_batch_num}/{total_batches}...",
                        "value": progress/100
                    })
                
                # Process Batch
                batch_results = await self.translate_texts(batch, source_lang_code, target_lang_code)
                translated_texts.extend(batch_results)
            
            # Step 3: Replacement
            if status_callback:
                await status_callback({"type": "status", "message": "Writing data to Excel cells..."})
                
            await asyncio.to_thread(self._apply_xlsx_and_save, wb_obj, cells, translated_texts, output_path)
        else:
            await asyncio.to_thread(wb_obj.save, output_path)
        
        return output_path

    def _extract_xlsx_data(self, input_path):
        """Internal sync method to extract text cells from XLSX."""
        wb = load_workbook(input_path)
        text_cells = []
        texts_to_translate = []

        for sheet in wb.worksheets:
            for row in sheet.iter_rows():
                for cell in row:
                    if cell.data_type == 's' and cell.value:
                        text = str(cell.value).strip()
                        if text and not text.startswith("="):
                            text_cells.append(cell)
                            texts_to_translate.append(text)
                            
        return {'wb': wb, 'cells': text_cells, 'texts': texts_to_translate}

    def _apply_xlsx_and_save(self, wb, cells, translated_texts, output_path):
        """Internal sync method to apply text and save XLSX."""
        for cell, t_text in zip(cells, translated_texts):
            cell.value = t_text
        wb.save(output_path)

    # =========================================================================
    # PDF PROCESSING
    # =========================================================================

    async def process_pdf_to_docx(self, input_path: str, output_path: str):
        """
        Converts PDF to DOCX and performs a specific cleanup to remove 
        duplicated Serial Numbers (S.No) often created by pdf2docx table detection.
        """
        def _convert_and_clean():
            # 1. Convert PDF to DOCX
            cv = Converter(input_path)
            settings = {
                "parse_active": True,
                "connected_text": True,
                "detect_vertical_lines": True,
                "detect_horizontal_lines": True,
                "float_layout": False
            }
            cv.convert(output_path, start=0, end=None, **settings)
            cv.close()

            # 2. Cleanup Artifacts (S.No Duplication Fix)
            # We open the newly created DOCX and strip duplicate numbers from the start of Column 2
            try:
                doc = Document(output_path)
                modified = False
                
                for table in doc.tables:
                    for row in table.rows:
                        # Ensure row has at least 2 cells (S.No and Content)
                        if len(row.cells) < 2:
                            continue
                        
                        s_no = row.cells[0].text.strip()
                        content_cell = row.cells[1]
                        content_text = content_cell.text.strip()

                        # Check if Column 1 is a number and Column 2 starts with that number
                        if s_no.isdigit() and content_text.startswith(s_no):
                            # Remove the number and any following separators (dot, space, parenthesis)
                            # Regex matches: Start of string -> The S.No -> Optional [. ) - space]
                            pattern = f"^{re.escape(s_no)}[\.\)\-\s]*"
                            cleaned_text = re.sub(pattern, "", content_text, count=1)
                            
                            # Only apply if we actually changed something
                            if cleaned_text != content_text:
                                content_cell.text = cleaned_text
                                modified = True
                
                if modified:
                    doc.save(output_path)
                    
            except Exception as e:
                print(f"⚠️ Warning: Post-conversion PDF cleanup encountered an error: {e}")
                # We proceed even if cleanup fails, as the file still exists.

        await asyncio.to_thread(_convert_and_clean)
        return output_path