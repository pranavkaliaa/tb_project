import pandas as pd
from typing import Dict
import io

#quiz imports 
from openpyxl.styles import Font, Alignment
from openpyxl import Workbook
import textwrap
from fpdf import FPDF



#quiz excel generator

def generate_pdf(quiz_data: dict) -> bytes:
    pdf = FPDF()
    pdf.add_font('NotoSans', '', 'services/NotoSans-Regular.ttf', uni=True)
    pdf.add_font('NotoSans', 'B', 'services/NotoSans-Bold.ttf', uni=True)
    pdf.add_page()
    pdf.set_font('NotoSans', 'B', 16)
    pdf.cell(0, 10, 'Generated Quiz', 0, 1, 'C')
    pdf.ln(10)

    # Questions section
    pdf.set_font('NotoSans', 'B', 14)
    pdf.cell(0, 10, 'Questions', 0, 1)
    pdf.ln(5)

    # Calculate available width for text wrapping
    page_width = pdf.w - 2 * pdf.l_margin
    question_text_width = page_width - 10 # Some padding

    for i, question in enumerate(quiz_data['questions'], 1):
        pdf.set_font('NotoSans', 'B', 12)
        
        # Text wrapping for question text
        question_lines = textwrap.wrap(f'Q{i}. {question["question"]}', width=int(question_text_width / (pdf.font_size * 0.6)))
        for line in question_lines:
            pdf.cell(0, 8, line, 0, 1)
        
        pdf.set_font('NotoSans', '', 10)
        pdf.cell(0, 6, f'Type: {question["type"].replace("_", " ").title()}', 0, 1)

        # Handle options for multiple_choice and checkboxes
        if question.get('options'):
            for j, option in enumerate(question['options']):
                option_lines = textwrap.wrap(f'  {chr(65+j)}. {option}', width=int(question_text_width / (pdf.font_size * 0.6)))
                for line in option_lines:
                    pdf.cell(0, 6, line, 0, 1)
        elif question.get('type') == 'true_false': # Explicitly display True/False options
            pdf.cell(0, 6, '  A. True', 0, 1)
            pdf.cell(0, 6, '  B. False', 0, 1)

        # Handle matching questions: Display jumbled left and right columns
        if question.get('leftColumn') and question.get('rightColumn'):
            pdf.cell(0, 6, '  Match the following:', 0, 1)
            
            col_width = (page_width / 2) - 10
            
            pdf.set_font('NotoSans', 'B', 10)
            pdf.cell(col_width, 6, "Left Column", 0, 0)
            pdf.cell(col_width, 6, "Right Column", 0, 1)
            pdf.set_font('NotoSans', '', 10)
            
            num_items = max(len(question['leftColumn']), len(question['rightColumn']))
            
            for k in range(num_items):
                left_item = question['leftColumn'][k] if k < len(question['leftColumn']) else ""
                right_item = question['rightColumn'][k] if k < len(question['rightColumn']) else ""
                
                left_lines = textwrap.wrap(left_item, width=int(col_width / (pdf.font_size * 0.6)))
                right_lines = textwrap.wrap(right_item, width=int(col_width / (pdf.font_size * 0.6)))
                
                max_lines_in_pair = max(len(left_lines), len(right_lines))
                
                for line_idx in range(max_lines_in_pair):
                    left_part = left_lines[line_idx] if line_idx < len(left_lines) else ""
                    right_part = right_lines[line_idx] if line_idx < len(right_lines) else ""
                    
                    current_x = pdf.get_x()
                    pdf.cell(col_width, 6, left_part, 0, 0)
                    pdf.set_x(current_x + col_width)
                    pdf.cell(col_width, 6, right_part, 0, 1)
                    pdf.set_font('NotoSans', '', 10)
        pdf.ln(5)

    # Answer key section
    pdf.add_page()
    pdf.set_font('NotoSans', 'B', 14)
    pdf.cell(0, 10, 'Answer Key', 0, 1)
    pdf.ln(5)

    for i, question in enumerate(quiz_data['questions'], 1):
        pdf.set_font('NotoSans', 'B', 12)
        pdf.cell(0, 8, f'Q{i}. Answer:', 0, 1)
        pdf.set_font('NotoSans', '', 10)

        answer_text = "  Open-ended question" # Default for open_ended or missing answer
        
        if question.get('type') == 'open_ended':
            answer_text = '  Open-ended question'
        elif question.get('correctAnswer') is not None:
            answer = question['correctAnswer']
            if question.get('type') == 'multiple_choice' and isinstance(answer, str):
                if question.get('options'):
                    try:
                        idx = question['options'].index(answer)
                        answer_text = f'  {chr(65 + idx)}' # Only option label
                    except ValueError:
                        answer_text = f'  {answer} (Option label not found)' # Fallback if text not found in options
                else:
                    answer_text = f'  {answer}'
            elif question.get('type') == 'true_false' and isinstance(answer, str):
                if answer.lower() == 'true':
                    answer_text = '  A. True'
                elif answer.lower() == 'false':
                    answer_text = '  B. False'
                else:
                    answer_text = f'  {answer}'
            elif question.get('type') == 'checkboxes' and isinstance(answer, list):
                if question.get('options'):
                    labels = []
                    for correct_opt_text in answer:
                        try:
                            idx = question['options'].index(correct_opt_text)
                            labels.append(chr(65 + idx))
                        except ValueError:
                            labels.append(correct_opt_text)
                    answer_text = f'  {", ".join(labels)}' # Join labels like A, C
                else:
                    answer_text = f'  {", ".join(str(a) for a in answer)}'
            elif question.get('type') == 'matching' and isinstance(answer, list):
                matching_pairs_str = [f"{pair['left']} -> {pair['right']}" for pair in answer]
                answer_text = f'  {"; ".join(matching_pairs_str)}'
            else: # Fallback for other types or unexpected structures
                answer_text = f'  {str(answer)}'

        # Text wrapping for answer text
        answer_lines = textwrap.wrap(answer_text, width=int(question_text_width / (pdf.font_size * 0.6)))
        for line in answer_lines:
            pdf.cell(0, 6, line, 0, 1)
        
        pdf.ln(3)

    buffer = io.BytesIO()
    pdf.output(buffer)
    return buffer.getvalue()

