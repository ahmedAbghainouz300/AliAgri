package com.aliagri.demo.service;

import com.aliagri.demo.dto.unitdto.UnitRequest;
import com.aliagri.demo.model.Unit;
import com.aliagri.demo.repository.UnitRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
@RequiredArgsConstructor
public class UnitService {

    private final UnitRepository unitRepository;

    public List<Unit> getAll() {
        return unitRepository.findAll();
    }

    public Unit create(UnitRequest request) {
        if (unitRepository.findAll().stream().anyMatch(u -> u.getName().equalsIgnoreCase(request.name().trim()))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Une unité porte déjà ce nom.");
        }

        Unit unit = new Unit(request.name().trim());
        return unitRepository.save(unit);
    }

    public Unit update(Long id, UnitRequest request) {
        Unit existing = unitRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Unité introuvable."));

        if (unitRepository.findAll().stream()
                .anyMatch(u -> u.getName().equalsIgnoreCase(request.name().trim()) && !u.getId().equals(id))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Une unité porte déjà ce nom.");
        }

        existing.setName(request.name().trim());
        return unitRepository.save(existing);
    }

    public void delete(Long id) {
        if (!unitRepository.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Unité introuvable.");
        }
        unitRepository.deleteById(id);
    }
}