// src/app/components/production/production.component.ts
import { Component, OnInit, ViewChild, AfterViewInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, NavigationStart, NavigationEnd, NavigationCancel, NavigationError, UrlTree } from '@angular/router'; // Import Router, NavigationStart
import { Subject, Subscription, Observable } from 'rxjs';
import { takeUntil, filter } from 'rxjs/operators'; // Import filter

import { QrScannerComponent as AppQrScannerDisplayComponent } from '../qr-scanner/qr-scanner.component'; // Adjust path as needed
import { ProductionService, CarType, Vehicle,  DeletePieceResponse } from '../../vehicule.service'; // Adjust path, ensure Vehicle is exported
import { CanComponentDeactivate } from '../../guards/can-deactivate-production.guard'; // Adjust path
import {
  NgxScannerQrcodeService,
  ScannerQRCodeSelectedFiles,
  NgxScannerQrcodeComponent as NgxScannerQrcodeCameraComponent,
  ScannerQRCodeConfig,
  ScannerQRCodeResult
} from 'ngx-scanner-qrcode';

@Component({
  selector: 'app-production',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    AppQrScannerDisplayComponent, // Ensure this is standalone and imported
    NgxScannerQrcodeCameraComponent
  ],
  templateUrl: './production.component.html',
  styleUrls: ['./production.component.scss']
})
export class ProductionComponent implements OnInit, AfterViewInit, OnDestroy , CanComponentDeactivate{
  @ViewChild(AppQrScannerDisplayComponent) qrScannerDisplay!: AppQrScannerDisplayComponent;

  private _qrScannerCamera!: NgxScannerQrcodeCameraComponent;
  @ViewChild('actionScanner') set actionScanner(scanner: NgxScannerQrcodeCameraComponent) {
    if (scanner && (!this._qrScannerCamera || this._qrScannerCamera !== scanner)) {
      this.unsubscribeFromCameraData();
      this._qrScannerCamera = scanner;
      this.subscribeToCameraData();
    } else if (!scanner && this._qrScannerCamera) {
      this.unsubscribeFromCameraData();
      this._qrScannerCamera = scanner;
    }
  }
  get qrScannerCamera(): NgxScannerQrcodeCameraComponent {
    return this._qrScannerCamera;
  }

  private destroy$ = new Subject<void>();
  private cameraDataSubscription: Subscription | null = null;
  private routerSubscription: Subscription | undefined; // For router events

  carTypes: CarType[] = ['BJI', 'LJI', 'HJF'];
  selectedCarType: CarType = this.carTypes[0];
  qrCodeInputForScan: string = '';

  currentVehicle: Vehicle | null = null; // Use Vehicle interface
  isStartingProduction: boolean = false;
  isResumingProduction: Record<CarType, boolean> = { BJI: false, LJI: false, HJF: false };
  isProcessingScanAction: boolean = false;
  isInterrupting: boolean = false; // Used to prevent double interrupt on destroy

  workflowMessage: string = '';
  workflowMessageType: 'success' | 'error' | 'info' = 'info';
  isWorkflowMessageVisible: boolean = false;

  showCameraScanner: boolean = false;
  isCameraOrFileScanInProgress: boolean = false;

  public scannerConfig: ScannerQRCodeConfig = {
    constraints: { video: { width: { ideal: 300 }, height: { ideal: 250 }, facingMode: 'environment' }, audio: false }
  };

  constructor(
    private productionService: ProductionService,
    private ngxScannerService: NgxScannerQrcodeService,
    private cdr: ChangeDetectorRef,
    private router: Router // Inject Router
  ) {}

  ngOnInit(): void {
    console.log('[ProdComp] ProductionComponent: ngOnInit INITIALIZING'); // Clear marker

    // Single subscription to router events
    this.routerSubscription = this.router.events.pipe(
      takeUntil(this.destroy$) // Automatically unsubscribes when destroy$ emits
    ).subscribe((event: any) => { // Use 'any' to catch all event types initially
      // Log basic info for all router events
      // Use optional chaining for properties that might not exist on all event types
      console.log(
        `[ProdComp] Router Event: ${event.constructor.name}, ID: ${event.id}, URL: ${event.url || (event.urlAfterRedirects || 'N/A')}`
      );

      if (event instanceof NavigationStart) {
        console.log(`  [ProdComp] >> NAVIGATION START TO URL: ${event.url}, TRIGGER: ${event.navigationTrigger}, ID: ${event.id}`);
      } else if (event instanceof NavigationEnd) {
        console.log(`  [ProdComp] << NAVIGATION ENDED AT URL: ${event.urlAfterRedirects}, ID: ${event.id}`);
      } else if (event instanceof NavigationCancel) {
        console.log(`  [ProdComp] !! NAVIGATION CANCELLED: ${event.reason}, ID: ${event.id}`);
      } else if (event instanceof NavigationError) {
        console.log(`  [ProdComp] XX NAVIGATION ERROR: ${event.error}, URL: ${event.url}, ID: ${event.id}`);
      }
    });
    
  }