def generate_excel(quiz_data: dict) -> bytes:
    wb = Workbook()

    # Questions sheet
    ws_questions = wb.active
    ws_questions.title = "Questions"
    headers = ['Question #', 'Type', 'Question Text', 'Options/Left Column', 'Right Column']
    for col, header in enumerate(headers, 1):
        cell = ws_questions.cell(row=1, column=col, value=header)
        cell.font = Font(bold=True)
        cell.alignment = Alignment(horizontal='center')

    for i, question in enumerate(quiz_data['questions'], 1):
        ws_questions.cell(row=i+1, column=1, value=f'Q{i}')
        ws_questions.cell(row=i+1, column=2, value=question['type'].replace('_', ' ').title())
        ws_questions.cell(row=i+1, column=3, value=question['question'])

        options_text = ''
        right_col_text = ''
        
        if question.get('options'):
            options_text = ' | '.join([f'{chr(65+j)}. {opt}' for j, opt in enumerate(question['options'])])
        elif question.get('type') == 'true_false':
            options_text = 'A. True | B. False'
        elif question.get('leftColumn') and question.get('rightColumn'):
            options_text = ' | '.join(question['leftColumn'])
            right_col_text = ' | '.join(question['rightColumn'])

        ws_questions.cell(row=i+1, column=4, value=options_text)
        ws_questions.cell(row=i+1, column=5, value=right_col_text)

    # Answer Key sheet
    ws_answers = wb.create_sheet("Answer Key")
    answer_headers = ['Question #', 'Question Text', 'Question Type', 'Correct Answer(s)', 'Explanation']
    for col, header in enumerate(answer_headers, 1):
        cell = ws_answers.cell(row=1, column=col, value=header)
        cell.font = Font(bold=True)
        cell.alignment = Alignment(horizontal='center')

    for i, question in enumerate(quiz_data['questions'], 1):
        ws_answers.cell(row=i+1, column=1, value=f'Q{i}')
        ws_answers.cell(row=i+1, column=2, value=question['question'])
        ws_answers.cell(row=i+1, column=3, value=question['type'].replace('_', ' ').title())

        answer_text = 'Open-ended question - no fixed answer'
        
        if question.get('type') == 'open_ended':
            answer_text = 'Open-ended question - no fixed answer'
        elif question.get('correctAnswer') is not None:
            answer = question['correctAnswer']
            if question.get('type') == 'multiple_choice' and isinstance(answer, str):
                if question.get('options'):
                    try:
                        idx = question['options'].index(answer)
                        answer_text = f'{chr(65 + idx)}'
                    except ValueError:
                        answer_text = f'{answer} (Option label not found)'
                else:
                    answer_text = f'{answer}'
            elif question.get('type') == 'true_false' and isinstance(answer, str):
                if answer.lower() == 'true':
                    answer_text = 'A. True'
                elif answer.lower() == 'false':
                    answer_text = 'B. False'
                else:
                    answer_text = f'{answer}'
            elif question.get('type') == 'checkboxes' and isinstance(answer, list):
                if question.get('options'):
                    labels = []
                    for correct_opt_text in answer:
                        try:
                            idx = question['options'].index(correct_opt_text)
                            labels.append(chr(65 + idx))
                        except ValueError:
                            labels.append(correct_opt_text)
                    answer_text = f'{", ".join(labels)}'
                else:
                    answer_text = f'{", ".join(str(a) for a in answer)}'
            elif question.get('type') == 'matching' and isinstance(answer, list):
                matching_pairs_str = [f"{pair['left']} -> {pair['right']}" for pair in answer]
                answer_text = ' | '.join(matching_pairs_str)
            else:
                answer_text = str(answer)

        ws_answers.cell(row=i+1, column=4, value=answer_text)
        explanation = question.get('explanation', 'No explanation provided')
        ws_answers.cell(row=i+1, column=5, value=explanation)

    for ws in [ws_questions, ws_answers]:
        for column_cells in ws.columns:
            max_length = 0
            column_letter = column_cells[0].column_letter
            for cell in column_cells:
                try:
                    if len(str(cell.value)) > max_length:
                        max_length = len(str(cell.value))
                except:
                    pass
            ws.column_dimensions[column_letter].width = min(max_length + 2, 50)

    buffer = io.BytesIO()
    wb.save(buffer)
    return buffer.getvalue()

def generate_excel_from_json(table_data: Dict) -> bytes:
    """
    Generates an in-memory Excel file from a dictionary containing headers and rows.
    
    Args:
        table_data: A dictionary with 'headers' (list) and 'rows' (list of lists).
        
    Returns:
        The bytes of the generated .xlsx file.
    """
    headers = table_data.get('headers', [])
    rows = table_data.get('rows', [])
    
    df = pd.DataFrame(rows, columns=headers)
    
    # Create an in-memory binary stream
    output_buffer = io.BytesIO()
    
    # Write the dataframe to the buffer as an Excel file
    with pd.ExcelWriter(output_buffer, engine='openpyxl') as writer:
        df.to_excel(writer, sheet_name='Sheet1', index=False)
    
    # Get the bytes from the buffer
    excel_bytes = output_buffer.getvalue()
    return excel_bytes