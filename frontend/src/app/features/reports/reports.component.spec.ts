// import { ComponentFixture, TestBed } from '@angular/core/testing';
// import { provideHttpClient } from '@angular/common/http';
// import {
//   HttpTestingController,
//   provideHttpClientTesting,
// } from '@angular/common/http/testing';
// import { provideNoopAnimations } from '@angular/platform-browser/animations';

// import { ReportsComponent } from './reports.component';

// describe('ReportsComponent', () => {
//   let component: ReportsComponent;
//   let fixture: ComponentFixture<ReportsComponent>;
//   let http: HttpTestingController;

//   beforeEach(async () => {
//     await TestBed.configureTestingModule({
//       imports: [ReportsComponent],
//       providers: [
//         provideHttpClient(),
//         provideHttpClientTesting(),
//         provideNoopAnimations(),
//       ],
//     }).compileComponents();

//     http = TestBed.inject(HttpTestingController);
//     fixture = TestBed.createComponent(ReportsComponent);
//     component = fixture.componentInstance;
//     fixture.detectChanges(); // ngOnInit -> first request
//   });

//   afterEach(() => {
//     http.verify();
//   });

//   it('should create and load the report once', () => {
//     expect(component).toBeTruthy();
//     http.expectOne((r) => r.url === '/api/reports/data').flush([]);
//   });

//   it('should send the dates and the search text', () => {
//     http.expectOne((r) => r.url === '/api/reports/data').flush([]);

//     component.search = 'herbicide';
//     component.setFrom(new Date(2026, 10, 1));

//     const req = http.expectOne((r) => r.url === '/api/reports/data');
//     expect(req.request.params.get('startDate')).toBe('2026-11-01');
//     expect(req.request.params.get('search')).toBe('herbicide');
//     expect(req.request.params.has('endDate')).toBeFalse();
//     req.flush([]);
//   });

//   it('should compute the totals', () => {
//     http
//       .expectOne((r) => r.url === '/api/reports/data')
//       .flush([
//         {
//           id: 1,
//           type: 'VENTE',
//           date: '2026-11-13',
//           partyName: 'A',
//           partyId: '1',
//           productName: 'P',
//           licenseNumber: 'L',
//           unit: 'L',
//           quantity: 1,
//           price: 10,
//           totalAmount: 10,
//         },
//         {
//           id: 2,
//           type: 'ACHAT',
//           date: '2026-11-12',
//           partyName: 'B',
//           partyId: '2',
//           productName: 'P',
//           licenseNumber: 'L',
//           unit: 'L',
//           quantity: 2,
//           price: 5,
//           totalAmount: 10,
//         },
//         {
//           id: 3,
//           type: 'VENTE',
//           date: '2026-11-11',
//           partyName: 'C',
//           partyId: '3',
//           productName: 'P',
//           licenseNumber: 'L',
//           unit: 'L',
//           quantity: 3,
//           price: 5,
//           totalAmount: 15,
//         },
//       ]);
//     expect(component.totalSales).toBe(25);
//     expect(component.totalPurchases).toBe(10);
//   });

//   it('should send the active filters on the Excel export', () => {
//     http.expectOne((r) => r.url === '/api/reports/data').flush([]);

//     component.search = 'fournisseur B';
//     component.setFrom(new Date(2026, 10, 1));
//     component.setTo(new Date(2026, 10, 30));
//     http.expectOne((r) => r.url === '/api/reports/data').flush([]);
//     http.expectOne((r) => r.url === '/api/reports/data').flush([]);

//     component.downloadExcel();

//     const req = http.expectOne((r) => r.url === '/api/reports/excel');
//     expect(req.request.params.get('startDate')).toBe('2026-11-01');
//     expect(req.request.params.get('endDate')).toBe('2026-11-30');
//     expect(req.request.params.get('search')).toBe('fournisseur B');
//     expect(req.request.responseType).toBe('blob');
//     req.flush(new Blob());
//   });

//   it('should send the active filters on the PDF export', () => {
//     http.expectOne((r) => r.url === '/api/reports/data').flush([]);

//     component.search = 'fournisseur B';
//     component.setFrom(new Date(2026, 10, 1));
//     http.expectOne((r) => r.url === '/api/reports/data').flush([]);

//     component.downloadPdf();

//     const req = http.expectOne((r) => r.url === '/api/reports/pdf');
//     expect(req.request.params.get('startDate')).toBe('2026-11-01');
//     expect(req.request.params.get('search')).toBe('fournisseur B');
//     expect(req.request.params.has('endDate')).toBeFalse();
//     expect(req.request.responseType).toBe('blob');
//     req.flush(new Blob());
//   });
// });
