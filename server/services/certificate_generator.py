# certificate_generator.py

import base64
import os
from weasyprint import HTML
from jinja2 import Environment, FileSystemLoader

def file_to_base64_data_uri(file_path):
    """Converts a local image file to a base64 data URI string."""
    try:
        with open(file_path, "rb") as image_file:
            encoded_string = base64.b64encode(image_file.read()).decode()
        
        ext = os.path.splitext(file_path)[1].lower()
        mime_types = {'.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg'}
        mime_type = mime_types.get(ext, 'image/png')
        
        return f"data:{mime_type};base64,{encoded_string}"
    except FileNotFoundError:
        print(f"Warning: File not found at {file_path}. Cannot embed.")
        return None

def generate_certificate_with_weasyprint(
    taker_name: str, 
    quiz_name: str, 
    completion_date: str,
    signature_path: str = None,
    logo_path: str = None,
    certificate_name: str = "Unnamed",
    designation: str = "NA",
    # --- ADDED: New parameters for QR code and ID ---
    qr_code_url: str = None,
    certificate_id: str = None
) -> bytes:
    """
    Generates a certificate by rendering an HTML template with WeasyPrint.
    """
    script_dir = os.path.dirname(__file__)
    env = Environment(loader=FileSystemLoader(script_dir))
    template = env.get_template("certificate_template.html")

    background_image_path = os.path.join(script_dir, 'templates', 'unnamed.png')
    signature =  os.path.join(script_dir, 'templates', 'sign.png')

    template_data = {
        "taker_name": taker_name,
        "quiz_name": quiz_name,
        "completion_date": completion_date,
        "certificate_name": certificate_name,
        "designation": designation,
        "signature_image_base64": None,
        "logo_image_base64": None,
        "template_background_base64": file_to_base64_data_uri(background_image_path),
        "signature": file_to_base64_data_uri(signature),
        # --- ADDED: Pass new data to the template ---
        "qr_code_url": qr_code_url,
        "certificate_id": certificate_id
    }

    if signature_path and os.path.exists(signature_path):
        template_data["signature_image_base64"] = file_to_base64_data_uri(signature_path)

    if logo_path and os.path.exists(logo_path):
        template_data["logo_image_base64"] = file_to_base64_data_uri(logo_path)

    rendered_html = template.render(template_data)
    pdf_bytes = HTML(string=rendered_html).write_pdf()

    return pdf_bytes