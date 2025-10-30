import { TestBed } from '@angular/core/testing';

import { ProductionService } from './vehicule.service';

describe('VehiculeService', () => {
  let service: VehiculeService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(VehiculeService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
