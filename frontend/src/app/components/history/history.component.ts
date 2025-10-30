// src/app/components/history/history.component.ts
import { Component, OnInit } from '@angular/core';
import { CommonModule, DatePipe, TitleCasePipe } from '@angular/common';
import { RouterModule } from '@angular/router';
import { ProductionService, Vehicle } from '../../vehicule.service';

import { jsPDF } from 'jspdf';
import autoTable, { UserOptions } from 'jspdf-autotable'; // Import UserOptions for better typing

@Component({
  selector: 'app-history',
  standalone: true,
  imports: [CommonModule, RouterModule, DatePipe, TitleCasePipe],
  templateUrl: './history.component.html',
  styleUrls: ['./history.component.scss']
})
export class HistoryComponent implements OnInit {
  productionHistory: Vehicle[] = [];
  isLoading = false;
  errorMessage: string | null = null;

  constructor(private productionService: ProductionService) {}

  ngOnInit(): void {
    this.loadHistory();
  }

  loadHistory(): void {
    this.isLoading = true;
    this.errorMessage = null;
    this.productionService.getProductionHistory().subscribe({
      next: (history) => {
        this.productionHistory = history;
        this.isLoading = false;
      },
      error: (err) => {
        this.errorMessage = err.message || 'Failed to load production history.';
        this.isLoading = false;
        console.error('Error loading history:', err);
      }
    });
  }

  // Helper to format dates consistently for PDF
  private formatDateForPDF(dateInput: string | Date | undefined | null): string {
    if (!dateInput) return 'N/A';
    const date = new Date(dateInput);
    // Example: DD/MM/YYYY format
    const day = ('0' + date.getDate()).slice(-2);
    const month = ('0' + (date.getMonth() + 1)).slice(-2);
    const year = date.getFullYear();
    return `${day}/${month}/${year}`;
  }

  exportToPDF(): void {
    if (this.productionHistory.length === 0) {
      alert('No history data to export.');
      return;
    }

    const doc = new jsPDF({
      orientation: 'landscape', // Use landscape if you have many columns or long data
      unit: 'mm',
      format: 'a4'
    });

    const reportTitle = 'Production History Report';
    const generatedDate = `Generated on: ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString()}`;

    // ---- PAGE HEADER ----
    doc.setFontSize(18);
    doc.setTextColor(40, 40, 40); // Dark grey
    doc.text(reportTitle, 14, 20);

    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(generatedDate, 14, 28);
    // ---------------------


    const head = [['SNV', 'Car Type', 'Status', 'Created On', 'Completed On', 'SNP 1', 'SNP 2', 'SNP 3']];
    const body = this.productionHistory.map(vehicle => [
      vehicle.snv || 'N/A',
      vehicle.type_voiture || vehicle.car_type || 'N/A',
      vehicle.status ? (vehicle.status.charAt(0).toUpperCase() + vehicle.status.slice(1)) : 'N/A', // Title case
      this.formatDateForPDF(vehicle.date_creation_snv),
      this.formatDateForPDF(vehicle.date_completion_snv),
      vehicle.snp_1 || '-',
      vehicle.snp_2 || '-',
      vehicle.snp_3 || '-'
    ]);

    // Determine usable width for the table (page width - margins)
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 14; // mm
    const usableWidth = pageWidth - (margin * 2);

    // ---- AUTOTABLE STYLING OPTIONS ----
    const autoTableOptions: UserOptions = {
      startY: 35, // Start table below the title and date
      head: head,
      body: body,
      theme: 'grid', // 'striped', 'grid', or 'plain'
      styles: {
        font: 'Manrope', // Use a nice font (ensure it's web safe or embeddable if needed for jsPDF)
                         // jsPDF has built-in: helvetica, times, courier. For others, you'd need to add font files.
                         // Let's stick to helvetica for simplicity if Manrope doesn't work out of the box.
        fontStyle: 'normal',
        fontSize: 8,    // Base font size for table cells
        cellPadding: 2, // Padding within cells
        overflow: 'linebreak', // 'ellipsize', 'visible', 'hidden', 'linebreak'
        halign: 'left',
        valign: 'middle'
      },
      headStyles: {
        fillColor: [13, 61, 111], // Your $primary color (#0D3D6F)
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 8.5,
        halign: 'center'
      },
      alternateRowStyles: {
        fillColor: [240, 244, 248] // Your $body-bg color (#F0F4F8) or a lighter variant
      },
      columnStyles: {
        // Distribute usableWidth among columns. These are relative proportions or fixed widths.
        // Total should ideally be around usableWidth if using fixed widths.
        // For dynamic widths based on content, 'auto' or '*' can be used,
        // but sometimes needs tweaking. Let's try proportions first.
        // Proportions (example, adjust these numbers based on your content length)
        0: { cellWidth: usableWidth * 0.18 }, // SNV
        1: { cellWidth: usableWidth * 0.10 }, // Car Type
        2: { cellWidth: usableWidth * 0.12 }, // Status
        3: { cellWidth: usableWidth * 0.12 }, // Created On
        4: { cellWidth: usableWidth * 0.12 }, // Completed On
        5: { cellWidth: usableWidth * 0.12 }, // SNP 1
        6: { cellWidth: usableWidth * 0.12 }, // SNP 2
        7: { cellWidth: usableWidth * 0.12 }, // SNP 3
        // If some columns need more space, reduce others.
        // Example: More space for SNPs, less for Car Type
        // 0: { cellWidth: usableWidth * 0.15 }, // SNV
        // 1: { cellWidth: usableWidth * 0.08 }, // Car Type (smaller)
        // ...
        // 5: { cellWidth: usableWidth * 0.15 }, // SNP 1 (larger)
      },
      didDrawPage: (data) => {
        // ---- PAGE FOOTER (Page X of Y) ----
        doc.setFontSize(8);
        doc.setTextColor(150);
        const pageCount = (doc as any).internal.getNumberOfPages();
        doc.text(`Page ${data.pageNumber} of ${pageCount}`, pageWidth - margin - 10, pageHeight - 10, { align: 'right'});
        // -----------------------------------
      }
    };

    if (typeof autoTable === 'function') {
      autoTable(doc, autoTableOptions);
    } else {
      console.error("jspdf-autotable's autoTable function was not imported correctly.");
      alert("Error: PDF generation library couldn't be initialized.");
      return;
    }

    doc.save('production_history.pdf');
  }
}