from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
import os

os.makedirs("sample_documents", exist_ok=True)
styles = getSampleStyleSheet()

# 1. Marksheet Sample
def create_marksheet():
    doc = SimpleDocTemplate("sample_documents/marksheet_aarav_sharma.pdf", pagesize=letter, leftMargin=36, rightMargin=36, topMargin=36, bottomMargin=36)
    story = []
    
    title_style = ParagraphStyle(
        'HeaderTitle',
        parent=styles['Heading1'],
        alignment=1,
        fontSize=16,
        leading=20,
        textColor=colors.HexColor("#1e3a8a"),
        fontName='Helvetica-Bold'
    )
    story.append(Paragraph("CENTRAL BOARD OF SECONDARY EDUCATION", title_style))
    story.append(Paragraph("MARKS STATEMENT - SENIOR SCHOOL CERTIFICATE EXAMINATION 2023", ParagraphStyle('Sub', parent=styles['Normal'], alignment=1, fontSize=11, leading=15, fontName='Helvetica-Bold')))
    story.append(Spacer(1, 15))
    
    details_data = [
        [Paragraph("<b>Roll No:</b> 12654321", styles['Normal']), Paragraph("<b>Year of Passing:</b> 2023", styles['Normal'])],
        [Paragraph("<b>Candidate Name:</b> AARAV SHARMA", styles['Normal']), Paragraph("<b>Institution:</b> Delhi Public School", styles['Normal'])],
        [Paragraph("<b>Mother's Name:</b> SUNITA SHARMA", styles['Normal']), Paragraph("<b>Father's Name:</b> RAJESH SHARMA", styles['Normal'])],
    ]
    t_details = Table(details_data, colWidths=[270, 270])
    story.append(t_details)
    story.append(Spacer(1, 15))
    
    marks_data = [
        ["Sub Code", "Subject Name", "Max Marks", "Marks Obtained", "Grade"],
        ["301", "ENGLISH CORE", "100", "92", "A1"],
        ["041", "MATHEMATICS", "100", "95", "A1"],
        ["042", "PHYSICS", "100", "88", "A2"],
        ["043", "CHEMISTRY", "100", "85", "A2"],
        ["083", "COMPUTER SCIENCE", "100", "90", "A1"],
    ]
    t_marks = Table(marks_data, colWidths=[65, 215, 80, 100, 80])
    t_marks.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), colors.HexColor("#e2e8f0")),
        ('GRID', (0,0), (-1,-1), 1, colors.HexColor("#94a3b8")),
        ('FONTNAME', (0,0), (-1,0), 'Helvetica-Bold'),
        ('ALIGN', (2,0), (-1,-1), 'CENTER'),
        ('BOTTOMPADDING', (0,0), (-1,-1), 6),
        ('TOPPADDING', (0,0), (-1,-1), 6),
    ]))
    story.append(t_marks)
    story.append(Spacer(1, 15))
    
    summary_data = [
        [Paragraph("<b>Total Marks Obtained:</b> 450", styles['Normal']), Paragraph("<b>Maximum Marks:</b> 500", styles['Normal'])],
        [Paragraph("<b>Percentage:</b> 90.00%", styles['Normal']), Paragraph("<b>Result / Division:</b> PASS IN FIRST DIVISION", styles['Normal'])],
    ]
    t_summary = Table(summary_data, colWidths=[270, 270])
    t_summary.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), colors.HexColor("#f8fafc")),
        ('BOX', (0,0), (-1,-1), 1, colors.HexColor("#cbd5e1")),
        ('PADDING', (0,0), (-1,-1), 8),
    ]))
    story.append(t_summary)
    doc.build(story)
    print("Created marksheet_aarav_sharma.pdf")

# 2. Income Certificate Sample
def create_income():
    doc = SimpleDocTemplate("sample_documents/income_certificate_arun_patel.pdf", pagesize=letter, leftMargin=36, rightMargin=36, topMargin=36, bottomMargin=36)
    story = []
    
    title_style = ParagraphStyle(
        'HeaderTitle',
        parent=styles['Heading1'],
        alignment=1,
        fontSize=15,
        leading=18,
        textColor=colors.HexColor("#065f46"),
        fontName='Helvetica-Bold'
    )
    story.append(Paragraph("GOVERNMENT OF UTTAR PRADESH", title_style))
    story.append(Paragraph("OFFICE OF THE TAHSILDAR - REVENUE DEPARTMENT", ParagraphStyle('Sub', parent=styles['Normal'], alignment=1, fontSize=11, leading=14, fontName='Helvetica-Bold')))
    story.append(Paragraph("INCOME CERTIFICATE", ParagraphStyle('Sub2', parent=styles['Normal'], alignment=1, fontSize=13, leading=16, fontName='Helvetica-Bold', textColor=colors.HexColor("#047857"))))
    story.append(Spacer(1, 20))
    
    cert_text = """
    Certificate No: UP/2023/INC/9876543<br/><br/>
    This is to certify that Shri <b>ARUN PATEL</b>, Son of Shri <b>DINESH PATEL</b>, 
    Resident of Village Rampur, Tehsil Sadar, District Lucknow, Uttar Pradesh.<br/><br/>
    According to inquiry and verification of records, the declared <b>Annual Family Income: Rs. 1,20,000/-</b> 
    (Rupees One Lakh Twenty Thousand Only) from all sources.<br/><br/>
    <b>Issuing Authority:</b> Tahsildar, Sadar Lucknow<br/>
    <b>Date of Issue:</b> 15/06/2023<br/>
    <b>Validity Period:</b> Valid for Financial Year 2023-2024
    """
    story.append(Paragraph(cert_text, ParagraphStyle('Body', parent=styles['Normal'], fontSize=11, leading=18)))
    doc.build(story)
    print("Created income_certificate_arun_patel.pdf")

