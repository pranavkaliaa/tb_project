import os
import asyncio
from typing import List, Any, Callable, Dict, Optional
from docx import Document
from docx.enum.text import WD_BREAK
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
from openpyxl import load_workbook
from openpyxl.styles import Alignment
from copy import copy
from pdf2docx import Converter
import re
import subprocess
import shutil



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
    
    def is_rtl_language(self, lang_code: str) -> bool:
        """
        Checks if the language code requires Right-to-Left formatting.
        Supports both new ISO codes (ar, he) and legacy NLLB codes (_Arab).
        """
        # ISO codes for RTL languages supported by MADLAD
        rtl_iso_codes = {
            'ar',  # Arabic
            'he',  # Hebrew
            'ur',  # Urdu
            'fa',  # Persian
            'prs', # Dari
            'ps',  # Pashto
            'sd',  # Sindhi
            'ug',  # Uyghur
            'yi',  # Yiddish
            'dv',  # Dhivehi
            'ckb', # Central Kurdish (Sorani)
            'ks'   # Kashmiri
        }
        
        return (lang_code in rtl_iso_codes) or lang_code.endswith("_Arab") or lang_code.endswith("_Hebr")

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
                
            await asyncio.to_thread(self._apply_docx_formatting_and_save, doc_obj, text_map, translated_flat_list, output_path,target_lang_code)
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

    def _apply_docx_formatting_and_save(self, doc, text_map, translated_texts, output_path,target_lang_code="eng_Latn"):
        """
        Reconstructs the paragraphs and RESTORES PAGE BREAKS.
        """
        is_rtl = self.is_rtl_language(target_lang_code)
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
            self._set_paragraph_text_preserving_style(paragraph, combined_text,is_rtl)
            
            # --- RESTORE PAGE BREAKS ---
            # 1. Restore Paragraph Property
            if has_para_break:
                paragraph.paragraph_format.page_break_before = True
            
            # 2. Restore Hard Break (append to the last run)
            if has_run_break:
                if paragraph.runs:
                    paragraph.runs[-1].add_break(WD_BREAK.PAGE)

        doc.save(output_path)

    def _set_paragraph_text_preserving_style(self, paragraph, new_text,is_rtl=False):
        """
        Captures style, clears paragraph, and re-applies text with explicit Format Breaks.
        """
        original_alignment = paragraph.alignment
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
            if is_rtl:
            # Force Bidi setting on the paragraph (Text Direction)
                pPr = p.get_or_add_pPr()
                pPr.set(qn('w:bidi'), '1')

                # --- INTELLIGENT ALIGNMENT FLIPPING ---
                # Instead of forcing everything to RIGHT, we mirror the layout:
                if original_alignment == WD_ALIGN_PARAGRAPH.CENTER:
                    paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
                elif original_alignment == WD_ALIGN_PARAGRAPH.RIGHT:
                    paragraph.alignment = WD_ALIGN_PARAGRAPH.LEFT
                elif original_alignment == WD_ALIGN_PARAGRAPH.JUSTIFY:
                    paragraph.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
                else:
                    # Default/Left becomes Right for proper RTL reading flow
                    paragraph.alignment = WD_ALIGN_PARAGRAPH.RIGHT

                if paragraph.paragraph_format:
                    paragraph.paragraph_format.left_indent = None
                    paragraph.paragraph_format.right_indent = None
                    paragraph.paragraph_format.first_line_indent = None
                    # Clear fixed tab stops which also break RTL flow
                    paragraph.paragraph_format.tab_stops.clear_all()
                

        # 3. Add new text with Newline handling
        lines = new_text.split('\n')
        total_lines = len(lines)


        for i, line in enumerate(lines):
            new_run = paragraph.add_run(line)
            if is_rtl:
                # 1. Force a font that definitely supports Arabic script (Arial is safe on most OS)
                new_run.font.name = 'Arial' 
                
                # 2. Set RTL flag on the Run
                rPr = new_run._r.get_or_add_rPr()
                rPr.set(qn('w:rtl'), '1')
                
                # 3. Set Language to trigger Shaping Engine (HarfBuzz)
                # 'ar-SA' is a safe fallback for all Arabic-script languages (Urdu, Pashto, Persian)
                lang = OxmlElement('w:lang')
                lang.set(qn('w:val'), 'ar-SA') 
                lang.set(qn('w:bidi'), 'ar-SA')
                rPr.append(lang)
            else:
                # Apply original font for non-RTL
                if style_data['font_name']: 
                    new_run.font.name = style_data['font_name']
            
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
        """
        Translates Excel files including cell content AND sheet names.
        """
        # Step 1: Extraction
        extraction_data = await asyncio.to_thread(self._extract_xlsx_data, input_path)
        
        wb_obj = extraction_data['wb']
        cells = extraction_data['cells']
        cell_texts = extraction_data['cell_texts']
        sheet_titles = extraction_data['sheet_titles']
        
        # Combine requests (Sheet Names + Cell Texts)
        all_texts_to_translate = sheet_titles + cell_texts
        
        translated_all = []
        
        if all_texts_to_translate:
            total_items = len(all_texts_to_translate)
            batch_size = 50 
            total_batches = (total_items + batch_size - 1) // batch_size

            for i in range(0, total_items, batch_size):
                current_batch_num = (i // batch_size) + 1
                batch = all_texts_to_translate[i : i + batch_size]

                if status_callback:
                    progress = min(100, int((i / total_items) * 100))
                    await status_callback({
                        "type": "progress",
                        "message": f"Translating Excel: Batch {current_batch_num}/{total_batches}...",
                        "value": progress/100
                    })
                
                batch_results = await self.translate_texts(batch, source_lang_code, target_lang_code)
                translated_all.extend(batch_results)
            
            # Step 2: Separate back into Sheet Titles and Cell Texts
            num_sheets = len(sheet_titles)
            translated_sheet_titles = translated_all[:num_sheets]
            translated_cell_texts = translated_all[num_sheets:]

            if status_callback:
                await status_callback({"type": "status", "message": "Writing data, updating names, and adjusting row heights..."})
            
            # Step 3: Apply changes
            await asyncio.to_thread(
                self._apply_xlsx_and_save, 
                wb_obj, 
                cells, 
                translated_cell_texts, 
                translated_sheet_titles, 
                output_path,
                target_lang_code
            )
        else:
            await asyncio.to_thread(wb_obj.save, output_path)
        
        return output_path

    def _extract_xlsx_data(self, input_path):
        """
        Extracts translateable text from XLSX.
        UPDATED: Now includes numbers and list markers so they appear in the output.
        """
        wb = load_workbook(input_path)
        
        # 1. Extract Sheet Names
        sheet_titles = [sheet.title for sheet in wb.worksheets]
        
        # 2. Extract Cells
        text_cells = []
        cell_texts = []

        for sheet in wb.worksheets:
            for row in sheet.iter_rows():
                for cell in row:
                    val = cell.value
                    if val is None:
                        continue
                    
                    text = str(val).strip()
                    if not text:
                        continue
                        
                    # --- IGNORE LOGIC ---
                    # 1. Formulas
                    if text.startswith("="):
                        continue
                    
                    # --- UPDATE: Filters commented out to ensure data is written ---
                    # 2. Pure Numbers (e.g., "10", "10.5", "-5")
                    # if re.match(r'^-?\d+(\.\d+)?$', text):
                    #    continue

                    # 3. List Markers / Single Chars / Bullets
                    # if re.match(r'^([a-zA-Z0-9]+)[\.\)]?$', text) and len(text) < 5:
                    #    continue
                    # -------------------------------------------------------------
                    
                    text_cells.append(cell)
                    cell_texts.append(text)
                            
        return {
            'wb': wb, 
            'cells': text_cells, 
            'cell_texts': cell_texts,
            'sheet_titles': sheet_titles
        }

    def _apply_xlsx_and_save(self, wb, cells, translated_cell_texts, translated_sheet_titles, output_path,target_lang_code="eng_Latn"):
        """
        Smart Replica Logic:
        1. Preserves ORIGINAL formatting for numbers and short text (Replica mode).
        2. Adjusts alignment/wrapping ONLY for long translated text.
        3. Calculates row height ensuring no text is hidden.
        """
        from openpyxl.styles import Alignment
        from copy import copy
        import re

        is_rtl = self.is_rtl_language(target_lang_code)

        # 1. Update Sheet Names (Sanitized)
        invalid_chars = r'[:\\/?*\[\]]'
        for i, sheet in enumerate(wb.worksheets):
            if i < len(translated_sheet_titles):
                new_title = translated_sheet_titles[i]
                if new_title and new_title.strip():
                    clean_title = re.sub(invalid_chars, '', new_title)[:31]
                    if clean_title.strip():
                        try:
                            sheet.title = clean_title
                        except ValueError:
                            pass 

        # 2. Update Cells with Smart Formatting
        for cell, t_text in zip(cells, translated_cell_texts):
            if not t_text:
                continue
            
            # --- A. RESTORE VALUE (Maintain Data Types) ---
            # Using specific type casting ensures Excel treats numbers as numbers (fixing alignment/warnings)
            original_style_preserved = True
            
            if t_text.isdigit():
                cell.value = int(t_text)
            elif re.match(r'^-?\d+\.\d+$', t_text):
                try:
                    cell.value = float(t_text)
                except ValueError:
                    cell.value = t_text
            else:
                cell.value = t_text
                original_style_preserved = False # This is text, we might need to adjust wrapping

            # --- B. SHORT CONTENT (Numbers, Codes, Single Letters) ---
            # If it's a number or short text (< 15 chars), DO NOT TOUCH THE STYLE.
            # This guarantees it looks exactly like the source (Replica).
            if original_style_preserved or len(str(t_text)) < 15:
                continue 

            # --- C. LONG CONTENT (Paragraphs) ---
            # We ONLY modify alignment for long text to ensure it wraps.
            # We copy the existing alignment to preserve "Center" or "Right" if set.
            if cell.alignment:
                new_align = copy(cell.alignment)
                new_align.wrap_text = True
                # Only force top-align if it wasn't specified (prevents bottom-aligned headers from breaking)
                if not new_align.vertical: 
                    new_align.vertical = 'top'
                if is_rtl:
                    new_align.readingOrder = 2  # 2 = Right-to-Left in Excel
                    new_align.horizontal = 'right'
                cell.alignment = new_align
            else:
                if is_rtl:
                    cell.alignment = Alignment(wrap_text=True, vertical='top', readingOrder=2, horizontal='right')
                else: 
                    cell.alignment = Alignment(wrap_text=True, vertical='top')

            # --- D. ROW HEIGHT CALCULATION ---
            # Calculate height based on Visual Wrapping (Column Width) + Explicit Newlines
            sheet = cell.parent
            col_letter = cell.column_letter
            col_dim = sheet.column_dimensions[col_letter]
            
            # Get approximate width (default to 10 if standard)
            col_width = col_dim.width if col_dim.width else 10
            
            # Calculation: (Chars / (Width * Factor)) + Newlines
            # Factor 0.8 accounts for wider Hindi characters
            effective_width = max(col_width * 0.8, 1) 
            
            estimated_lines = int(len(str(t_text)) / effective_width) + 1
            explicit_newlines = str(t_text).count('\n') + 1
            
            total_lines = max(estimated_lines, explicit_newlines)
            
            # Standard height per line ~15. We use 18 for Hindi to prevent cutting off matras.
            required_height = total_lines * 18
            
            # Check current height
            current_height = sheet.row_dimensions[cell.row].height
            if current_height is None: 
                current_height = 15
            
            # Only GROW the row, never shrink it (to avoid hiding other cells in the same row)
            if required_height > current_height:
                # Cap at Excel's max height (409 points) to prevent errors
                final_height = min(required_height, 400)
                sheet.row_dimensions[cell.row].height = final_height

        wb.save(output_path)

    # =========================================================================
    # PDF PROCESSING
    # =========================================================================

    async def process_pdf_to_docx(self, input_path: str, output_path: str):
        """
        Converts PDF to DOCX using pdf2docx and cleans up common artifacts.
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
            # Convert specifically to the output path
            cv.convert(output_path, start=0, end=None, **settings)
            cv.close()

            # 2. Cleanup Artifacts (Optional S.No Duplication Fix)
            # This handles cases where pdf2docx accidentally duplicates numbered lists
            try:
                doc = Document(output_path)
                modified = False
                
                for table in doc.tables:
                    for row in table.rows:
                        if len(row.cells) < 2:
                            continue
                        
                        s_no = row.cells[0].text.strip()
                        content_cell = row.cells[1]
                        content_text = content_cell.text.strip()

                        # Logic: If col 1 is "1" and col 2 is "1. Introduction", remove the "1."
                        if s_no.isdigit() and content_text.startswith(s_no):
                            pattern = f"^{re.escape(s_no)}[\.\)\-\s]*"
                            cleaned_text = re.sub(pattern, "", content_text, count=1)
                            
                            if cleaned_text != content_text:
                                content_cell.text = cleaned_text
                                modified = True
                
                if modified:
                    doc.save(output_path)
                    
            except Exception as e:
                print(f"⚠️ Warning: Post-conversion PDF cleanup encountered an error: {e}")

        # Run the synchronous conversion in a thread to keep the server responsive
        await asyncio.to_thread(_convert_and_clean)
        return output_path
   
   
    async def convert_docx_to_pdf(self, docx_path: str, output_pdf_path: str):
        """
        Converts a DOCX file to PDF using LibreOffice (Headless) on Windows.
        """
        def _run_conversion():
            # 1. Resolve to Absolute Paths (Crucial for Windows)
            abs_docx_path = os.path.abspath(docx_path)
            abs_output_pdf_path = os.path.abspath(output_pdf_path)
            output_dir = os.path.dirname(abs_output_pdf_path)

            # 2. Find LibreOffice
            possible_paths = [
                r"C:\Program Files\LibreOffice\program\soffice.exe",
                r"C:\Program Files (x86)\LibreOffice\program\soffice.exe",
            ]
            soffice_path = "soffice"
            if not shutil.which(soffice_path):
                for path in possible_paths:
                    if os.path.exists(path):
                        soffice_path = path
                        break

            # 3. Construct Command
            cmd = [
                soffice_path,
                "--headless",
                "--convert-to", "pdf",
                "--outdir", output_dir,
                abs_docx_path  # Use absolute path
            ]

            try:
                # print(f"DEBUG: Running command: {cmd}") # Uncomment to debug
                subprocess.run(cmd, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)

                # 4. Handle Output Renaming
                # LibreOffice creates [filename].pdf in the outdir.
                # We need to find it and rename it to our target path (which includes UUIDs)
                
                # Get the base filename without extension
                base_name = os.path.splitext(os.path.basename(abs_docx_path))[0]
                created_pdf_path = os.path.join(output_dir, base_name + ".pdf")

                if os.path.exists(created_pdf_path):
                    # If target name is different from generated name, rename/overwrite
                    if created_pdf_path.lower() != abs_output_pdf_path.lower():
                        if os.path.exists(abs_output_pdf_path):
                            os.remove(abs_output_pdf_path)
                        os.rename(created_pdf_path, abs_output_pdf_path)
                else:
                    raise RuntimeError(f"LibreOffice finished but {created_pdf_path} was not created.")

            except subprocess.CalledProcessError as e:
                print(f"❌ LibreOffice conversion failed: {e.stderr.decode(errors='ignore')}")
                raise RuntimeError("LibreOffice conversion command failed.")
            except Exception as e:
                print(f"❌ PDF Error: {e}")
                raise

        await asyncio.to_thread(_run_conversion)
        return output_pdf_path
    
    