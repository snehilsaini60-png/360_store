import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SharedProduct } from './shared-product';

describe('SharedProduct', () => {
  let component: SharedProduct;
  let fixture: ComponentFixture<SharedProduct>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SharedProduct]
    })
    .compileComponents();

    fixture = TestBed.createComponent(SharedProduct);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