  ngAfterViewInit(): void {
    console.log('ProductionComponent: ngAfterViewInit completed.');
  }

  ngOnDestroy(): void {
    console.log('ProductionComponent: ngOnDestroy - Cleaning up...');

    // Check if there's an active production that isn't already being interrupted
    if (this.currentVehicle && this.currentVehicle.status === 'en_cours' && !this.isInterrupting) {
      console.log(`ProductionComponent: Component destroying with active production ${this.currentVehicle.snv}. Attempting to interrupt via service.`);
      // This is a "fire-and-forget" call. We don't block destruction for the response.
      // The service call itself should be robust.
      this.productionService.interruptProduction(this.currentVehicle.snv)
        .pipe(takeUntil(this.destroy$)) // Manage the HTTP subscription itself
        .subscribe({
          next: () => console.log(`ProductionComponent: Interruption request for ${this.currentVehicle?.snv} sent on destroy.`),
          error: (err) => console.error(`ProductionComponent: Error sending interruption request for ${this.currentVehicle?.snv} on destroy:`, err)
        });
    }

    this.destroy$.next();
    this.destroy$.complete();

    this.unsubscribeFromCameraData();
    if (this._qrScannerCamera && this._qrScannerCamera.isStart) {
      console.log('ProductionComponent: Stopping camera on destroy.');
      this._qrScannerCamera.stop();
    }
    if (this.routerSubscription) {
      this.routerSubscription.unsubscribe();
    }
    console.log('ProductionComponent: Cleanup finished.');
  }

  private subscribeToCameraData(): void {
    if (this._qrScannerCamera && this._qrScannerCamera.data && (!this.cameraDataSubscription || this.cameraDataSubscription.closed)) {
      this.cameraDataSubscription = this._qrScannerCamera.data
        .pipe(takeUntil(this.destroy$))
        .subscribe((resultsArray: ScannerQRCodeResult[]) => {
          if (resultsArray && resultsArray.length > 0 && resultsArray[0] && typeof resultsArray[0].value === 'string' && resultsArray[0].value.trim() !== '') {
            const scannedValue = resultsArray[0].value;
            Promise.resolve().then(() => {
                this.qrCodeInputForScan = scannedValue;
                this.showWorkflowMessage(`📷 QR Code Scanné (Caméra): ${scannedValue.substring(0, 30)}...`, 'info');
                if (this.showCameraScanner && this._qrScannerCamera.isStart) {
                    this._qrScannerCamera.stop();
                    this.showCameraScanner = false;
                }
            });
          }
        });
    }
  }

  private unsubscribeFromCameraData(): void {
    if (this.cameraDataSubscription && !this.cameraDataSubscription.closed) {
      this.cameraDataSubscription.unsubscribe();
      this.cameraDataSubscription = null;
    }
  }

  showWorkflowMessage(text: string, type: 'success' | 'error' | 'info', autoHide: boolean = true): void {
    this.workflowMessage = text;
    this.workflowMessageType = type;
    this.isWorkflowMessageVisible = true;
    if (autoHide && (type === 'info' || type === 'success')) {
      setTimeout(() => this.hideWorkflowMessage(), 4000);
    }
    Promise.resolve().then(() => {
        if (!(this.cdr as any)['destroyed']) { this.cdr.detectChanges(); }
    });
  }

  hideWorkflowMessage(): void {
    this.isWorkflowMessageVisible = false;
     Promise.resolve().then(() => {
        if (!(this.cdr as any)['destroyed']) { this.cdr.detectChanges(); }
    });
  }

