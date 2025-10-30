// src/app/services/production.service.ts
import { Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError, map } from 'rxjs/operators';

export type CarType = 'BJI' | 'LJI' | 'HJF';

export interface Vehicle {
  id?: number;
  snv: string;
  car_type: CarType;      // As it comes from DB
  type_voiture?: CarType; // For frontend component consistency, map car_type to this
  status: 'en_cours' | 'interrompue' | 'completee';
  date_creation_snv: string | Date;
  date_completion_snv?: string | Date | null;
  user_id?: number;
  snp_1: string | null;
  snp_2: string | null;
  snp_3: string | null;
}
export interface DeletePieceResponse {
  success: boolean;
  message: string;
  vehicleStatus?: 'en_cours' | 'interrompue' | 'completee'; // To update vehicle status on frontend
}


// Response from backend for resume might be nested
export interface ResumeResponse {
  vehicle: Vehicle | null;
  message: string;
}
// Response from backend for start might be just the vehicle
export interface StartProductionResponse extends Vehicle {}


@Injectable({
  providedIn: 'root'
})
export class ProductionService {
  private apiUrl = 'http://localhost:3000/api/production';

  constructor(private http: HttpClient) { }

  startProduction(type: CarType): Observable<StartProductionResponse> {
    return this.http.post<StartProductionResponse>(`${this.apiUrl}/start`, { carType: type })
      .pipe(
        map(vehicle => ({ ...vehicle, type_voiture: vehicle.car_type })), // Map car_type
        catchError(this.handleError)
      );
  }

  scanPiece(snv: string, qrCodeData: string): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/scan`, { snv, qrCodeData })
      .pipe(catchError(this.handleError));
  }

  interruptProduction(snv: string): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/interrupt`, { snv })
      .pipe(catchError(this.handleError));
  }

  resumeProduction(type: CarType): Observable<ResumeResponse> {
    return this.http.post<ResumeResponse>(`${this.apiUrl}/resume`, { carType: type })
      .pipe(
        map(response => {
          if (response.vehicle) {
            return {
              ...response,
              vehicle: { ...response.vehicle, type_voiture: response.vehicle.car_type }
            };
          }
          return response;
        }),
        catchError(this.handleError)
      );
  }

  getProductionHistory(): Observable<Vehicle[]> {
    return this.http.get<Vehicle[]>(`${this.apiUrl}/history`)
      .pipe(
        map(vehicles => vehicles.map(v => ({ ...v, type_voiture: v.car_type }))), // Map car_type for all
        catchError(this.handleError)
      );
  }

  private handleError(error: HttpErrorResponse): Observable<never> {
    let errorMessage = 'An unknown error occurred!';
    if (error.error instanceof ErrorEvent) {
      errorMessage = `Client-side error: ${error.error.message}`;
    } else {
      errorMessage = `Server-side error Code: ${error.status}\nMessage: ${error.error?.message || error.message || 'Server error'}`;
    }
    console.error("Full error object:", error);
    console.error("Processed error message for UI:", errorMessage);
    return throwError(() => new Error(error.error?.message || error.message || 'Something bad happened; please try again later.'));
  }
  deleteScannedPiece(snv: string, slotIdentifier: 'SNP_1' | 'SNP_2' | 'SNP_3'): Observable<DeletePieceResponse> {
    return this.http.post<DeletePieceResponse>(`${this.apiUrl}/delete-piece`, { snv, slotIdentifier })
      .pipe(catchError(this.handleError));
  }
}
