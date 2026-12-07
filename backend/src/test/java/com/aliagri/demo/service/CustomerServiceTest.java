package com.aliagri.demo.service;

import com.aliagri.demo.dto.customerdto.CustomerRequest;
import com.aliagri.demo.dto.customerdto.CustomerResponse;
import com.aliagri.demo.model.Customer;
import com.aliagri.demo.repository.CustomerRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CustomerServiceTest {

    @Mock
    private CustomerRepository customerRepository;

    @InjectMocks
    private CustomerService customerService;

    @Test
    void getById_missing_is404_withFrenchMessage() {
        when(customerRepository.findById(42L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> customerService.getById(42L))
                .isInstanceOfSatisfying(ResponseStatusException.class, e -> {
                    assertThat(e.getStatusCode().value()).isEqualTo(404);
                    assertThat(e.getReason()).contains("Client introuvable");
                });
    }

    @Test
    void update_missing_is404_andDoesNotSave() {
        when(customerRepository.findById(42L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> customerService.update(42L,
                new CustomerRequest("X", "CIN", "Addr")))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatusCode().value()).isEqualTo(404));

        verify(customerRepository, never()).save(any());
    }

    @Test
    void delete_missing_is404_andDoesNotDelete() {
        when(customerRepository.findById(42L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> customerService.delete(42L))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatusCode().value()).isEqualTo(404));

        verify(customerRepository, never()).delete(any());
    }

    @Test
    void create_persistsAndMapsToResponse() {
        Customer saved = new Customer("Ali", "CIN1", "Addr");
        saved.setId(10L);
        when(customerRepository.save(any(Customer.class))).thenReturn(saved);

        CustomerResponse response = customerService.create(new CustomerRequest("Ali", "CIN1", "Addr"));

        assertThat(response.id()).isEqualTo(10L);
        assertThat(response.name()).isEqualTo("Ali");
        assertThat(response.idCardNumber()).isEqualTo("CIN1");
    }
}