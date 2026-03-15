import React from 'react';
import { DeepDiveReport } from '../types';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, LabelList } from 'recharts';
import { Download, Building, TrendingUp, AlertTriangle, CheckCircle, FileText, BarChart2, ShieldAlert, Zap, Target, Activity, Users, Table, Link, ExternalLink, Database, Calendar, Tag, Percent, ArrowUpRight, FileDown } from 'lucide-react';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Document, Packer, Paragraph, ImageRun, TextRun, HeadingLevel, AlignmentType } from 'docx';

interface MemoViewProps {
  report: DeepDiveReport;
}

export const MemoView: React.FC<MemoViewProps> = ({ report }) => {
  const componentRef = React.useRef<HTMLDivElement>(null);

  const issuerName = report.instrumentDetails?.issuerName || "Report";

  const handleDownloadPdf = async () => {
    if (!componentRef.current) return;
    
    try {
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 15; 
      const contentWidth = pageWidth - (margin * 2);
      const maxContentHeight = pageHeight - (margin * 2);
      
      let currentY = margin;
      const sections = componentRef.current.querySelectorAll('.pdf-section');

      for (let i = 0; i < sections.length; i++) {
        const section = sections[i] as HTMLElement;
        
        const canvas = await html2canvas(section, { 
          scale: 2,
          backgroundColor: '#ffffff',
          useCORS: true,
          logging: false
        });
        
        const imgData = canvas.toDataURL('image/png');
        const imgWidth = canvas.width;
        const imgHeight = canvas.height;
        
        const ratio = contentWidth / imgWidth;
        const scaledHeight = imgHeight * ratio;

        // If it doesn't fit on the current page, and we aren't at the very top, add a new page
        if (currentY + scaledHeight > pageHeight - margin && currentY > margin) {
          pdf.addPage();
          currentY = margin;
        }

        // If the section itself is taller than a whole page, we must split it
        if (scaledHeight > maxContentHeight) {
          let heightLeft = scaledHeight;
          let sourcePosition = 0;

          while (heightLeft > 0) {
            const sliceHeight = Math.min(heightLeft, maxContentHeight);
            
            // Create a temporary canvas to extract the slice
            const sliceCanvas = document.createElement('canvas');
            sliceCanvas.width = imgWidth;
            sliceCanvas.height = sliceHeight / ratio;
            const ctx = sliceCanvas.getContext('2d');
            
            if (ctx) {
              ctx.drawImage(
                canvas, 
                0, sourcePosition, imgWidth, sliceCanvas.height, 
                0, 0, sliceCanvas.width, sliceCanvas.height
              );
              
              const sliceData = sliceCanvas.toDataURL('image/png');
              pdf.addImage(sliceData, 'PNG', margin, margin, contentWidth, sliceHeight);
            }
            
            heightLeft -= sliceHeight;
            sourcePosition += sliceCanvas.height;
            
            if (heightLeft > 0) {
              pdf.addPage();
              currentY = margin;
            } else {
              currentY = margin + sliceHeight + 10;
            }
          }
        } else {
          // Fits on the current page
          pdf.addImage(imgData, 'PNG', margin, currentY, contentWidth, scaledHeight);
          currentY += scaledHeight + 10;
        }
      }
      
      pdf.save(`NBHI_Memo_${issuerName.replace(/\s+/g, '_')}.pdf`);
    } catch (err) {
      console.error("PDF generation failed", err);
      alert("Could not generate PDF. Please try again.");
    }
  };

  const markdownToDocx = async (text: string | undefined) => {
    if (!text) return [new Paragraph({ children: [new TextRun({ text: "Data unavailable", italics: true, color: "64748b", size: 28 })] })];
    
    const elements: any[] = [];
    const lines = text.split('\n');
    
    let tableRowsData: string[][] = [];
    let inTable = false;

    const parseMarkdownText = (text: string, defaultSize: number, defaultColor: string, defaultBold: boolean) => {
      const runs: TextRun[] = [];
      const parts = text.split(/(\*\*.*?\*\*|\*.*?\*|\[.*?\]\(.*?\))/g);
      
      for (const part of parts) {
        if (!part) continue;
        
        if (part.startsWith('**') && part.endsWith('**')) {
          runs.push(new TextRun({ text: part.substring(2, part.length - 2), bold: true, color: "0f172a", size: defaultSize }));
        } else if (part.startsWith('*') && part.endsWith('*')) {
          runs.push(new TextRun({ text: part.substring(1, part.length - 1), italics: true, color: defaultColor, size: defaultSize, bold: defaultBold }));
        } else if (part.startsWith('[') && part.includes('](') && part.endsWith(')')) {
          const match = part.match(/\[(.*?)\]\((.*?)\)/);
          if (match) {
            runs.push(new TextRun({ text: match[1], color: "2563eb", size: defaultSize, bold: defaultBold }));
          } else {
            runs.push(new TextRun({ text: part, color: defaultColor, size: defaultSize, bold: defaultBold }));
          }
        } else {
          runs.push(new TextRun({ text: part, color: defaultColor, size: defaultSize, bold: defaultBold }));
        }
      }
      return runs;
    };

    const processTable = async () => {
      if (tableRowsData.length === 0) return;
      
      // Filter out the separator row (e.g., |---|---|)
      const filteredRows = tableRowsData.filter(row => !row.every(cell => cell.match(/^[-: ]+$/)));
      
      if (filteredRows.length > 0) {
        let html = '<table style="width: 100%; border-collapse: collapse; font-family: sans-serif;">';
        filteredRows.forEach((row, rowIndex) => {
          html += '<tr>';
          row.forEach(cell => {
            const isHeader = rowIndex === 0;
            const style = isHeader 
              ? 'background-color: #f8fafc; color: #64748b; font-weight: bold; padding: 12px; border: 1px solid #e2e8f0; text-align: left; font-size: 14px;'
              : 'color: #334155; padding: 12px; border: 1px solid #e2e8f0; text-align: left; font-size: 14px;';
            html += `<td style="${style}">${cell}</td>`;
          });
          html += '</tr>';
        });
        html += '</table>';

        const imageRun = await captureHtmlAsImageRun(html);
        if (imageRun) {
          elements.push(new Paragraph({
            children: [imageRun],
            alignment: AlignmentType.CENTER,
            spacing: { after: 200 }
          }));
        }
      }
      tableRowsData = [];
      inTable = false;
    };
    
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) {
        if (inTable) await processTable();
        continue;
      }
      
      if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
        inTable = true;
        const cells = trimmed.split('|').slice(1, -1).map(c => c.trim());
        tableRowsData.push(cells);
        continue;
      } else {
        if (inTable) await processTable();
      }
      
      let isBullet = false;
      let isNumber = false;
      let headingLevel = 0;
      let cleanText = trimmed;
      
      if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
        isBullet = true;
        cleanText = trimmed.substring(2);
      } else if (/^\d+\.\s/.test(trimmed)) {
        isNumber = true;
        cleanText = trimmed.replace(/^\d+\.\s/, '');
      } else if (trimmed.startsWith('#')) {
        const match = trimmed.match(/^(#+)\s/);
        if (match) {
          headingLevel = match[1].length;
          cleanText = trimmed.replace(/^#+\s/, '');
        }
      }

      const runs = parseMarkdownText(cleanText, headingLevel ? 32 : 28, headingLevel ? "0f172a" : "334155", headingLevel > 0);

      if (headingLevel > 0) {
        let heading = HeadingLevel.HEADING_3;
        if (headingLevel === 1) heading = HeadingLevel.HEADING_1;
        else if (headingLevel === 2) heading = HeadingLevel.HEADING_2;
        else if (headingLevel === 3) heading = HeadingLevel.HEADING_3;
        else if (headingLevel === 4) heading = HeadingLevel.HEADING_4;
        else if (headingLevel === 5) heading = HeadingLevel.HEADING_5;
        else if (headingLevel === 6) heading = HeadingLevel.HEADING_6;

        elements.push(new Paragraph({
          children: runs,
          heading: heading,
          spacing: { before: 200, after: 120 }
        }));
      } else if (isBullet) {
        elements.push(new Paragraph({
          children: runs,
          bullet: { level: 0 },
          spacing: { after: 120 }
        }));
      } else if (isNumber) {
        const match = trimmed.match(/^(\d+\.)\s/);
        const numStr = match ? match[1] + " " : "";
        runs.unshift(new TextRun({ text: numStr, color: "0f172a", size: 28 }));
        elements.push(new Paragraph({
          children: runs,
          spacing: { after: 120 }
        }));
      } else {
        elements.push(new Paragraph({
          children: runs,
          spacing: { after: 120 }
        }));
      }
    }
    
    if (inTable) await processTable();
    
    return elements;
  };

  const createHeading2 = (text: string, pageBreakBefore = false) => new Paragraph({
    children: [new TextRun({ text, bold: true, size: 40, color: "1e293b" })],
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 400, after: 200 },
    pageBreakBefore
  });

  const createHeading3 = (text: string) => new Paragraph({
    children: [new TextRun({ text, bold: true, size: 32, color: "0f172a" })],
    heading: HeadingLevel.HEADING_3,
    spacing: { before: 200, after: 100 }
  });

  const captureHtmlAsImageRun = async (html: string): Promise<ImageRun | null> => {
    const div = document.createElement('div');
    div.innerHTML = html;
    div.style.position = 'absolute';
    div.style.left = '-9999px';
    div.style.top = '0';
    div.style.width = '800px'; 
    div.style.backgroundColor = 'white';
    div.style.padding = '20px';
    document.body.appendChild(div);

    try {
      const canvas = await html2canvas(div, { scale: 2, useCORS: true, backgroundColor: '#ffffff' });
      const imgData = canvas.toDataURL('image/png');
      const base64Data = imgData.replace(/^data:image\/png;base64,/, "");
      const targetWidth = 500;
      const ratio = targetWidth / canvas.width;
      const targetHeight = canvas.height * ratio;

      return new ImageRun({
        data: Uint8Array.from(atob(base64Data), c => c.charCodeAt(0)),
        transformation: { width: targetWidth, height: targetHeight }
      });
    } catch (err) {
      console.error("Failed to capture HTML as image", err);
      return null;
    } finally {
      document.body.removeChild(div);
    }
  };

  const handleDownloadWord = async () => {
    if (!componentRef.current) return;
    try {
      const children: any[] = [];

      // 1. Header
      children.push(new Paragraph({
        children: [new TextRun({ text: issuerName, bold: true, size: 72, color: "0f172a" })],
        heading: HeadingLevel.HEADING_1,
        spacing: { after: 200 }
      }));
      children.push(new Paragraph({
        children: [new TextRun({ text: "Institutional Investment Memo • Fixed Income Desk", size: 36, color: "64748b", bold: true })],
        spacing: { after: 100 }
      }));
      children.push(new Paragraph({
        children: [new TextRun({ text: `Generated: ${report.generatedDate || 'N/A'} | Verdict: ${(report.verdict || 'N/A').toUpperCase()}`, size: 28, color: "94a3b8" })],
        spacing: { after: 400 }
      }));

      // Grid Details
      const gridHtml = `
        <table style="width: 100%; border-collapse: collapse; font-family: sans-serif;">
          <tr>
            <td style="padding: 12px; border: 1px solid #e2e8f0; background-color: #f8fafc; color: #64748b; font-weight: bold; font-size: 12px;">ISIN</td>
            <td style="padding: 12px; border: 1px solid #e2e8f0; color: #1e293b; font-weight: bold; font-size: 14px;">${report.instrumentDetails?.isin || "N/A"}</td>
            <td style="padding: 12px; border: 1px solid #e2e8f0; background-color: #f8fafc; color: #64748b; font-weight: bold; font-size: 12px;">COUPON RATE</td>
            <td style="padding: 12px; border: 1px solid #e2e8f0; color: #1e293b; font-weight: bold; font-size: 14px;">${report.instrumentDetails?.coupon || "N/A"}</td>
          </tr>
          <tr>
            <td style="padding: 12px; border: 1px solid #e2e8f0; background-color: #f8fafc; color: #64748b; font-weight: bold; font-size: 12px;">CREDIT RATING</td>
            <td style="padding: 12px; border: 1px solid #e2e8f0; color: #1e293b; font-weight: bold; font-size: 14px;">${report.instrumentDetails?.rating || "N/A"}</td>
            <td style="padding: 12px; border: 1px solid #e2e8f0; background-color: #f8fafc; color: #64748b; font-weight: bold; font-size: 12px;">MATURITY DATE</td>
            <td style="padding: 12px; border: 1px solid #e2e8f0; color: #1e293b; font-weight: bold; font-size: 14px;">${report.instrumentDetails?.maturityDate || "N/A"}</td>
          </tr>
          <tr>
            <td style="padding: 12px; border: 1px solid #e2e8f0; background-color: #f8fafc; color: #64748b; font-weight: bold; font-size: 12px;">ISSUE DATE</td>
            <td style="padding: 12px; border: 1px solid #e2e8f0; color: #1e293b; font-weight: bold; font-size: 14px;">${report.instrumentDetails?.issueDate || "N/A"}</td>
            <td style="padding: 12px; border: 1px solid #e2e8f0; background-color: #f8fafc; color: #64748b; font-weight: bold; font-size: 12px;">MARKET TYPE</td>
            <td style="padding: 12px; border: 1px solid #e2e8f0; color: #1e293b; font-weight: bold; font-size: 14px;">${report.instrumentDetails?.marketType || "N/A"}</td>
          </tr>
        </table>
      `;
      const gridImage = await captureHtmlAsImageRun(gridHtml);
      if (gridImage) {
        children.push(new Paragraph({ children: [gridImage], alignment: AlignmentType.CENTER, spacing: { after: 100 } }));
        children.push(new Paragraph({ children: [new TextRun({ text: "Table: Instrument Overview", italics: true, size: 20, color: "64748b" })], alignment: AlignmentType.CENTER, spacing: { after: 400 } }));
      }

      // 2. Executive Summary
      children.push(createHeading2("Executive Summary"));
      children.push(createHeading3("Investment Thesis"));
      children.push(...await markdownToDocx(report.executiveSummary?.thesis));
      children.push(createHeading3("ALM Suitability"));
      children.push(new Paragraph({ children: [new TextRun({ text: report.executiveSummary?.almSuitability || "N/A", size: 28, color: "334155" })], spacing: { after: 200 } }));

      // 3. Instrument Overview
      children.push(createHeading2("Instrument Overview"));
      children.push(...await markdownToDocx(report.instrumentDetails?.overview));

      // 4. Yield & Spread Analysis
      children.push(createHeading2("Yield & Spread Analysis"));
      const yieldHtml = `
        <table style="width: 100%; border-collapse: collapse; font-family: sans-serif; text-align: center;">
          <tr>
            <td style="padding: 16px; border: 1px solid #e2e8f0; background-color: #eff6ff; color: #2563eb; font-weight: bold; font-size: 12px;">NCD YIELD</td>
            <td style="padding: 16px; border: 1px solid #e2e8f0; background-color: #f8fafc; color: #64748b; font-weight: bold; font-size: 12px;">G-SEC YIELD</td>
            <td style="padding: 16px; border: 1px solid #e2e8f0; background-color: #f8fafc; color: #64748b; font-weight: bold; font-size: 12px;">BANK FD YIELD</td>
          </tr>
          <tr>
            <td style="padding: 16px; border: 1px solid #e2e8f0; background-color: #eff6ff; color: #1e3a8a; font-weight: bold; font-size: 24px;">${report.yieldAnalysis?.ncdYield || "N/A"}</td>
            <td style="padding: 16px; border: 1px solid #e2e8f0; background-color: #f8fafc; color: #334155; font-weight: bold; font-size: 20px;">${report.yieldAnalysis?.gSecYield || "N/A"}</td>
            <td style="padding: 16px; border: 1px solid #e2e8f0; background-color: #f8fafc; color: #334155; font-weight: bold; font-size: 20px;">${report.yieldAnalysis?.bankFdYield || "N/A"}</td>
          </tr>
        </table>
      `;
      const yieldImage = await captureHtmlAsImageRun(yieldHtml);
      if (yieldImage) {
        children.push(new Paragraph({ children: [yieldImage], alignment: AlignmentType.CENTER, spacing: { after: 100 } }));
        children.push(new Paragraph({ children: [new TextRun({ text: "Table: Yield & Spread Analysis", italics: true, size: 20, color: "64748b" })], alignment: AlignmentType.CENTER, spacing: { after: 200 } }));
      }
      children.push(createHeading3("Credit Spread Analysis"));
      children.push(...await markdownToDocx(report.yieldAnalysis?.spreadAnalysis));
      children.push(createHeading3("Yield Pick-up vs FD"));
      children.push(...await markdownToDocx(report.yieldAnalysis?.yieldPickup));

      // 5. Business Overview & Leadership
      children.push(createHeading2("Business Overview & Leadership"));
      children.push(createHeading3("Business & Industry"));
      children.push(...await markdownToDocx(report.corporateOverview?.businessModel));
      
      children.push(createHeading3("Board of Directors"));
      if (report.corporateOverview?.leadership && report.corporateOverview.leadership.length > 0) {
        let leadershipHtml = `
          <table style="width: 100%; border-collapse: collapse; font-family: sans-serif;">
            <tr>
              <th style="padding: 12px; border: 1px solid #e2e8f0; background-color: #f8fafc; color: #64748b; font-weight: bold; font-size: 12px; text-align: left;">NAME</th>
              <th style="padding: 12px; border: 1px solid #e2e8f0; background-color: #f8fafc; color: #64748b; font-weight: bold; font-size: 12px; text-align: right;">DESIGNATION</th>
            </tr>
        `;
        report.corporateOverview.leadership.forEach(member => {
          leadershipHtml += `
            <tr>
              <td style="padding: 12px; border: 1px solid #e2e8f0; color: #0f172a; font-weight: bold; font-size: 14px;">${member.name}</td>
              <td style="padding: 12px; border: 1px solid #e2e8f0; color: #475569; font-size: 14px; text-align: right;">${member.designation}</td>
            </tr>
          `;
        });
        leadershipHtml += `</table>`;
        const leadershipImage = await captureHtmlAsImageRun(leadershipHtml);
        if (leadershipImage) {
          children.push(new Paragraph({ children: [leadershipImage], alignment: AlignmentType.CENTER, spacing: { after: 100 } }));
          children.push(new Paragraph({ children: [new TextRun({ text: "Table: Board of Directors", italics: true, size: 20, color: "64748b" })], alignment: AlignmentType.CENTER, spacing: { after: 200 } }));
        }
      } else {
        children.push(new Paragraph({ children: [new TextRun({ text: "Data unavailable", italics: true, size: 28, color: "64748b" })] }));
      }

      // 6. Financial Analysis
      children.push(createHeading2("Financial Performance & Ratios"));
      children.push(...await markdownToDocx(report.financials?.analysis));

      // 7. Financial Data (Ratios & Chart)
      children.push(createHeading3("Key Financial Ratios"));
      if (report.financials?.ratios && report.financials.ratios.length > 0) {
        let ratiosHtml = `
          <table style="width: 100%; border-collapse: collapse; font-family: sans-serif;">
        `;
        report.financials.ratios.forEach(ratio => {
          ratiosHtml += `
            <tr>
              <td style="padding: 12px; border: 1px solid #e2e8f0; color: #64748b; font-size: 14px; font-weight: bold;">${ratio.name}</td>
              <td style="padding: 12px; border: 1px solid #e2e8f0; color: #0f172a; font-weight: bold; font-size: 14px; text-align: right;">${ratio.value}</td>
            </tr>
          `;
        });
        ratiosHtml += `</table>`;
        const ratiosImage = await captureHtmlAsImageRun(ratiosHtml);
        if (ratiosImage) {
          children.push(new Paragraph({ children: [ratiosImage], alignment: AlignmentType.CENTER, spacing: { after: 100 } }));
          children.push(new Paragraph({ children: [new TextRun({ text: "Table: Key Financial Ratios", italics: true, size: 20, color: "64748b" })], alignment: AlignmentType.CENTER, spacing: { after: 200 } }));
        }
      }
      const cagrHtml = `
        <table style="width: 100%; border-collapse: collapse; font-family: sans-serif; text-align: center;">
          <tr>
            <td style="padding: 16px; border: 1px solid #e2e8f0; background-color: #f8fafc; color: #64748b; font-weight: bold; font-size: 12px;">REVENUE CAGR</td>
            <td style="padding: 16px; border: 1px solid #e2e8f0; background-color: #f8fafc; color: #64748b; font-weight: bold; font-size: 12px;">PAT CAGR</td>
          </tr>
          <tr>
            <td style="padding: 16px; border: 1px solid #e2e8f0; color: #2563eb; font-weight: bold; font-size: 24px;">${report.financials?.cagrRevenue || "N/A"}</td>
            <td style="padding: 16px; border: 1px solid #e2e8f0; color: #2563eb; font-weight: bold; font-size: 24px;">${report.financials?.cagrPat || "N/A"}</td>
          </tr>
        </table>
      `;
      const cagrImage = await captureHtmlAsImageRun(cagrHtml);
      if (cagrImage) {
        children.push(new Paragraph({ children: [cagrImage], alignment: AlignmentType.CENTER, spacing: { after: 100 } }));
        children.push(new Paragraph({ children: [new TextRun({ text: "Table: Compound Annual Growth Rate (CAGR)", italics: true, size: 20, color: "64748b" })], alignment: AlignmentType.CENTER, spacing: { after: 200 } }));
      }

      // Capture Chart as Image
      const chartElement = componentRef.current.querySelector('.recharts-responsive-container') as HTMLElement;
      if (chartElement) {
        const canvas = await html2canvas(chartElement, { scale: 2, useCORS: true, backgroundColor: '#ffffff' });
        const imgData = canvas.toDataURL('image/png');
        const base64Data = imgData.replace(/^data:image\/png;base64,/, "");
        const targetWidth = 500;
        const ratio = targetWidth / canvas.width;
        const targetHeight = canvas.height * ratio;

        children.push(createHeading3("Revenue vs Profit Trend"));
        children.push(new Paragraph({
          children: [
            new ImageRun({
              data: Uint8Array.from(atob(base64Data), c => c.charCodeAt(0)),
              transformation: { width: targetWidth, height: targetHeight }
            })
          ],
          alignment: AlignmentType.CENTER,
          spacing: { after: 100 }
        }));
        children.push(new Paragraph({
          children: [new TextRun({ text: "Figure 1: Revenue vs Profit Trend", italics: true, size: 24, color: "64748b" })],
          alignment: AlignmentType.CENTER,
          spacing: { after: 400 }
        }));
      }

      // 8. Credit Profile & SWOT
      children.push(createHeading2("Credit Profile & SWOT"));
      children.push(createHeading3("Credit Risk Analysis"));
      children.push(...await markdownToDocx(report.creditProfile?.analysis));
      if (report.creditProfile?.gnpa || report.creditProfile?.nnpa) {
        const npaHtml = `
          <table style="width: 100%; border-collapse: collapse; font-family: sans-serif; text-align: center;">
            <tr>
              <td style="padding: 16px; border: 1px solid #e2e8f0; background-color: #f8fafc; color: #64748b; font-weight: bold; font-size: 12px;">GNPA</td>
              <td style="padding: 16px; border: 1px solid #e2e8f0; background-color: #f8fafc; color: #64748b; font-weight: bold; font-size: 12px;">NNPA</td>
            </tr>
            <tr>
              <td style="padding: 16px; border: 1px solid #e2e8f0; color: #dc2626; font-weight: bold; font-size: 24px;">${report.creditProfile?.gnpa || "N/A"}</td>
              <td style="padding: 16px; border: 1px solid #e2e8f0; color: #dc2626; font-weight: bold; font-size: 24px;">${report.creditProfile?.nnpa || "N/A"}</td>
            </tr>
          </table>
        `;
        const npaImage = await captureHtmlAsImageRun(npaHtml);
        if (npaImage) {
          children.push(new Paragraph({ children: [npaImage], alignment: AlignmentType.CENTER, spacing: { after: 100 } }));
          children.push(new Paragraph({ children: [new TextRun({ text: "Table: Asset Quality (GNPA/NNPA)", italics: true, size: 20, color: "64748b" })], alignment: AlignmentType.CENTER, spacing: { after: 200 } }));
        }
      }

      const addSwotList = (title: string, items: string[] | undefined) => {
        children.push(createHeading3(title));
        if (items && items.length > 0) {
          items.forEach(item => {
            children.push(new Paragraph({ children: [new TextRun({ text: item, size: 28, color: "334155" })], bullet: { level: 0 } }));
          });
        } else {
          children.push(new Paragraph({ children: [new TextRun({ text: "Not available", italics: true, size: 28, color: "64748b" })] }));
        }
      };
      addSwotList("Strengths", report.swot?.strengths);
      addSwotList("Weaknesses", report.swot?.weaknesses);
      addSwotList("Opportunities", report.swot?.opportunities);
      addSwotList("Threats", report.swot?.threats);

      // 9. Conclusion
      children.push(createHeading2("Investment Team Recommendation"));
      children.push(...await markdownToDocx(report.conclusion));

      // 10. Annexure (P&L)
      children.push(createHeading2("Annexure: Profit & Loss Statement", true));
      if (report.annexure?.pnlStatement && report.annexure.pnlStatement.length > 0) {
        let pnlHtml = `
          <table style="width: 100%; border-collapse: collapse; font-family: sans-serif;">
            <tr>
              <th style="padding: 12px; border: 1px solid #e2e8f0; background-color: #f8fafc; color: #64748b; font-weight: bold; font-size: 12px; text-align: left;">METRIC (${currencyLabel})</th>
              <th style="padding: 12px; border: 1px solid #e2e8f0; background-color: #f8fafc; color: #64748b; font-weight: bold; font-size: 12px; text-align: right;">FY20</th>
              <th style="padding: 12px; border: 1px solid #e2e8f0; background-color: #f8fafc; color: #64748b; font-weight: bold; font-size: 12px; text-align: right;">FY21</th>
              <th style="padding: 12px; border: 1px solid #e2e8f0; background-color: #f8fafc; color: #64748b; font-weight: bold; font-size: 12px; text-align: right;">FY22</th>
              <th style="padding: 12px; border: 1px solid #e2e8f0; background-color: #f8fafc; color: #64748b; font-weight: bold; font-size: 12px; text-align: right;">FY23</th>
              <th style="padding: 12px; border: 1px solid #e2e8f0; background-color: #f8fafc; color: #64748b; font-weight: bold; font-size: 12px; text-align: right;">FY24</th>
              <th style="padding: 12px; border: 1px solid #e2e8f0; background-color: #f8fafc; color: #64748b; font-weight: bold; font-size: 12px; text-align: right;">FY25</th>
              <th style="padding: 12px; border: 1px solid #e2e8f0; background-color: #f8fafc; color: #64748b; font-weight: bold; font-size: 12px; text-align: right;">TTM</th>
            </tr>
        `;
        report.annexure.pnlStatement.forEach(row => {
          pnlHtml += `
            <tr>
              <td style="padding: 12px; border: 1px solid #e2e8f0; color: #0f172a; font-weight: bold; font-size: 14px;">${row.metric}</td>
              <td style="padding: 12px; border: 1px solid #e2e8f0; color: #334155; font-size: 14px; text-align: right;">${row.fy20}</td>
              <td style="padding: 12px; border: 1px solid #e2e8f0; color: #334155; font-size: 14px; text-align: right;">${row.fy21}</td>
              <td style="padding: 12px; border: 1px solid #e2e8f0; color: #334155; font-size: 14px; text-align: right;">${row.fy22}</td>
              <td style="padding: 12px; border: 1px solid #e2e8f0; color: #334155; font-size: 14px; text-align: right;">${row.fy23}</td>
              <td style="padding: 12px; border: 1px solid #e2e8f0; color: #334155; font-size: 14px; text-align: right;">${row.fy24}</td>
              <td style="padding: 12px; border: 1px solid #e2e8f0; color: #334155; font-size: 14px; text-align: right;">${row.fy25}</td>
              <td style="padding: 12px; border: 1px solid #e2e8f0; color: #0f172a; font-weight: bold; font-size: 14px; text-align: right;">${row.ttm}</td>
            </tr>
          `;
        });
        pnlHtml += `</table>`;
        const pnlImage = await captureHtmlAsImageRun(pnlHtml);
        if (pnlImage) {
          children.push(new Paragraph({ children: [pnlImage], alignment: AlignmentType.CENTER, spacing: { after: 100 } }));
          children.push(new Paragraph({ children: [new TextRun({ text: "Table: Profit & Loss Statement", italics: true, size: 20, color: "64748b" })], alignment: AlignmentType.CENTER, spacing: { after: 200 } }));
        }
      }

      // 11. Data Sources
      children.push(createHeading2("Data Verification Sources"));
      if (report.sources && report.sources.length > 0) {
        report.sources.forEach(source => {
          children.push(new Paragraph({ children: [new TextRun({ text: `${source.section}: ${source.sourceName}`, size: 28, color: "334155" })], bullet: { level: 0 } }));
        });
      }

      // 12. Footer
      children.push(new Paragraph({ children: [new TextRun({ text: "Niva Bupa Health Insurance • Investment Relations", bold: true, size: 28, color: "0f172a" })], spacing: { before: 400, after: 100 } }));
      children.push(new Paragraph({ children: [new TextRun({ text: "Disclaimer: This generated report uses live search data and AI-based estimation. Figures may be approximate TTM or historical. Verify with official IM/DRHP before investing.", italics: true, size: 24, color: "64748b" })], spacing: { after: 100 } }));
      children.push(new Paragraph({ children: [new TextRun({ text: "Confidential • For Internal Use Only", italics: true, size: 24, color: "64748b" })] }));

      const doc = new Document({
        sections: [{
          properties: {},
          children: children
        }]
      });

      const blob = await Packer.toBlob(doc);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `NBHI_Memo_${issuerName.replace(/\s+/g, '_')}.docx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Word generation failed", err);
      alert("Could not generate Word document. Please try again.");
    }
  };

  const getVerdictBadge = () => {
    const verdict = report.verdict || 'Hold';
    const colors: Record<string, string> = {
      Buy: 'bg-green-600 text-white',
      Hold: 'bg-yellow-500 text-white',
      Sell: 'bg-red-600 text-white'
    };
    return (
      <div className={`px-6 py-2 rounded-lg font-bold text-lg shadow-sm ${colors[verdict] || colors['Hold']}`}>
        {verdict.toUpperCase()}
      </div>
    );
  };

  // Helper to render text with clean bullet points and markdown parsing
  const renderBulletedText = (text: string) => {
    if (!text) return <p className="text-slate-500 italic">Data unavailable</p>;
    
    return (
      <div className="text-slate-700 text-sm leading-relaxed text-justify">
        <ReactMarkdown 
            remarkPlugins={[remarkGfm]}
            components={{
                p: ({node, ...props}) => <p className="mb-4 last:mb-0 leading-relaxed" {...props} />,
                ul: ({node, ...props}) => <ul className="list-disc pl-5 space-y-3 mb-4 last:mb-0 marker:text-slate-400" {...props} />,
                ol: ({node, ...props}) => <ol className="list-decimal pl-5 space-y-3 mb-4 last:mb-0 marker:text-slate-400" {...props} />,
                li: ({node, ...props}) => <li className="pl-1" {...props} />,
                strong: ({node, ...props}) => <span className="font-bold text-slate-900" {...props} />,
                em: ({node, ...props}) => <span className="italic text-slate-600" {...props} />,
                h1: ({node, ...props}) => <h3 className="font-bold text-lg mt-6 mb-3" {...props} />,
                h2: ({node, ...props}) => <h4 className="font-bold text-md mt-4 mb-2" {...props} />,
                h3: ({node, ...props}) => <h5 className="font-bold text-sm mt-3 mb-2" {...props} />,
            }}
        >
            {text}
        </ReactMarkdown>
      </div>
    );
  };

  // Calculate Max Value for Chart synchronization
  const getChartDomain = () => {
    if (!report?.financials?.metrics || report.financials.metrics.length === 0) return [0, 'auto'];
    const maxVal = Math.max(
      ...report.financials.metrics.flatMap(m => [m.revenue, m.profit])
    );
    // Add 10% buffer and round up to nice number
    return [0, Math.ceil(maxVal * 1.1)];
  };
  
  const chartDomain = getChartDomain();
  const currencyLabel = report.reportingCurrency || 'Cr';

  return (
    <div className="space-y-4">
      <div className="flex justify-end gap-3">
        <button 
          onClick={handleDownloadWord}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors shadow-sm"
        >
          <FileDown size={16} />
          Download Word
        </button>
        <button 
          onClick={handleDownloadPdf}
          className="flex items-center gap-2 px-4 py-2 bg-slate-800 text-white rounded-lg hover:bg-slate-700 transition-colors shadow-sm"
        >
          <Download size={16} />
          Download PDF
        </button>
      </div>

      {/* Main Container */}
      <div ref={componentRef} className="bg-white p-12 rounded-xl shadow-lg border border-slate-200 max-w-5xl mx-auto space-y-0 text-slate-800">
        
        {/* SECTION 1: Header */}
        <div className="pdf-section pb-8 border-b-2 border-slate-100 mb-8">
          <div className="flex justify-between items-start mb-6">
            <div>
               <div className="flex items-center gap-3 text-nbhi-600 mb-2">
                  <Building size={40} />
                  <h1 className="text-4xl font-bold text-slate-900">{issuerName}</h1>
               </div>
               <p className="text-slate-500 font-medium text-lg">Institutional Investment Memo • Fixed Income Desk</p>
               <p className="text-sm text-slate-400 mt-1">Generated: {report.generatedDate}</p>
            </div>
            <div className="flex flex-col items-end gap-2">
              <span className="text-sm font-semibold text-slate-400 uppercase tracking-wider">Verdict</span>
              {getVerdictBadge()}
            </div>
          </div>

          {/* STRICT MANDATORY HEADER GRID */}
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-6 grid grid-cols-2 md:grid-cols-4 gap-6">
              <div>
                  <span className="flex items-center gap-1 text-[10px] font-bold text-slate-400 uppercase mb-1">
                      <Tag size={12}/> ISIN
                  </span>
                  <span className="font-mono text-sm font-bold text-slate-800 break-all">{report.instrumentDetails?.isin || "N/A"}</span>
              </div>
              <div>
                  <span className="flex items-center gap-1 text-[10px] font-bold text-slate-400 uppercase mb-1">
                      <Percent size={12}/> Coupon Rate
                  </span>
                  <span className="text-sm font-bold text-slate-800">{report.instrumentDetails?.coupon || "N/A"}</span>
              </div>
              <div>
                  <span className="flex items-center gap-1 text-[10px] font-bold text-slate-400 uppercase mb-1">
                      <Activity size={12}/> Credit Rating
                  </span>
                  <span className="text-sm font-bold text-slate-800 bg-white border border-slate-200 px-2 py-0.5 rounded">{report.instrumentDetails?.rating || "N/A"}</span>
              </div>
              <div>
                  <span className="flex items-center gap-1 text-[10px] font-bold text-slate-400 uppercase mb-1">
                      <Calendar size={12}/> Maturity Date
                  </span>
                  <span className="text-sm font-bold text-slate-800">{report.instrumentDetails?.maturityDate || "N/A"}</span>
              </div>
              <div>
                  <span className="flex items-center gap-1 text-[10px] font-bold text-slate-400 uppercase mb-1">
                      <Calendar size={12}/> Issue Date
                  </span>
                  <span className="text-sm font-bold text-slate-800">{report.instrumentDetails?.issueDate || "N/A"}</span>
              </div>
              <div>
                   <span className="flex items-center gap-1 text-[10px] font-bold text-slate-400 uppercase mb-1">
                      <Database size={12}/> Market Type
                  </span>
                  <span className="text-sm font-bold text-slate-800">{report.instrumentDetails?.marketType || "N/A"}</span>
              </div>
          </div>
        </div>

        {/* SECTION 2: Executive Summary (Thesis) */}
        <div className="pdf-section mb-12">
          <h3 className="text-2xl font-bold text-nbhi-800 mb-6 flex items-center gap-2 border-b border-slate-100 pb-2">
            <FileText size={28} /> Executive Summary
          </h3>
          <div className="bg-slate-50 p-8 rounded-xl border border-slate-100 shadow-sm space-y-6">
             <div>
                <h4 className="font-bold text-slate-700 text-sm uppercase tracking-wide mb-2">Investment Thesis</h4>
                {renderBulletedText(report.executiveSummary?.thesis)}
             </div>
             <div>
                <h4 className="font-bold text-slate-700 text-sm uppercase tracking-wide mb-2">ALM Suitability</h4>
                <p className="text-sm text-slate-700">{report.executiveSummary?.almSuitability}</p>
             </div>
          </div>
        </div>

        {/* SECTION 3: Instrument Overview */}
        <div className="pdf-section mb-12">
            <h3 className="text-2xl font-bold text-nbhi-800 mb-6 flex items-center gap-2 border-b border-slate-100 pb-2">
                <Tag size={28} /> Instrument Overview
            </h3>
            <div className="bg-white p-2">
                {renderBulletedText(report.instrumentDetails?.overview)}
            </div>
        </div>

        {/* SECTION 4: Yield & Spread Analysis (NEW) */}
        <div className="pdf-section mb-12">
            <h3 className="text-2xl font-bold text-nbhi-800 mb-6 flex items-center gap-2 border-b border-slate-100 pb-2">
                <ArrowUpRight size={28} /> Yield & Spread Analysis
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                <div className="bg-blue-50 p-6 rounded-xl border border-blue-100 text-center">
                    <span className="text-xs font-bold text-blue-600 uppercase block mb-2">NCD Yield</span>
                    <span className="text-3xl font-bold text-blue-900">{report.yieldAnalysis?.ncdYield}</span>
                </div>
                <div className="bg-slate-50 p-6 rounded-xl border border-slate-100 text-center">
                    <span className="text-xs font-bold text-slate-500 uppercase block mb-2">G-Sec Yield</span>
                    <span className="text-2xl font-bold text-slate-700">{report.yieldAnalysis?.gSecYield}</span>
                </div>
                <div className="bg-slate-50 p-6 rounded-xl border border-slate-100 text-center">
                    <span className="text-xs font-bold text-slate-500 uppercase block mb-2">Bank FD Yield</span>
                    <span className="text-2xl font-bold text-slate-700">{report.yieldAnalysis?.bankFdYield}</span>
                </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div>
                     <span className="text-xs font-bold text-slate-500 uppercase block mb-2">Credit Spread Analysis</span>
                     {renderBulletedText(report.yieldAnalysis?.spreadAnalysis)}
                </div>
                <div>
                     <span className="text-xs font-bold text-slate-500 uppercase block mb-2">Yield Pick-up vs FD</span>
                     {renderBulletedText(report.yieldAnalysis?.yieldPickup)}
                </div>
            </div>
        </div>

        {/* SECTION 5: Business Overview & Leadership */}
        <div className="pdf-section mb-12">
           <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
              <div className="bg-slate-50 p-6 rounded-xl border border-slate-100">
                 <h4 className="font-bold text-slate-700 text-sm uppercase tracking-wide mb-4">Business & Industry</h4>
                 {renderBulletedText(report.corporateOverview?.businessModel)}
              </div>
              
              {/* Leadership Table */}
              <div className="bg-white p-0 rounded-xl border border-slate-200 overflow-hidden shadow-sm">
                 <div className="bg-slate-100 p-4 border-b border-slate-200 flex items-center gap-2">
                    <Users size={18} className="text-slate-600"/>
                    <h4 className="font-bold text-slate-700 text-sm uppercase tracking-wide">Board of Directors</h4>
                 </div>
                 <table className="min-w-full divide-y divide-slate-100">
                    <thead className="bg-slate-50">
                        <tr>
                            <th className="px-4 py-2 text-left text-xs font-semibold text-slate-500 uppercase">Name</th>
                            <th className="px-4 py-2 text-right text-xs font-semibold text-slate-500 uppercase">Designation</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {report.corporateOverview?.leadership?.map((member, idx) => (
                            <tr key={idx} className="hover:bg-slate-50">
                                <td className="px-4 py-2 text-sm font-medium text-slate-800">{member.name}</td>
                                <td className="px-4 py-2 text-sm text-slate-600 text-right">{member.designation}</td>
                            </tr>
                        )) || <tr><td colSpan={2} className="p-4 text-center text-sm text-slate-400">Data unavailable</td></tr>}
                    </tbody>
                 </table>
              </div>
           </div>
        </div>

        {/* SECTION 6: Financial Analysis (Text Only) */}
        <div className="pdf-section mb-12">
          <h3 className="text-2xl font-bold text-nbhi-800 mb-6 flex items-center gap-2 border-b border-slate-100 pb-2">
            <BarChart2 size={28} /> Financial Performance & Ratios
          </h3>
          <div className="bg-white p-2 rounded-xl">
             {renderBulletedText(report.financials?.analysis)}
          </div>
        </div>

        {/* SECTION 7: Financial Data (Charts & Tables) */}
        <div className="pdf-section mb-12">
           <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* Ratios Table */}
              <div className="lg:col-span-1 space-y-4">
                <h4 className="font-bold text-slate-600 text-sm uppercase tracking-wide">Key Financial Ratios</h4>
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                  <table className="min-w-full divide-y divide-slate-100">
                    <tbody className="divide-y divide-slate-100">
                      {report.financials?.ratios?.map((ratio, idx) => (
                         <tr key={idx} className="hover:bg-slate-50">
                           <td className="px-4 py-3 text-xs font-semibold text-slate-500">{ratio.name}</td>
                           <td className="px-4 py-3 text-sm font-bold text-slate-800 text-right">{ratio.value}</td>
                         </tr>
                      )) || <tr><td className="p-4 text-sm text-slate-400">Ratios unavailable</td></tr>}
                    </tbody>
                  </table>
                </div>
                
                 <div className="grid grid-cols-2 gap-4 mt-4">
                   <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 text-center shadow-sm">
                      <span className="block text-[10px] text-slate-500 font-bold uppercase">Revenue CAGR</span>
                      <span className="text-xl font-bold text-nbhi-600">{report.financials?.cagrRevenue || "N/A"}</span>
                   </div>
                   <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 text-center shadow-sm">
                      <span className="block text-[10px] text-slate-500 font-bold uppercase">PAT CAGR</span>
                      <span className="text-xl font-bold text-nbhi-600">{report.financials?.cagrPat || "N/A"}</span>
                   </div>
                 </div>
              </div>

              {/* Chart */}
              <div className="lg:col-span-2 h-80 w-full bg-white border border-slate-100 rounded-xl p-6 shadow-sm">
                  <h4 className="text-center text-xs font-semibold text-slate-400 uppercase mb-4">Revenue vs Profit Trend ({currencyLabel})</h4>
                  {report.financials?.metrics && report.financials.metrics.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={report.financials.metrics}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                        <XAxis dataKey="year" axisLine={false} tickLine={false} fontSize={12} tick={{fill: '#64748b'}} />
                        {/* Primary Axis (Left) - Synchronized */}
                        <YAxis 
                            yAxisId="left" 
                            orientation="left" 
                            hide // Hiding Y-Axis labels as requested
                            domain={chartDomain} 
                        />
                        {/* Secondary Axis (Right) - Synchronized with Left */}
                        <YAxis 
                            yAxisId="right" 
                            orientation="right" 
                            hide // Hiding Y-Axis labels as requested
                            domain={chartDomain} 
                        />
                        <Tooltip 
                          contentStyle={{backgroundColor: '#fff', borderRadius: '8px', border: '1px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'}}
                          itemStyle={{fontSize: '12px'}}
                          formatter={(value) => [`${value}`, `Amount (${currencyLabel})`]}
                        />
                        <Legend iconType="circle" wrapperStyle={{fontSize: '12px', paddingTop: '10px'}}/>
                        <Bar yAxisId="left" dataKey="revenue" name="Revenue" fill="#0ea5e9" radius={[4, 4, 0, 0]} barSize={32}>
                          <LabelList 
                            dataKey="revenue" 
                            position="top" 
                            fontSize={10} 
                            fill="#64748b" 
                            fontWeight="bold" 
                            formatter={(val: number) => val.toLocaleString()}
                          />
                        </Bar>
                        <Bar yAxisId="right" dataKey="profit" name="Profit" fill="#22c55e" radius={[4, 4, 0, 0]} barSize={32}>
                          <LabelList 
                            dataKey="profit" 
                            position="top" 
                            fontSize={10} 
                            fill="#64748b" 
                            fontWeight="bold" 
                            formatter={(val: number) => val.toLocaleString()}
                          />
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center text-slate-400 text-sm">
                      Chart data unavailable
                    </div>
                  )}
              </div>
           </div>
        </div>

        {/* SECTION 8: Credit & SWOT */}
        <div className="pdf-section mb-12">
            <h3 className="text-2xl font-bold text-nbhi-800 mb-6 flex items-center gap-2 border-b border-slate-100 pb-2">
                <ShieldAlert size={28} /> Credit Profile & SWOT
            </h3>
            
            <div className="bg-slate-50 p-6 rounded-xl border border-slate-100 mb-8">
                 <h4 className="font-bold text-slate-700 text-sm uppercase tracking-wide mb-2">Credit Risk Analysis</h4>
                 {renderBulletedText(report.creditProfile?.analysis)}
                 {(report.creditProfile?.gnpa || report.creditProfile?.nnpa) && (
                   <div className="grid grid-cols-2 gap-4 border-t border-slate-200 pt-4 mt-4">
                      {report.creditProfile.gnpa && (
                        <div>
                          <span className="text-xs text-slate-400 font-bold uppercase">GNPA</span>
                          <span className="block text-red-700 font-bold text-xl">{report.creditProfile.gnpa}</span>
                        </div>
                      )}
                      {report.creditProfile.nnpa && (
                        <div>
                          <span className="text-xs text-slate-400 font-bold uppercase">NNPA</span>
                          <span className="block text-red-700 font-bold text-xl">{report.creditProfile.nnpa}</span>
                        </div>
                      )}
                   </div>
                 )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-green-50 p-6 rounded-xl border border-green-100 shadow-sm">
                <h4 className="flex items-center gap-2 font-bold text-green-800 mb-4"><Zap size={18}/> Strengths</h4>
                <ul className="list-disc pl-5 space-y-2 text-sm text-green-900 font-medium">
                    {report.swot?.strengths.map((item, i) => <li key={i}>{item}</li>) || <li>Not available</li>}
                </ul>
                </div>
                <div className="bg-red-50 p-6 rounded-xl border border-red-100 shadow-sm">
                <h4 className="flex items-center gap-2 font-bold text-red-800 mb-4"><AlertTriangle size={18}/> Weaknesses</h4>
                <ul className="list-disc pl-5 space-y-2 text-sm text-red-900 font-medium">
                    {report.swot?.weaknesses.map((item, i) => <li key={i}>{item}</li>) || <li>Not available</li>}
                </ul>
                </div>
                <div className="bg-blue-50 p-6 rounded-xl border border-blue-100 shadow-sm">
                <h4 className="flex items-center gap-2 font-bold text-blue-800 mb-4"><TrendingUp size={18}/> Opportunities</h4>
                <ul className="list-disc pl-5 space-y-2 text-sm text-blue-900 font-medium">
                    {report.swot?.opportunities.map((item, i) => <li key={i}>{item}</li>) || <li>Not available</li>}
                </ul>
                </div>
                <div className="bg-orange-50 p-6 rounded-xl border border-orange-100 shadow-sm">
                <h4 className="flex items-center gap-2 font-bold text-orange-800 mb-4"><Target size={18}/> Threats</h4>
                <ul className="list-disc pl-5 space-y-2 text-sm text-orange-900 font-medium">
                    {report.swot?.threats.map((item, i) => <li key={i}>{item}</li>) || <li>Not available</li>}
                </ul>
                </div>
            </div>
        </div>

        {/* SECTION 9: Conclusion (Before Annexure) */}
        <div className="pdf-section mb-12">
           <section className="bg-nbhi-50 rounded-2xl p-10 border border-nbhi-100 shadow-sm">
             <h3 className="text-2xl font-bold text-nbhi-900 mb-4">Investment Team Recommendation</h3>
             <div className="text-nbhi-900 text-lg leading-relaxed font-medium text-justify">
                {renderBulletedText(report.conclusion)}
             </div>
           </section>
        </div>

        {/* SECTION 10: Annexure (P&L) - WITH PAGE BREAK */}
        <div className="pdf-section mb-12" data-new-page="true">
            <h3 className="text-2xl font-bold text-nbhi-800 mb-6 flex items-center gap-2 border-b border-slate-100 pb-2">
                <Table size={28} /> Annexure: Profit & Loss Statement
            </h3>
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                <table className="min-w-full divide-y divide-slate-200">
                    <thead className="bg-slate-100">
                        <tr>
                            <th className="px-4 py-3 text-left text-xs font-bold text-slate-600 uppercase">Metric ({currencyLabel})</th>
                            <th className="px-4 py-3 text-right text-xs font-bold text-slate-600 uppercase">FY20</th>
                            <th className="px-4 py-3 text-right text-xs font-bold text-slate-600 uppercase">FY21</th>
                            <th className="px-4 py-3 text-right text-xs font-bold text-slate-600 uppercase">FY22</th>
                            <th className="px-4 py-3 text-right text-xs font-bold text-slate-600 uppercase">FY23</th>
                            <th className="px-4 py-3 text-right text-xs font-bold text-slate-600 uppercase">FY24</th>
                            <th className="px-4 py-3 text-right text-xs font-bold text-slate-600 uppercase">FY25</th>
                            <th className="px-4 py-3 text-right text-xs font-bold text-slate-800 font-bold uppercase">TTM</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {report.annexure?.pnlStatement?.map((row, idx) => (
                            <tr key={idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                                <td className="px-4 py-2 text-sm font-medium text-slate-800">{row.metric}</td>
                                <td className="px-4 py-2 text-sm text-slate-600 text-right">{row.fy20}</td>
                                <td className="px-4 py-2 text-sm text-slate-600 text-right">{row.fy21}</td>
                                <td className="px-4 py-2 text-sm text-slate-600 text-right">{row.fy22}</td>
                                <td className="px-4 py-2 text-sm text-slate-600 text-right">{row.fy23}</td>
                                <td className="px-4 py-2 text-sm text-slate-600 text-right">{row.fy24}</td>
                                <td className="px-4 py-2 text-sm text-slate-600 text-right">{row.fy25}</td>
                                <td className="px-4 py-2 text-sm text-slate-800 font-bold text-right">{row.ttm}</td>
                            </tr>
                        )) || <tr><td colSpan={8} className="p-4 text-center">Annexure data unavailable</td></tr>}
                    </tbody>
                </table>
                <div className="px-4 py-2 bg-slate-50 border-t border-slate-200">
                    <p className="text-[10px] text-slate-400">Data Source: Official Filings / MoneyControl / Screener.in. All figures in {currencyLabel}.</p>
                </div>
            </div>
        </div>

        {/* SECTION 11: Data Sources */}
        <div className="pdf-section mb-12">
           <h3 className="text-2xl font-bold text-nbhi-800 mb-6 flex items-center gap-2 border-b border-slate-100 pb-2">
             <Link size={28} /> Data Verification Sources
           </h3>
           <div className="bg-slate-50 p-6 rounded-xl border border-slate-200 shadow-sm">
              <p className="text-sm text-slate-500 mb-4">The information in this report has been verified from the following sources:</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {report.sources?.map((source, idx) => (
                  <div key={idx} className="flex flex-col bg-white p-3 rounded-lg border border-slate-100 hover:border-nbhi-200 transition-colors">
                     <div className="flex items-center gap-2 text-nbhi-700 mb-1">
                        <Database size={14} className="flex-shrink-0" />
                        <span className="text-xs font-bold uppercase tracking-wider">{source.section}</span>
                     </div>
                     <div className="flex items-center gap-2 text-slate-600">
                        <ExternalLink size={12} className="flex-shrink-0" />
                        <span className="text-sm font-medium">{source.sourceName}</span>
                     </div>
                  </div>
                ))}
              </div>
           </div>
        </div>

        {/* SECTION 12: Footer */}
        <div className="pdf-section pt-10 border-t border-slate-100">
           <div className="flex flex-col md:flex-row justify-between items-start md:items-center text-xs text-slate-400 gap-6">
             <div className="max-w-md">
               <p className="font-bold text-slate-500">Niva Bupa Health Insurance • Investment Relations</p>
               <p className="mt-2 leading-relaxed">Disclaimer: This generated report uses live search data and AI-based estimation. Figures may be approximate TTM or historical. Verify with official IM/DRHP before investing.</p>
             </div>
             <div className="text-right max-w-md">
                <p className="italic">Confidential • For Internal Use Only</p>
             </div>
           </div>
        </div>

      </div>
    </div>
  );
};