  handleCameraError(errorEvent: any): void {
    let errorMessage = 'Erreur caméra: ';
    if (errorEvent) {
      if (typeof errorEvent === 'string') errorMessage += errorEvent;
      else if (errorEvent.name && errorEvent.message) errorMessage += `${errorEvent.name} - ${errorEvent.message}`;
      else if (errorEvent.message) errorMessage += errorEvent.message;
      else if (errorEvent.constructor && errorEvent.constructor.name !== 'Object') errorMessage += `Type ${errorEvent.constructor.name}`;
      else errorMessage += 'Erreur inconnue. Vérifiez la console.';
    } else errorMessage += 'Erreur inconnue.';
    this.showWorkflowMessage(errorMessage, 'error');
    console.error("Camera Error Event:", errorEvent);
  }

  onStartProduction(): void {
    if (this.isAnyLoadingStateActive || (this.currentVehicle && this.currentVehicle.status === 'en_cours')) {
      this.showWorkflowMessage(`⚠️ Une production (${this.currentVehicle?.snv}) est déjà en cours ou une action est en progression.`, 'error');
      return;
    }
    this.isStartingProduction = true;
    this.hideWorkflowMessage();
    if(this.qrScannerDisplay) this.qrScannerDisplay.hideMessage();
    this.cdr.detectChanges();

    this.productionService.startProduction(this.selectedCarType)
    .pipe(takeUntil(this.destroy$))
    .subscribe({
      next: (response: Vehicle) => { // Expect Vehicle type
        this.currentVehicle = { // Ensure all fields for Vehicle are present
          ...response, // Spread the response from backend
          snp_1: null, // Initialize SNPs if not sent by backend on start
          snp_2: null,
          snp_3: null,
          // type_voiture is mapped in service, car_type is from backend
        };
        this.showWorkflowMessage(`🚀 Production démarrée: ${this.currentVehicle.snv}`, 'success');
        this.qrCodeInputForScan = '';
      },
      error: (err: any) => {
        this.showWorkflowMessage(err.message || 'Erreur au démarrage.', 'error');
        // No need to set isStartingProduction = false here, complete block handles it
        this.isStartingProduction = false; // Explicitly reset here for clarity on error path
        if (!(this.cdr as any)['destroyed']) this.cdr.detectChanges();
      },
      complete: () => {
        if (this.isStartingProduction) {
          this.isStartingProduction = false;
          if (!(this.cdr as any)['destroyed']) this.cdr.detectChanges();
      }
    }
    });
  }

  // src/app/components/production/production.component.ts

// ... (other parts of the component) ...

onValidateScannedOrEnteredPiece(): void {
  if (this.isAnyLoadingStateActiveExcludingCurrent || !this.currentVehicle || !this.qrCodeInputForScan.trim() || this.currentVehicle.status !== 'en_cours') {
    let msg = 'Impossible de valider la pièce.';
    if (this.isAnyLoadingStateActiveExcludingCurrent) msg = 'Une autre opération est en cours.';
    else if (!this.currentVehicle || this.currentVehicle.status !== 'en_cours') msg = 'Aucune production active pour valider une pièce.';
    else if (!this.qrCodeInputForScan.trim()) msg = 'Veuillez entrer ou scanner les données du QR code.';
    if (this.qrScannerDisplay) this.qrScannerDisplay.showLocalMessage(msg, 'error');
    else this.showWorkflowMessage(msg, 'error');
    return;
  }

  this.isProcessingScanAction = true; // Set loading state
  if (this.qrScannerDisplay) this.qrScannerDisplay.hideMessage();
  this.hideWorkflowMessage(); // Good to hide global messages too before a new action
  this.cdr.detectChanges();

  this.productionService.scanPiece(this.currentVehicle.snv, this.qrCodeInputForScan.trim())
  .pipe(takeUntil(this.destroy$))
  .subscribe({
    next: (response: any) => {
      // This 'next' block will also be called if the backend responds with a JSON
      // that has, for example, { success: false, message: "Incompatible part" }
      // but the HTTP status itself was 200 OK.
      if (response.success && this.currentVehicle) {
        const updatedVehicleData = { ...this.currentVehicle };
        if (response.slot_filled === 1) updatedVehicleData.snp_1 = response.snp;
        if (response.slot_filled === 2) updatedVehicleData.snp_2 = response.snp;
        if (response.slot_filled === 3) updatedVehicleData.snp_3 = response.snp;

        if (response.vehicle_completed) {
          updatedVehicleData.status = 'completee';
          updatedVehicleData.date_completion_snv = new Date().toISOString();
        }
        this.currentVehicle = updatedVehicleData;
      }

      // Display message (could be success from backend, or a "soft" error like "slot filled")
      if (this.qrScannerDisplay) this.qrScannerDisplay.showLocalMessage(response.message, response.success ? 'success' : 'error');
      else this.showWorkflowMessage(response.message, response.success ? 'success' : 'error');

      if (response.vehicle_completed && this.currentVehicle && this.currentVehicle.status === 'completee') {
        this.showWorkflowMessage(`🎉 Production ${this.currentVehicle.snv} complétée avec succès!`, 'success', false);
      }

      // Decide when to clear input:
      // Option 1: Clear only on true success (part placed)
      if(response.success) {
          this.qrCodeInputForScan = '';
      }
      // Option 2: Always clear (even if backend returned success:false for a validation message)
      // this.qrCodeInputForScan = '';
    },
    error: (err: any) => {
      // This block handles HTTP level errors (4xx, 5xx) or errors explicitly thrown by `throwError` in service
      const errorMessage = err.message || 'Erreur inconnue lors de la validation.';
      if (this.qrScannerDisplay) this.qrScannerDisplay.showLocalMessage(errorMessage, 'error');
      else this.showWorkflowMessage(errorMessage, 'error');

      // !!! IMPORTANT: Reset loading state on error !!!
      this.isProcessingScanAction = false;
      // this.qrCodeInputForScan = ''; // Optionally clear input on hard error too
      if (!(this.cdr as any)['destroyed']) {
        this.cdr.detectChanges();
      }
    },
    complete: () => {
      // This block runs if the observable completes successfully (i.e., no HTTP error was thrown AND next completed)
      // It will run even if the backend response was { success: false, message: "..." } as long as HTTP was 200 OK.
      this.isProcessingScanAction = false;
      if (!(this.cdr as any)['destroyed']) {
        this.cdr.detectChanges();
      }
    }
  });
}

