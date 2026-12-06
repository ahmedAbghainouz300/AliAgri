package com.aliagri.demo.service.report;

import com.openhtmltopdf.bidi.support.ICUBidiReorderer;
import com.openhtmltopdf.bidi.support.ICUBidiSplitter;
import com.openhtmltopdf.outputdevice.helper.BaseRendererBuilder.FontStyle;
import com.openhtmltopdf.outputdevice.helper.BaseRendererBuilder.TextDirection;
import com.openhtmltopdf.pdfboxout.PdfRendererBuilder;
import org.springframework.stereotype.Component;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.time.format.DateTimeFormatter;
import java.util.List;

/**
 * Renders the register as a PDF. The page layout (CSS + headings) lives in
 * resources/reports/registre-pdf.html; this class only injects the table rows.
 */
@Component
public class RegistrePdfExporter implements RegistreExporter {

    private static final String TEMPLATE_PATH = "/reports/registre-pdf.html";
    private static final String ROWS_PLACEHOLDER = "<!--ROWS-->";
    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    /** The table is padded with blank rows up to this many rows. */
    private static final int MIN_ROWS = 8;

    /** Blank rows always left at the end of the table for handwritten entries. */
    private static final int TRAILING_BLANK_ROWS = 2;

    private final String template = loadTemplate();

    @Override
    public String format() {
        return "pdf";
    }

    @Override
    public String contentType() {
        return "application/pdf";
    }

    @Override
    public byte[] export(List<RegistreLine> lines) throws IOException {
        String html = template.replace(ROWS_PLACEHOLDER, buildRows(lines));

        ByteArrayOutputStream out = new ByteArrayOutputStream();
        PdfRendererBuilder builder = new PdfRendererBuilder();
        builder.useFastMode();

        // Arabic RTL and character shaping support
        builder.useUnicodeBidiSplitter(new ICUBidiSplitter.ICUBidiSplitterFactory());
        builder.useUnicodeBidiReorderer(new ICUBidiReorderer());

        // Keep the document LTR; Arabic elements have their own RTL direction.
        builder.defaultTextDirection(TextDirection.LTR);

        // Same family, two weights: regular (400) and bold (700)
        registerFont(builder, "/fonts/NotoSansArabic-Regular.ttf", 400);
        registerFont(builder, "/fonts/NotoSansArabic-Bold.ttf", 700);

        builder.withHtmlContent(html, null);
        builder.toStream(out);
        builder.run();

        return out.toByteArray();
    }

    // ---------------------------------------------------------------------
    // Rows
    // ---------------------------------------------------------------------
    private String buildRows(List<RegistreLine> lines) {
        StringBuilder rows = new StringBuilder();

        for (RegistreLine line : lines) {
            rows.append("<tr>");

            RegistreLine.SaleEntry s = line.sale();
            if (s != null) {
                cell(rows, s.buyerIdCard(), null);
                cell(rows, s.buyerName(), null);
                cell(rows, s.quantityLabel(), null);
                cell(rows, s.licenseNumber(), null);
                cell(rows, s.productName(), "small");
                cell(rows, s.date() == null ? "" : DATE.format(s.date()), null);
            } else {
                emptyCells(rows, 6);
            }

            RegistreLine.PurchaseEntry p = line.purchase();
            if (p != null) {
                cell(rows, p.sellerName(), "small");
                cell(rows, p.quantityLabel(), null);
                cell(rows, p.licenseNumber(), null);
                cell(rows, p.productName(), "small");
                cell(rows, p.date() == null ? "" : DATE.format(p.date()), null);
            } else {
                emptyCells(rows, 5);
            }

            rows.append("</tr>\n");
        }

        // Blank rows at the end, like the paper register
        int blankRows = Math.max(TRAILING_BLANK_ROWS, MIN_ROWS - lines.size());
        for (int i = 0; i < blankRows; i++) {
            rows.append("<tr>");
            emptyCells(rows, 11);
            rows.append("</tr>\n");
        }

        return rows.toString();
    }

    private void cell(StringBuilder html, Object value, String cssClass) {
        html.append(cssClass == null ? "<td>" : "<td class=\"" + cssClass + "\">")
                .append(escape(value))
                .append("</td>");
    }

    private void emptyCells(StringBuilder html, int count) {
        html.append("<td></td>".repeat(count));
    }

    /** Escapes text for XHTML and strips characters that are illegal in XML 1.0. */
    private String escape(Object value) {
        if (value == null) {
            return "";
        }
        String text = String.valueOf(value)
                .replaceAll("[\\x00-\\x08\\x0B\\x0C\\x0E-\\x1F\\uFFFE\\uFFFF]", "");
        return text
                .replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;")
                .replace("'", "&#39;");
    }

    // ---------------------------------------------------------------------
    // Resources
    // ---------------------------------------------------------------------
    private void registerFont(PdfRendererBuilder builder, String path, int weight) throws IOException {
        if (getClass().getResource(path) == null) {
            throw new IOException("Font not found on classpath: " + path
                    + " (expected in src/main/resources" + path + ")");
        }
        builder.useFont(() -> getClass().getResourceAsStream(path), "NotoSansArabic", weight, FontStyle.NORMAL, true);
    }

    private static String loadTemplate() {
        try (InputStream in = RegistrePdfExporter.class.getResourceAsStream(TEMPLATE_PATH)) {
            if (in == null) {
                throw new IllegalStateException("PDF template not found on classpath: " + TEMPLATE_PATH);
            }
            return new String(in.readAllBytes(), StandardCharsets.UTF_8);
        } catch (IOException e) {
            throw new IllegalStateException("Cannot read PDF template " + TEMPLATE_PATH, e);
        }
    }
}