package com.aliagri.demo.service;

import com.aliagri.demo.dto.providerdto.ProviderResponse;
import com.aliagri.demo.dto.purchasedto.PurchaseRequest;
import com.aliagri.demo.dto.purchasedto.PurchaseResponse;
import com.aliagri.demo.model.Product;
import com.aliagri.demo.model.Provider;
import com.aliagri.demo.model.Purchase;
import com.aliagri.demo.model.PurchaseItem;
import com.aliagri.demo.repository.ProductRepository;
import com.aliagri.demo.repository.ProviderRepository;
import com.aliagri.demo.repository.PurchaseRepository;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class PurchaseService {

    private final PurchaseRepository purchaseRepository;
    private final ProviderRepository providerRepository;
    private final ProductRepository productRepository;
    private final StockService stockService;

    @Transactional
    public PurchaseResponse createPurchase(PurchaseRequest request) {
        Provider provider = providerRepository.findById(request.providerId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Fournisseur introuvable."));

        Purchase purchase = new Purchase(provider);

        for (PurchaseRequest.PurchaseItemRequest itemReq : request.items()) {
            Product product = productRepository.findById(itemReq.productId())
                    .orElseThrow(() -> new ResponseStatusException(
                            HttpStatus.NOT_FOUND, "Produit introuvable."));

            PurchaseItem purchaseItem = new PurchaseItem(product, itemReq.quantity(), itemReq.price());
            purchase.addItem(purchaseItem);
        }

        Purchase savedPurchase = purchaseRepository.save(purchase);
        for (PurchaseItem item : savedPurchase.getItems()) {
            stockService.receive(item);
        }
        return mapToResponse(savedPurchase);
    }

    @Transactional
    public List<PurchaseResponse> getAllPurchases() {
        return purchaseRepository.findAll().stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    @Transactional
    public void deletePurchase(Long id) {
        Purchase purchase = purchaseRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Achat introuvable."));
        for (PurchaseItem item : purchase.getItems()) {
            stockService.cancelReceive(item);
        }
        purchaseRepository.delete(purchase);
    }

    private PurchaseResponse mapToResponse(Purchase purchase) {
        ProviderResponse providerDto = new ProviderResponse(
                purchase.getProvider().getId(),
                purchase.getProvider().getName(),
                purchase.getProvider().getPhone(),
                purchase.getProvider().getCreatedAt());

        List<PurchaseResponse.PurchaseItemDto> itemDtos = purchase.getItems().stream()
                .map(item -> new PurchaseResponse.PurchaseItemDto(
                        item.getId(),
                        item.getProduct().getName(),
                        item.getProduct().getLicenseNumber(),
                        item.getQuantity(),
                        item.getPrice()))
                .collect(Collectors.toList());

        return new PurchaseResponse(
                purchase.getId(),
                purchase.getPurchaseDate(),
                purchase.getTotalAmount(),
                providerDto,
                itemDtos);
    }
}