# 3. Aadhaar / Identity Sample
def create_identity():
    doc = SimpleDocTemplate("sample_documents/identity_aadhaar_priya_sundaram.pdf", pagesize=letter, leftMargin=36, rightMargin=36, topMargin=36, bottomMargin=36)
    story = []
    
    title_style = ParagraphStyle(
        'HeaderTitle',
        parent=styles['Heading1'],
        alignment=1,
        fontSize=14,
        leading=18,
        textColor=colors.HexColor("#991b1b"),
        fontName='Helvetica-Bold'
    )
    story.append(Paragraph("GOVERNMENT OF INDIA", title_style))
    story.append(Paragraph("UNIQUE IDENTIFICATION AUTHORITY OF INDIA", ParagraphStyle('Sub', parent=styles['Normal'], alignment=1, fontSize=10, leading=14, fontName='Helvetica-Bold')))
    story.append(Spacer(1, 25))
    
    info_text = """
    <b>Candidate Name:</b> PRIYA SUNDARAM<br/><br/>
    <b>Date of Birth:</b> 24/11/2002<br/><br/>
    <b>Gender:</b> FEMALE<br/><br/>
    <b>Address:</b> 42 Palm Avenue, Anna Nagar, Chennai, Tamil Nadu 600040<br/><br/>
    <b>Identity Number:</b> 9876 5432 1098
    """
    story.append(Paragraph(info_text, ParagraphStyle('Body', parent=styles['Normal'], fontSize=12, leading=20)))
    doc.build(story)
    print("Created identity_aadhaar_priya_sundaram.pdf")

# 4. Discrepancy Marksheet Sample
def create_discrepancy_marksheet():
    doc = SimpleDocTemplate("sample_documents/marksheet_with_discrepancy.pdf", pagesize=letter, leftMargin=36, rightMargin=36, topMargin=36, bottomMargin=36)
    story = []
    
    title_style = ParagraphStyle(
        'HeaderTitle',
        parent=styles['Heading1'],
        alignment=1,
        fontSize=16,
        leading=20,
        textColor=colors.HexColor("#1e3a8a"),
        fontName='Helvetica-Bold'
    )
    story.append(Paragraph("CENTRAL BOARD OF SECONDARY EDUCATION", title_style))
    story.append(Paragraph("SENIOR SCHOOL CERTIFICATE EXAMINATION 2023", ParagraphStyle('Sub', parent=styles['Normal'], alignment=1, fontSize=11, leading=15, fontName='Helvetica-Bold')))
    story.append(Spacer(1, 15))
    
    details_data = [
        [Paragraph("<b>Roll No:</b> 88776655", styles['Normal']), Paragraph("<b>Passing Year:</b> 2023", styles['Normal'])],
        [Paragraph("<b>Candidate Name:</b> ROHAN VERMA", styles['Normal']), Paragraph("<b>Institution:</b> St. Xavier High School", styles['Normal'])],
    ]
    t_details = Table(details_data, colWidths=[270, 270])
    story.append(t_details)
    story.append(Spacer(1, 20))
    
    # Notice: Total Marks is 400 out of 500 (80%), but printed percentage states 92.50%
    summary_data = [
        [Paragraph("<b>Total Marks Obtained:</b> 400", styles['Normal']), Paragraph("<b>Maximum Marks:</b> 500", styles['Normal'])],
        [Paragraph("<b>Percentage:</b> 92.50%", styles['Normal']), Paragraph("<b>Result / Division:</b> First Division", styles['Normal'])],
    ]
    t_summary = Table(summary_data, colWidths=[270, 270])
    t_summary.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), colors.HexColor("#fff1f2")),
        ('BOX', (0,0), (-1,-1), 1, colors.HexColor("#fecdd3")),
        ('PADDING', (0,0), (-1,-1), 8),
    ]))
    story.append(t_summary)
    doc.build(story)
    print("Created marksheet_with_discrepancy.pdf")

if __name__ == '__main__':
    create_marksheet()
    create_income()
    create_identity()
    create_discrepancy_marksheet()
