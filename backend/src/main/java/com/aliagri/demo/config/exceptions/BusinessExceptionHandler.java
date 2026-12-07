package com.aliagri.demo.config.exceptions;

import org.springframework.core.annotation.Order;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.server.ResponseStatusException;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Handles the French business errors thrown by the service layer as
 * ResponseStatusException (404 client/produit introuvable, 409 conflit de
 * stock, 400 entrée invalide). Keeps the HTTP status and puts the reason in
 * the JSON body so the frontend can display it.
 *
 * Response shape:
 * { "message": "Client introuvable." }
 */
@RestControllerAdvice
@Order(5)
public class BusinessExceptionHandler {

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, Object>> onResponseStatus(ResponseStatusException ex) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("message", ex.getReason() != null ? ex.getReason() : "Erreur.");
        return ResponseEntity.status(ex.getStatusCode()).body(body);
    }
}