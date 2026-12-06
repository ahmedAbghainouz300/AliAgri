package com.aliagri.demo.service.report;

public record ExportedFile(byte[] content, String filename, String contentType) {
}