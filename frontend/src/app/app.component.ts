import { Component, OnInit } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NavbarComponent } from './components/navbar/navbar.component';
import { CommonModule } from '@angular/common';
import { LOAD_WASM } from 'ngx-scanner-qrcode';
import { AuthService } from './services/auth.service'; // IMPORT AuthService

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    RouterOutlet,
    NavbarComponent
  ],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss']
})
export class AppComponent implements OnInit {
  title = 'production-tracker';
  private static wasmLoaded = false;

  // Inject AuthService and make it public for template access
  constructor(public authService: AuthService) {}

  ngOnInit(): void {
    if (typeof LOAD_WASM === 'function' && !AppComponent.wasmLoaded) {
      LOAD_WASM('assets/wasm/ngx-scanner-qrcode.wasm').subscribe(
        (loaded: boolean) => {
          if (loaded) {
            console.log('AppComponent: WASM Successfully Loaded.');
            AppComponent.wasmLoaded = true;
          } else {
            console.error('AppComponent: WASM loading failed.');
          }
        },
        (error: any) => {
          console.error('AppComponent: Error loading WASM.', error);
        }
      );
    } else if (AppComponent.wasmLoaded) {
      // console.log('AppComponent: WASM already loaded.');
    }
  }
}