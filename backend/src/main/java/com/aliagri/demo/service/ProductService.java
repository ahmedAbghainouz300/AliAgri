package com.aliagri.demo.service;

import com.aliagri.demo.dto.productdto.ProductRequest;
import com.aliagri.demo.dto.productdto.ProductResponse;
import com.aliagri.demo.model.Category;
import com.aliagri.demo.model.Product;
import com.aliagri.demo.model.Unit;
import com.aliagri.demo.repository.CategoryRepository;
import com.aliagri.demo.repository.ProductRepository;
import com.aliagri.demo.repository.UnitRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
@RequiredArgsConstructor
public class ProductService {
    private final ProductRepository productRepository;
    private final CategoryRepository categoryRepository;
    private final UnitRepository unitRepository;
    private final StockService stockService;

    public List<ProductResponse> getAll() {
        return productRepository.findAll().stream().map(this::mapToResponse).toList();
    }

    public ProductResponse getById(Long id) {
        return mapToResponse(requireProduct(id));
    }

    @Transactional
    public ProductResponse create(ProductRequest request) {
        Unit unit = unitRepository.findById(request.unitId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Unité introuvable."));
        Category category = categoryRepository.findById(request.categoryId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Catégorie introuvable."));

        Product product = new Product(request.name(), request.licenseNumber(), unit,
                request.stockQuantity() == null ? java.math.BigDecimal.ZERO : request.stockQuantity(), category);
        Product saved = productRepository.save(product);
        stockService.openingStock(saved, saved.getStockQuantity());
        return mapToResponse(saved);
    }

    public ProductResponse update(Long id, ProductRequest request) {
        Product product = requireProduct(id);
        Unit unit = unitRepository.findById(request.unitId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Unité introuvable."));
        Category category = categoryRepository.findById(request.categoryId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Catégorie introuvable."));

        product.setName(request.name());
        product.setLicenseNumber(request.licenseNumber());
        product.setUnit(unit);
        product.setCategory(category);

        return mapToResponse(productRepository.save(product));
    }

    public void delete(Long id) {
        Product product = requireProduct(id);
        product.setActive(false);
        productRepository.save(product);
    }

    private Product requireProduct(Long id) {
        return productRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Produit introuvable."));
    }

    private ProductResponse mapToResponse(Product product) {
        return new ProductResponse(
                product.getId(),
                product.getName(),
                product.getLicenseNumber(),
                product.getUnit() != null ? product.getUnit().getId() : null,
                product.getUnit() != null ? product.getUnit().getName() : null,
                product.getStockQuantity(),
                product.getCategory() != null ? product.getCategory().getId() : null,
                product.getCategory() != null ? product.getCategory().getName() : null,
                product.getCreatedAt());
    }
}