  onResumeProduction(type: CarType): void {
     if (this.isAnyLoadingStateActive || (this.currentVehicle && this.currentVehicle.status === 'en_cours')) {
      this.showWorkflowMessage(`⚠️ Une production (${this.currentVehicle?.snv}) est déjà en cours ou une action est en progression.`, 'error');
      return;
    }
    this.isResumingProduction[type] = true;
    this.hideWorkflowMessage();
    if (this.qrScannerDisplay) this.qrScannerDisplay.hideMessage();
    if (!(this.cdr as any)['destroyed']) { // Ensure cdr is not destroyed
        this.cdr.detectChanges(); // Show spinner immediately
    }

    this.productionService.resumeProduction(type)
    .pipe(takeUntil(this.destroy$))
    .subscribe({
      next: (response: {vehicle: Vehicle | null, message: string}) => { // Expect specific response type
        if (response.vehicle) {
          this.currentVehicle = response.vehicle; // Service maps car_type to type_voiture
          this.showWorkflowMessage(`▶️ Production reprise: ${this.currentVehicle.snv}`, 'success');
          this.qrCodeInputForScan = '';
        } else {
          this.showWorkflowMessage(response.message || `Aucune production ${type} à reprendre.`, 'info');
          this.currentVehicle = null;
        }
      },
      error: (err: any) => {
        this.isResumingProduction[type] = false; // <<< EXPLICITLY RESET ON ERROR
        this.showWorkflowMessage(err.message || 'Erreur lors de la reprise.', 'error');
        this.currentVehicle = null;
        if (!(this.cdr as any)['destroyed']) {
            this.cdr.detectChanges(); // Ensure UI updates after error and flag change
        }
      },
      complete: () => {
        this.isResumingProduction[type] = false;
        if (!(this.cdr as any)['destroyed']) {
            this.cdr.detectChanges();
        }
      }
    });
  }

  // Called by child qr-scanner-display when user clicks "Interrupt"
  handleProductionInterrupted(snv: string): void {
    if (this.isAnyLoadingStateActiveExcludingCurrent || !this.currentVehicle || this.currentVehicle.snv !== snv || this.currentVehicle.status !== 'en_cours') return;

    this.isInterrupting = true; // Set flag
    this.cdr.detectChanges();
    this.productionService.interruptProduction(snv)
    .pipe(takeUntil(this.destroy$))
    .subscribe({
      next: (res: any) => {
        if(res.success && this.currentVehicle) {
          this.currentVehicle = { ...this.currentVehicle, status: 'interrompue' };
          this.showWorkflowMessage(`⏸️ Production ${snv} interrompue.`, 'info');
        } else {
          this.showWorkflowMessage(res.message || `Échec de l'interruption.`, 'error');
        }
      },
      error: (err: any) => {
        this.showWorkflowMessage(err.message || `Erreur lors de l'interruption.`, 'error');
      },
      complete: () => {
        this.isInterrupting = false; // Reset flag
        if (!(this.cdr as any)['destroyed']) this.cdr.detectChanges();
      }
    });
  }

