package com.aliagri.demo.service;

import com.aliagri.demo.dto.categorydto.CategoryRequest;
import com.aliagri.demo.model.Category;
import com.aliagri.demo.repository.CategoryRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
@RequiredArgsConstructor
public class CategoryService {

    private final CategoryRepository categoryRepository;

    public List<Category> getAll() {
        return categoryRepository.findAll();
    }

    public Category create(CategoryRequest request) {
        // Check for duplicate name to prevent 500 constraint errors
        if (categoryRepository.findAll().stream().anyMatch(c -> c.getName().equalsIgnoreCase(request.name().trim()))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Une catégorie porte déjà ce nom.");
        }

        Category category = new Category(request.name().trim(), request.description());
        return categoryRepository.save(category);
    }

    public Category update(Long id, CategoryRequest request) {
        Category existing = categoryRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Catégorie introuvable."));

        if (categoryRepository.findAll().stream()
                .anyMatch(c -> c.getName().equalsIgnoreCase(request.name().trim()) && !c.getId().equals(id))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Une catégorie porte déjà ce nom.");
        }

        existing.setName(request.name().trim());
        existing.setDescription(request.description());
        return categoryRepository.save(existing);
    }

    public void delete(Long id) {
        if (!categoryRepository.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Catégorie introuvable.");
        }
        categoryRepository.deleteById(id);
    }
}