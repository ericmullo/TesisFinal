package com.cooperativa.cooperativaBackend.service;

import com.cooperativa.cooperativaBackend.exception.ServicioNoDisponibleException;
import com.cooperativa.cooperativaBackend.exception.ValidacionException;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

@Service
public class AvalBuroService {

    private final RestClient client;
    private final String url;
    private final String usuario;
    private final String clave;

    public AvalBuroService(
            @Value("${AVAL_BURO_URL:https://api-test.avalburo.com/services/V8/getWebService}") String url,
            @Value("${AVAL_BURO_USUARIO:}") String usuario,
            @Value("${AVAL_BURO_CLAVE:}") String clave
    ) {
        if (!url.startsWith("https://api-test.avalburo.com/")) {
            throw new IllegalArgumentException("El servicio Aval solo admite la URL de pruebas.");
        }
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(10));
        factory.setReadTimeout(Duration.ofSeconds(30));
        client = RestClient.builder().requestFactory(factory).build();
        this.url = url;
        this.usuario = usuario;
        this.clave = clave;
    }

    public boolean disponible() {
        return !usuario.isBlank() && !clave.isBlank();
    }

    public Map<String, Object> consultar(Long clienteId, String cedula) {
        if (!disponible()) {
            throw new ServicioNoDisponibleException(
                    "Aval Buró no tiene credenciales configuradas en este servidor de pruebas.", null);
        }
        if (cedula == null || !cedula.matches("\\d{10}")) {
            throw new ValidacionException("El cliente necesita una cédula ecuatoriana de 10 dígitos para consultar Aval.");
        }

        Map<String, Object> entrada = Map.of(
                "origin", "webservice",
                "request", Map.of(
                        "codigoProducto", "D1360",
                        "datosEntrada", List.of(
                                Map.of("clave", "tipoIdentificacionSujeto", "valor", "C"),
                                Map.of("clave", "identificacionSujeto", "valor", cedula)
                        )
                )
        );

        try {
            @SuppressWarnings("unchecked")
            Map<String, Object> respuesta = client.post()
                    .uri(url)
                    .headers(headers -> headers.setBasicAuth(usuario, clave))
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(entrada)
                    .retrieve()
                    .body(Map.class);
            return resumirRespuesta(clienteId, respuesta);
        } catch (RestClientResponseException exception) {
            int estado = exception.getStatusCode().value();
            String codigo = "";
            try {
                String cuerpo = exception.getResponseBodyAsString();
                if (cuerpo.contains("A504")) codigo = "A504";
                else if (cuerpo.contains("A500")) codigo = "A500";
            } catch (RuntimeException ignored) {
                // No se expone la respuesta completa del proveedor.
            }
            throw new ServicioNoDisponibleException(
                    mensajeError(estado, codigo), exception);
        } catch (RestClientException exception) {
            throw new ServicioNoDisponibleException(
                    "No se pudo conectar con Aval Buró. Puede continuar con los datos declarados y reintentar.", exception);
        }
    }

    static Map<String, Object> resumirRespuesta(Long clienteId, Map<String, Object> respuesta) {
        if (respuesta == null) {
            throw new ServicioNoDisponibleException("Aval Buró no devolvió una respuesta.", null);
        }
        String codigo = String.valueOf(respuesta.getOrDefault("responseCode", ""));
        String estado = String.valueOf(respuesta.getOrDefault("status", ""));
        if ((!codigo.isBlank() && !"A200".equals(codigo)) ||
                (codigo.isBlank() && !"OK".equalsIgnoreCase(estado))) {
            throw new ServicioNoDisponibleException(mensajeError(200, codigo), null);
        }

        Map<String, Object> datos = mapa(respuesta.get("result"));
        if (datos.isEmpty()) {
            throw new ServicioNoDisponibleException("Aval Buró no entregó datos crediticios para esta consulta.", null);
        }
        Integer score = entero(primero(datos, "scoreFinanciero").get("score425"));
        Double deuda = decimal(primero(datos, "deudaVigenteTotal").get("totalDeuda"));
        Double cuota = decimal(primero(datos, "gastoFinanciero").get("cuotaEstimadaTitular"));
        Double vencido = decimal(primero(datos, "indicadoresDeuda").get("valorVencidoTotal"));
        if (vencido == null) {
            vencido = decimal(primero(datos, "deudaVigenteTotal").get("valorVencido"));
        }

        Map<String, Object> resumen = new LinkedHashMap<>();
        resumen.put("clienteId", clienteId);
        resumen.put("proveedor", "AVAL_BURO_QA");
        resumen.put("simulado", false);
        resumen.put("sinHistorial", score == null && deuda == null && cuota == null && vencido == null);
        resumen.put("scoreBuro", score);
        resumen.put("escalaMinima", 1);
        resumen.put("escalaMaxima", 1000);
        resumen.put("nivelScore", score == null ? null : BuroCreditoSimuladoService.clasificarPuntaje(score));
        resumen.put("comportamientoPago", vencido == null ? "SIN_DATOS" : vencido > 0 ? "MORA" : "AL_DIA");
        resumen.put("deudaTotal", deuda);
        resumen.put("cuotaMensualTotal", cuota);
        resumen.put("valorVencidoTotal", vencido);
        resumen.put("fechaConsulta", LocalDateTime.now());
        return resumen;
    }

    private static String mensajeError(int http, String codigo) {
        if (http == 401 || "A401".equals(codigo) || "A402".equals(codigo)) {
            return "Aval Buró rechazó la autenticación del entorno de pruebas. Revise las credenciales del servidor.";
        }
        if ("A504".equals(codigo) || http == 504) {
            return "Aval Buró agotó el tiempo de consulta (A504). Intente de nuevo más tarde.";
        }
        if ("A500".equals(codigo) || http >= 500) {
            return "Aval Buró informó un error interno (A500). Intente de nuevo más tarde.";
        }
        if ("A406".equals(codigo) || "A407".equals(codigo) || "A408".equals(codigo)) {
            return "Aval Buró no habilitó el producto D1360 para esta cuenta de pruebas (" + codigo + ").";
        }
        return "Aval Buró no completó la consulta" + (codigo.isBlank() ? "." : " (" + codigo + ").");
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> mapa(Object valor) {
        return valor instanceof Map<?, ?> mapa ? (Map<String, Object>) mapa : Map.of();
    }

    private static Map<String, Object> primero(Map<String, Object> datos, String segmento) {
        Object valor = datos.get(segmento);
        if (valor instanceof List<?> lista && !lista.isEmpty()) return mapa(lista.get(0));
        return mapa(valor);
    }

    private static Double decimal(Object valor) {
        try {
            return valor == null ? null : Double.valueOf(String.valueOf(valor));
        } catch (NumberFormatException exception) {
            return null;
        }
    }

    private static Integer entero(Object valor) {
        Double numero = decimal(valor);
        if (numero == null || numero < 1 || numero > 1000) return null;
        return numero.intValue();
    }
}
