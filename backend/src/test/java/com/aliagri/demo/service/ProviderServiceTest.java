package com.aliagri.demo.service;

import com.aliagri.demo.dto.providerdto.ProviderRequest;
import com.aliagri.demo.dto.providerdto.ProviderResponse;
import com.aliagri.demo.model.Provider;
import com.aliagri.demo.repository.ProviderRepository;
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
class ProviderServiceTest {

    @Mock
    private ProviderRepository providerRepository;

    @InjectMocks
    private ProviderService providerService;

    @Test
    void getById_missing_is404_withFrenchMessage() {
        when(providerRepository.findById(42L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> providerService.getById(42L))
                .isInstanceOfSatisfying(ResponseStatusException.class, e -> {
                    assertThat(e.getStatusCode().value()).isEqualTo(404);
                    assertThat(e.getReason()).contains("Fournisseur introuvable");
                });
    }

    @Test
    void update_missing_is404_andDoesNotSave() {
        when(providerRepository.findById(42L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> providerService.update(42L, new ProviderRequest("X", "06")))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatusCode().value()).isEqualTo(404));

        verify(providerRepository, never()).save(any());
    }

    @Test
    void create_persistsAndMapsToResponse() {
        Provider saved = new Provider("Fournisseur A", "0600000000");
        saved.setId(7L);
        when(providerRepository.save(any(Provider.class))).thenReturn(saved);

        ProviderResponse response = providerService.create(new ProviderRequest("Fournisseur A", "0600000000"));

        assertThat(response.id()).isEqualTo(7L);
        assertThat(response.name()).isEqualTo("Fournisseur A");
        assertThat(response.phone()).isEqualTo("0600000000");
    }
}