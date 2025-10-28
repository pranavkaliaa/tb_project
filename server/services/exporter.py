import pandas as pd
from typing import Dict
import io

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