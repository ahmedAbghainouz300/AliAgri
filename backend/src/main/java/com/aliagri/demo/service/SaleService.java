package com.aliagri.demo.service;

import com.aliagri.demo.dto.customerdto.CustomerResponse;
import com.aliagri.demo.dto.saledto.SaleRequest;
import com.aliagri.demo.dto.saledto.SaleResponse;
import com.aliagri.demo.model.Customer;
import com.aliagri.demo.model.Product;
import com.aliagri.demo.model.Sale;
import com.aliagri.demo.model.SaleItem;
import com.aliagri.demo.repository.CustomerRepository;
import com.aliagri.demo.repository.ProductRepository;
import com.aliagri.demo.repository.SaleRepository;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class SaleService {

        private final SaleRepository saleRepository;
        private final CustomerRepository customerRepository;
        private final ProductRepository productRepository;
        private final StockService stockService;

        @Transactional
        public SaleResponse createSale(SaleRequest request) {
                Customer customer = customerRepository.findById(request.customerId())
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND, "Client introuvable."));

                Sale sale = new Sale(customer);

                for (SaleRequest.SaleItemRequest itemReq : request.items()) {
                        Product product = productRepository.findById(itemReq.productId())
                                        .orElseThrow(() -> new ResponseStatusException(
                                                        HttpStatus.NOT_FOUND, "Produit introuvable."));

                        if (!product.isActive()) {
                                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                                                "Ce produit est archivé et ne peut pas être vendu.");
                        }
                        SaleItem saleItem = new SaleItem(product, itemReq.quantity(), itemReq.price());
                        sale.addItem(saleItem);
                }

                Sale savedSale = saleRepository.save(sale);
                for (int i = 0; i < savedSale.getItems().size(); i++) {
                        SaleItem savedItem = savedSale.getItems().get(i);
                        SaleRequest.SaleItemRequest itemRequest = request.items().get(i);
                        List<StockService.LotPick> picks = itemRequest.allocations() == null
                                        ? List.of()
                                        : itemRequest.allocations().stream()
                                                        .map(a -> new StockService.LotPick(a.lotId(), a.quantity()))
                                                        .toList();
                        stockService.allocate(savedItem, picks);
                }
                return mapToResponse(savedSale);
        }

        @Transactional
        public List<SaleResponse> getAllSales() {
                return saleRepository.findAllWithDetails().stream()
                                .map(this::mapToResponse)
                                .collect(Collectors.toList());
        }

        @Transactional
        public SaleResponse getSaleById(Long id) {
                Sale sale = saleRepository.findById(id)
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND, "Vente introuvable."));
                return mapToResponse(sale);
        }

        @Transactional
        public void deleteSale(Long id) {
                Sale sale = saleRepository.findById(id)
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND, "Vente introuvable."));
                if (!sale.isCancelled()) {
                        stockService.restoreSale(sale);
                        sale.setCancelled(true);
                        saleRepository.save(sale);
                }
        }

        private SaleResponse mapToResponse(Sale sale) {
                CustomerResponse customerResponse = new CustomerResponse(
                                sale.getCustomer().getId(),
                                sale.getCustomer().getName(),
                                sale.getCustomer().getIdCardNumber(),
                                sale.getCustomer().getAddress());

                List<SaleResponse.SaleItemDto> itemDtos = sale.getItems().stream()
                                .map(item -> new SaleResponse.SaleItemDto(
                                                item.getId(),
                                                item.getProductNameSnapshot(),
                                                item.getLicenseNumberSnapshot(),
                                                item.getQuantity(),
                                                item.getPrice()))
                                .collect(Collectors.toList());

                return new SaleResponse(
                                sale.getId(),
                                sale.getSaleDate(),
                                sale.getTotalAmount(),
                                customerResponse,
                                itemDtos);
        }
}