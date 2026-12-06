package com.aliagri.demo.service.report;

import java.io.IOException;
import java.util.List;

/**
 * Renders register lines into a file. To support a new format (CSV, ...), add a
 * new @Component
 * implementing this interface: nothing else in the code has to change.
 */
public interface RegistreExporter {

    /** File extension and URL value, lower case: "pdf", "xlsx". */
    String format();

    String contentType();

    byte[] export(List<RegistreLine> lines) throws IOException;
}