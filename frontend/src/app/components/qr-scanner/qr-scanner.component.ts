// src/app/components/qr-scanner/qr-scanner.component.ts
import { Component, EventEmitter, Input, OnChanges, OnInit, Output, SimpleChanges } from '@angular/core';
import { CommonModule, TitleCasePipe, DatePipe, SlicePipe } from '@angular/common'; // Make sure all pipes are imported
import { Vehicle } from '../../vehicule.service'; // Adjust path if needed (assuming service is in ../../services)

@Component({
  selector: 'app-qr-scanner',
  standalone: true,
  imports: [CommonModule, TitleCasePipe, DatePipe, SlicePipe], // Add TitleCasePipe, DatePipe, SlicePipe to imports
  templateUrl: './qr-scanner.component.html',
  styleUrls: ['./qr-scanner.component.scss']
})
export class QrScannerComponent implements OnInit, OnChanges {
  @Input() currentVehicle: Vehicle | null = null; // Use the correct Vehicle type
  @Output() productionInterrupted = new EventEmitter<string>();
  @Output() vehicleDisplayCompleted = new EventEmitter<string>();
  @Output() deletePieceRequested = new EventEmitter<{ snv: string, slotIdentifier: 'SNP_1' | 'SNP_2' | 'SNP_3' }>();

  scanMessage: string = '';
  scanMessageType: 'success' | 'error' | 'info' = 'info';
  isMessageVisible: boolean = false;

  partsDisplay: { value: string | null, slotId: 'SNP_1' | 'SNP_2' | 'SNP_3' }[] = [
    { value: null, slotId: 'SNP_1' },
    { value: null, slotId: 'SNP_2' },
    { value: null, slotId: 'SNP_3' }
  ];

  constructor() { }

  ngOnInit(): void {
    // console.log('[QrScanComp] ngOnInit - Initial currentVehicle:', this.currentVehicle ? JSON.stringify(this.currentVehicle) : 'null');
    this.updateUIFromVehicle();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['currentVehicle']) {
      // console.log('[QrScanComp] ngOnChanges - currentVehicle changed. New value:', this.currentVehicle ? JSON.stringify(this.currentVehicle) : 'null');
      this.updateUIFromVehicle();
    }
  }

  private updateUIFromVehicle(): void {
    this.hideMessage();
    console.log('[QrScanComp] updateUIFromVehicle CALLED. Input currentVehicle:', this.currentVehicle ? JSON.stringify(this.currentVehicle) : 'null');
    if (this.currentVehicle) {
      this.partsDisplay = [
        { value: this.currentVehicle.snp_1, slotId: 'SNP_1' },
        { value: this.currentVehicle.snp_2, slotId: 'SNP_2' },
        { value: this.currentVehicle.snp_3, slotId: 'SNP_3' }
      ];
      console.log('[QrScanComp] updateUIFromVehicle - partsDisplay AFTER update:', JSON.stringify(this.partsDisplay));

      if (this.currentVehicle.status === 'completee') {
        this.showLocalMessage(`🎉 Véhicule ${this.currentVehicle.snv} est complet!`, 'success');
        this.vehicleDisplayCompleted.emit(this.currentVehicle.snv);
      } else if (this.currentVehicle.status === 'interrompue') {
        this.showLocalMessage(`⏸️ Production ${this.currentVehicle.snv} interrompue.`, 'info');
      } else if (this.currentVehicle.status === 'en_cours') {
        this.hideMessage(); // Clear message if now in progress
      }
    } else {
      // Reset partsDisplay when currentVehicle is null
      this.partsDisplay = [
        { value: null, slotId: 'SNP_1' },
        { value: null, slotId: 'SNP_2' },
        { value: null, slotId: 'SNP_3' }
      ];
      console.log('[QrScanComp] updateUIFromVehicle - currentVehicle was NULL, partsDisplay reset.');
    }
  }

  showLocalMessage(text: string, type: 'success' | 'error' | 'info'): void {
    this.scanMessage = text;
    this.scanMessageType = type;
    this.isMessageVisible = true;
  }

  hideMessage(): void {
    this.isMessageVisible = false;
  }

  onInterrupt(): void {
    if (!this.currentVehicle || this.currentVehicle.status !== 'en_cours') return;
    this.productionInterrupted.emit(this.currentVehicle.snv);
  }

  onDeletePiece(slotId: 'SNP_1' | 'SNP_2' | 'SNP_3'): void {
    if (this.currentVehicle && this.currentVehicle.snv) {
      this.deletePieceRequested.emit({ snv: this.currentVehicle.snv, slotIdentifier: slotId });
    }
  }

  get isProductionActive(): boolean {
    return !!this.currentVehicle && this.currentVehicle.status === 'en_cours';
  }

  get isProductionComplete(): boolean {
    return !!this.currentVehicle && this.currentVehicle.status === 'completee';
  }

  get isProductionCompletable(): boolean {
    const isActive = this.isProductionActive;
    // Ensure partsDisplay is not null/undefined before calling .some()
    const hasNullPart = this.partsDisplay && this.partsDisplay.some(p => p.value === null); // CORRECTED CHECK
    const result = isActive && hasNullPart;

    console.log('[QrScanComp] isProductionCompletable ---');
    console.log('  > currentVehicle (in QrScanComp):', this.currentVehicle ? this.currentVehicle.status + ' | ' + this.currentVehicle.snv : 'null');
    console.log('  > isActive (in QrScanComp):', isActive);
    console.log('  > partsDisplay (in QrScanComp):', this.partsDisplay ? JSON.stringify(this.partsDisplay) : 'undefined/null');
    console.log('  > hasNullPart (in QrScanComp):', hasNullPart);
    console.log('  > FINAL isProductionCompletable RESULT (in QrScanComp):', result);
    console.log('--- [QrScanComp] End isProductionCompletable Check ---');
    return result;
  }

  getScannedCount(): number {
    if (!this.currentVehicle) return 0;
    // Ensure partsDisplay is not null/undefined
    return this.partsDisplay ? this.partsDisplay.filter(p => p.value !== null).length : 0;
  }
}