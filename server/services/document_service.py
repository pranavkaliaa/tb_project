import os
import asyncio
from typing import List, Any, Callable, Dict
from docx import Document
from openpyxl import load_workbook
from pdf2docx import Converter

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

    async def process_docx_async_safe(self, input_path: str, output_path: str, source_lang_code: str, target_lang_code: str):
        """
        Safe async wrapper that:
        1. Extracts text from DOCX (runs in thread).
        2. Translates text (runs in async event loop).
        3. Applies translation and saves DOCX (runs in thread).
        """
        
        # Step 1: Extraction (Sync wrapper)
        extraction_data = await asyncio.to_thread(self._extract_docx_data, input_path)
        text_containers = extraction_data['containers']
        texts = extraction_data['texts']
        doc_obj = extraction_data['doc']

        # Step 2: Translation (Async)
        if texts:
            # Call the callback provided by the main handler
            translated_texts = await self.translate_texts(texts, source_lang_code, target_lang_code)
            
            # Step 3: Replacement & Save (Sync wrapper)
            await asyncio.to_thread(self._apply_docx_and_save, doc_obj, text_containers, translated_texts, output_path)
        else:
            # Just save extraction if nothing to translate
            await asyncio.to_thread(doc_obj.save, output_path)

        return output_path

    def _extract_docx_data(self, input_path):
        """Internal sync method to extract text containers from DOCX."""
        doc = Document(input_path)
        text_containers = []
        texts_to_translate = []

        def collect(paragraph):
            text = paragraph.text.strip()
            # Filter: must contain at least one letter to be worth translating
            if text and any(c.isalpha() for c in text):
                text_containers.append(paragraph)
                texts_to_translate.append(text)

        # 1. Main Paragraphs
        for paragraph in doc.paragraphs:
            collect(paragraph)
            
        # 2. Tables
        for table in doc.tables:
            for row in table.rows:
                for cell in row.cells:
                    for paragraph in cell.paragraphs:
                        collect(paragraph)
                        
        return {'doc': doc, 'containers': text_containers, 'texts': texts_to_translate}

    def _apply_docx_and_save(self, doc, containers, translated_texts, output_path):
        """Internal sync method to apply text and save DOCX."""
        for container, t_text in zip(containers, translated_texts):
            # Assigning to .text replaces the content while generally keeping paragraph style
            container.text = t_text
        doc.save(output_path)

    # =========================================================================
    # XLSX PROCESSING
    # =========================================================================

    async def process_xlsx_async_safe(self, input_path: str, output_path: str, source_lang_code: str, target_lang_code: str):
        """
        Safe async wrapper for XLSX that preserves formulas and cell styles.
        """
        # Step 1: Extraction
        extraction_data = await asyncio.to_thread(self._extract_xlsx_data, input_path)
        cells = extraction_data['cells']
        texts = extraction_data['texts']
        wb_obj = extraction_data['wb']

        # Step 2: Translation
        if texts:
            translated_texts = await self.translate_texts(texts, source_lang_code, target_lang_code)
            # Step 3: Replacement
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
                    # Check if cell is string and not a formula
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
        """Converts PDF to DOCX using pdf2docx."""
        def _convert():
            cv = Converter(input_path)
            cv.convert(output_path, start=0, end=None)
            cv.close()
        
        await asyncio.to_thread(_convert)
        return output_path