  // Called by child qr-scanner-display
  handleVehicleDisplayCompleted(snv: string): void {
     if (this.currentVehicle && this.currentVehicle.snv === snv && this.currentVehicle.status === 'completee') {
        if(!this.isWorkflowMessageVisible || this.workflowMessageType !== 'success' || !this.workflowMessage.includes(snv)){
             this.showWorkflowMessage(`🎉 Production ${snv} complétée! Prêt pour la suite.`, 'success', false);
        }
    }
  }

  clearCurrentProductionAndPrepareNew(): void {
    this.currentVehicle = null;
    this.qrCodeInputForScan = '';
    if (this._qrScannerCamera && this._qrScannerCamera.isStart) {
      this._qrScannerCamera.stop();
    }
    this.showCameraScanner = false;
    this.showWorkflowMessage('Prêt pour une nouvelle production.', 'info');
    if(this.qrScannerDisplay) this.qrScannerDisplay.hideMessage();
  }

  toggleCameraScannerView(): void {
    this.showCameraScanner = !this.showCameraScanner;
    if (this.showCameraScanner) {
      setTimeout(() => {
        if (this._qrScannerCamera && !this._qrScannerCamera.isStart) {
          this._qrScannerCamera.start();
        }
        if (!(this.cdr as any)['destroyed']) this.cdr.detectChanges();
      }, 0);
    } else {
      if (this._qrScannerCamera && this._qrScannerCamera.isStart) {
        this._qrScannerCamera.stop();
      }
    }
    if (!(this.cdr as any)['destroyed']) this.cdr.detectChanges();
  }

