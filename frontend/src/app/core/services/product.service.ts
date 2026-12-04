import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface Product {
  id?: number;
  name: string;
  licenseNumber: string;
  unitId?: number;
  unitName?: string;
  stockQuantity: number;
  categoryId?: number;
  categoryName?: string;
  createdAt?: string;
}

export interface Category {
  id: number;
  name: string;
}

export interface Unit {
  id: number;
  name: string;
}

export interface StockLot {
  id: number;
  source: 'PURCHASE' | 'OPENING' | 'ADJUSTMENT';
  providerName: string | null;
  receivedDate: string;
  batchNumber: string | null;
  expiryDate: string | null;
  initialQuantity: number;
  remainingQuantity: number;
  unitCost: number | null;
}

export interface ProductStock {
  productId: number;
  name: string;
  licenseNumber: string | null;
  category: string | null;
  unit: string | null;
  totalStock: number;
  averageCost: number | null;
  stockValue: number;
  tiers: {
    unitCost: number | null;
    remainingQuantity: number;
    lotCount: number;
  }[];
  lots: StockLot[];
}

@Injectable({
  providedIn: 'root',
})
export class ProductService {
  private http = inject(HttpClient);
  private apiUrl = '/api/products';

  getProducts(): Observable<Product[]> {
    return this.http.get<Product[]>(this.apiUrl);
  }

  getAvailableStock(productId: number): Observable<ProductStock> {
    return this.http.get<ProductStock>(`${this.apiUrl}/${productId}/stock`, {
      params: { onlyAvailable: 'true' },
    });
  }

  createProduct(product: Product): Observable<Product> {
    return this.http.post<Product>(this.apiUrl, product);
  }

  updateProduct(id: number, product: Product): Observable<Product> {
    return this.http.put<Product>(`${this.apiUrl}/${id}`, product);
  }

  deleteProduct(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}
