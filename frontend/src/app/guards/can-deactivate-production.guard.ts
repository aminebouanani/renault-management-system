import { Injectable } from '@angular/core';
import { CanDeactivate, ActivatedRouteSnapshot, RouterStateSnapshot, UrlTree } from '@angular/router';
import { Observable } from 'rxjs';
// ProductionComponent will be imported by the component using the guard, not directly by the guard itself
// The component needs to implement this interface
export interface CanComponentDeactivate {
  canDeactivate: () => Observable<boolean | UrlTree> | Promise<boolean | UrlTree> | boolean | UrlTree;
}

@Injectable({
  providedIn: 'root',
})
export class CanDeactivateProductionGuard implements CanDeactivate<CanComponentDeactivate> {
  canDeactivate(
    component: CanComponentDeactivate, // This is the instance of ProductionComponent
    currentRoute: ActivatedRouteSnapshot,
    currentState: RouterStateSnapshot,
    nextState?: RouterStateSnapshot
  ): Observable<boolean | UrlTree> | Promise<boolean | UrlTree> | boolean | UrlTree {
    console.log('[Guard] CanDeactivateProductionGuard: Checking if can deactivate...');
    // If the component doesn't have a canDeactivate method, allow deactivation by default
    if (!component.canDeactivate) {
      console.log('[Guard] Component does not have canDeactivate method. Allowing navigation.');
      return true;
    }
    return component.canDeactivate();
  }
}