  onQrCodeFileSelected(event: Event): void {
    const element = event.currentTarget as HTMLInputElement;
    const files: FileList | null = element.files;

    if (files && files.length > 0) {
      this.isCameraOrFileScanInProgress = true;
      this.hideWorkflowMessage();
      const filesArray = Array.from(files);
      this.ngxScannerService.loadFilesToScan(filesArray, this.scannerConfig)
      .pipe(takeUntil(this.destroy$))
      .subscribe(
        (selectedFiles: ScannerQRCodeSelectedFiles[]) => {
          element.value = ''; // Clear file input
          if (selectedFiles && selectedFiles.length > 0 && selectedFiles[0].data && selectedFiles[0].data.length > 0) {
            const firstQrCodeResult: ScannerQRCodeResult = selectedFiles[0].data[0];
            if (firstQrCodeResult && firstQrCodeResult.value) {
              this.qrCodeInputForScan = firstQrCodeResult.value;
              this.showWorkflowMessage(`🖼️ QR Code Scanné (Fichier): ${firstQrCodeResult.value.substring(0,30)}...`, 'info');
            } else this.showWorkflowMessage("QR code trouvé dans le fichier mais sans valeur lisible.", 'error');
          } else this.showWorkflowMessage("Aucun QR code trouvé ou lisible dans le fichier.", 'error');
          // No need to set isCameraOrFileScanInProgress = false here, complete block handles it
        },
        (error: any) => {
          element.value = '';
          console.error("File Scan Error (service):", error);
          this.handleCameraError(error);
        },
        () => { // Complete block
            this.isCameraOrFileScanInProgress = false;
            if (!(this.cdr as any)['destroyed']) this.cdr.detectChanges();
        }
      );
    }
  }
  handleDeletePieceRequested(event: { snv: string, slotIdentifier: 'SNP_1' | 'SNP_2' | 'SNP_3' }): void {
    if (!this.currentVehicle || this.currentVehicle.snv !== event.snv) return;
    if (this.currentVehicle.status !== 'en_cours' && this.currentVehicle.status !== 'interrompue') {
        this.showWorkflowMessage('Les pièces ne peuvent être supprimées que si la production est en cours ou interrompue.', 'error');
        return;
    }

    // Simple confirm, you might want a more robust modal
    if (!confirm(`Êtes-vous sûr de vouloir supprimer la pièce de la position ${event.slotIdentifier.replace('SNP_', 'Pièce ')}?`)) {
      return;
    }

    this.isProcessingScanAction = true; // Reuse a general loading flag or create a new one
    this.cdr.detectChanges();

    this.productionService.deleteScannedPiece(event.snv, event.slotIdentifier)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response: DeletePieceResponse) => {
          if (response.success && this.currentVehicle) {
            const updatedVehicle = { ...this.currentVehicle };
            if (event.slotIdentifier === 'SNP_1') updatedVehicle.snp_1 = null;
            else if (event.slotIdentifier === 'SNP_2') updatedVehicle.snp_2 = null;
            else if (event.slotIdentifier === 'SNP_3') updatedVehicle.snp_3 = null;

            // If backend indicates status changed (e.g., from 'completee' to 'en_cours')
            if (response.vehicleStatus) {
                updatedVehicle.status = response.vehicleStatus;
                if (updatedVehicle.status === 'en_cours') { // If it became 'en_cours' from 'completee'
                    updatedVehicle.date_completion_snv = null;
                }
            }
            this.currentVehicle = updatedVehicle;
            this.showWorkflowMessage(response.message, 'success');
          } else {
            this.showWorkflowMessage(response.message || 'Échec de la suppression de la pièce.', 'error');
          }
        },
        error: (err: any) => {
          this.showWorkflowMessage(err.message || 'Erreur lors de la suppression de la pièce.', 'error');
        },
        complete: () => {
          this.isProcessingScanAction = false;
          if (!(this.cdr as any)['destroyed']) this.cdr.detectChanges();
        }
      });
  }
   canDeactivate(): Observable<boolean | UrlTree> | Promise<boolean | UrlTree> | boolean | UrlTree {
    console.log('[ProdComp] Strict canDeactivate. Current Vehicle Status:', this.currentVehicle?.status);
    console.log('[ProdComp] isInterrupting flag:', this.isInterrupting);

    if (this.currentVehicle && this.currentVehicle.status === 'en_cours' && !this.isInterrupting) {
      // Instead of confirm, use alert to inform the user they MUST take action
      alert(
        `ATTENTION: Production for vehicle ${this.currentVehicle.snv} is currently 'In Progress'.\n\n` +
        `You must either COMPLETE this production or explicitly INTERRUPT it using the 'Interrupt Production' button before leaving this page.\n\n` +
        `Navigating away now is blocked to prevent data loss or an inconsistent state.`
      );
      console.log('[ProdComp] Strict CanDeactivate: Active production. Preventing navigation. User must use UI to interrupt/complete.');
      return false; // **** ALWAYS PREVENT NAVIGATION if production is 'en_cours' and not being interrupted ****
    }

    // If production is 'interrompue', 'completee', or no currentVehicle, or isInterrupting is true allow navigation.
    console.log('[ProdComp] Strict CanDeactivate: No active/non-interrupting production. Allowing navigation.');
    return true;
  }

  get isAnyLoadingStateActive(): boolean {
    return this.isStartingProduction ||
           Object.values(this.isResumingProduction).some(s => s) ||
           this.isProcessingScanAction ||
           this.isInterrupting ||
           this.isCameraOrFileScanInProgress ||
           (this._qrScannerCamera && this._qrScannerCamera.isLoading);
  }

  get isAnyLoadingStateActiveExcludingCurrent(): boolean {
    return this.isStartingProduction ||
           Object.values(this.isResumingProduction).some(s => s) ||
           this.isInterrupting || // Keep isInterrupting here for disable states
           this.isCameraOrFileScanInProgress ||
           (this._qrScannerCamera && this._qrScannerCamera.isLoading);
  }

  get canStartOrResumeNewProduction(): boolean {
    return !this.isAnyLoadingStateActive && (!this.currentVehicle || this.currentVehicle.status !== 'en_cours');
  }

  get canValidatePiece(): boolean {
    return !this.isAnyLoadingStateActive && // Check general loading state
           !!this.currentVehicle &&
           this.currentVehicle.status === 'en_cours' &&
           !!this.qrCodeInputForScan.trim() &&
           !!this.qrScannerDisplay && // Ensure child display is available
           this.qrScannerDisplay.isProductionCompletable; // And child says it's completable
  }
}