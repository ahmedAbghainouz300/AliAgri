package com.aliagri.demo.config.exceptions;

import org.springframework.core.annotation.Order;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Handles Bean Validation failures produced by @Valid on @RequestBody.
 * Highest priority so a specific validation error always wins over a
 * generic handler elsewhere.
 *
 * Response shape:
 * {
 * "message": "Certains champs sont invalides.",
 * "fields": { "customerId": "Le client est obligatoire.", ... }
 * }
 */
@RestControllerAdvice
@Order(1)
public class ValidationExceptionHandler {

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, Object>> onValidation(MethodArgumentNotValidException ex) {
        Map<String, String> fields = new LinkedHashMap<>();
        ex.getBindingResult().getFieldErrors().forEach(fe -> fields.putIfAbsent(fe.getField(), fe.getDefaultMessage()));

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("message", "Certains champs sont invalides.");
        body.put("fields", fields);
        return ResponseEntity.badRequest().body(body);
    }
}