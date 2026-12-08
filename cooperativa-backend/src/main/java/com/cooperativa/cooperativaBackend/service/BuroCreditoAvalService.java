package com.cooperativa.cooperativaBackend.service;

import com.cooperativa.cooperativaBackend.dto.PerfilBuroManual;
import com.cooperativa.cooperativaBackend.exception.RecursoNoEncontradoException;
import com.cooperativa.cooperativaBackend.exception.ServicioNoDisponibleException;
import com.cooperativa.cooperativaBackend.exception.ValidacionException;
import com.cooperativa.cooperativaBackend.model.Cliente;
import com.cooperativa.cooperativaBackend.model.ConsultaBuro;
import com.cooperativa.cooperativaBackend.repository.ClienteRepository;
import com.cooperativa.cooperativaBackend.repository.ConsultaBuroRepository;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

@Service
public class BuroCreditoAvalService {
    private final ClienteRepository clientes;
    private final ConsultaBuroRepository consultas;
    private final ObjectMapper mapper;
    private final RestTemplate http;
    private final String url;
    private final String usuario;
    private final String clave;

    public BuroCreditoAvalService(
            ClienteRepository clientes, ConsultaBuroRepository consultas, ObjectMapper mapper,
            @Value("${AVAL_BURO_URL:}") String url,
            @Value("${AVAL_BURO_USER:}") String usuario,
            @Value("${AVAL_BURO_PASSWORD:}") String clave
    ) {
        this.clientes = clientes;
        this.consultas = consultas;
        this.mapper = mapper;
        this.url = url;
        this.usuario = usuario;
        this.clave = clave;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(5000);
        factory.setReadTimeout(10000);
        this.http = new RestTemplate(factory);
    }

    private Cliente cliente(Long clienteId) {
        return clientes.findById(clienteId).orElseThrow(() ->
                new RecursoNoEncontradoException("Cliente no encontrado con ID: " + clienteId));
    }

    public ConsultaBuro consultarAval(Long clienteId) {
        Cliente cliente = cliente(clienteId);
        if (cliente.getCedula() == null || !cliente.getCedula().matches("\\d{10}")) {
            throw new ValidacionException("El cliente debe tener una cédula ecuatoriana de 10 dígitos.");
        }
        if (url.isBlank() || usuario.isBlank() || clave.isBlank()) {
            throw new ServicioNoDisponibleException(
                    "El buró Aval aún no está configurado. Registre el perfil manualmente de forma temporal.");
        }
        URI destino;
        try {
            destino = URI.create(url);
        } catch (IllegalArgumentException exception) {
            throw new ServicioNoDisponibleException("La URL del buró Aval no es válida.");
        }
        if (!"https".equalsIgnoreCase(destino.getScheme())) {
            throw new ServicioNoDisponibleException("La URL del buró Aval debe usar HTTPS.");
        }

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.setBasicAuth(usuario, clave, StandardCharsets.UTF_8);
        Map<String, Object> body = Map.of(
                "origin", "webservice",
                "request", Map.of(
                        "codigoProducto", "D1360",
                        "datosEntrada", List.of(
                                Map.of("clave", "tipoIdentificacionSujeto", "valor", "C"),
                                Map.of("clave", "identificacionSujeto", "valor", cliente.getCedula()))));
        JsonNode respuesta;
        try {
            ResponseEntity<String> response = http.exchange(destino, HttpMethod.POST,
                    new HttpEntity<>(body, headers), String.class);
            respuesta = mapper.readTree(response.getBody());
        } catch (RuntimeException exception) {
            throw new ServicioNoDisponibleException(
                    "No se pudo consultar Aval Buró. Puede registrar el perfil manualmente de forma temporal.");
        }
        JsonNode datos = respuesta.path("result");
        if (datos.isMissingNode() || datos.isNull() || !datos.isObject()
                || "ERROR".equalsIgnoreCase(respuesta.path("status").asText())) {
            throw new ServicioNoDisponibleException(
                    "Aval Buró no devolvió un perfil válido. Puede registrarlo manualmente de forma temporal.");
        }

        return consultas.save(normalizar(clienteId, datos));
    }

    ConsultaBuro normalizar(Long clienteId, JsonNode datos) {
        ConsultaBuro consulta = new ConsultaBuro();
        consulta.setClienteId(clienteId);
        consulta.setFuente("AVAL");
        consulta.setScoreBuro(entero(primero(datos, "scoreFinanciero"), "score425"));
        consulta.setDeudaTotal(numero(primero(datos, "deudaVigenteTotal"), "totalDeuda"));
        consulta.setCuotaMensualTotal(numero(primero(datos, "gastoFinanciero"), "cuotaEstimadaTitular"));
        Double vencido = numero(primero(datos, "indicadoresDeuda"), "valorVencidoTotal");
        if (vencido == null) vencido = numero(primero(datos, "deudaVigenteTotal"), "valorVencido");
        consulta.setValorVencidoTotal(vencido);
        Integer maximo = null;
        JsonNode semaforo = datos.path("semaforoMaximoDiasVencido");
        if (semaforo.isArray()) {
            for (JsonNode item : semaforo) {
                Integer dias = entero(item, "diasVencido");
                if (dias != null) maximo = Math.max(maximo == null ? 0 : maximo, dias);
            }
        }
        consulta.setDiasMoraMaximos(maximo);
        validar(consulta);
        if (consulta.getScoreBuro() == null && consulta.getDeudaTotal() == null
                && consulta.getCuotaMensualTotal() == null && consulta.getDiasMoraMaximos() == null) {
            throw new ServicioNoDisponibleException("Aval Buró no devolvió datos útiles para este perfil.");
        }
        return consulta;
    }

    public ConsultaBuro registrarManual(Long clienteId, PerfilBuroManual entrada) {
        cliente(clienteId);
        if (entrada == null) throw new ValidacionException("Ingrese los datos del buró.");
        ConsultaBuro consulta = new ConsultaBuro();
        consulta.setClienteId(clienteId);
        consulta.setFuente("MANUAL");
        consulta.setScoreBuro(entrada.scoreBuro());
        consulta.setDeudaTotal(entrada.deudaTotal());
        consulta.setCuotaMensualTotal(entrada.cuotaMensualTotal());
        consulta.setValorVencidoTotal(entrada.valorVencidoTotal());
        consulta.setDiasMoraMaximos(entrada.diasMoraMaximos());
        validar(consulta);
        return consultas.save(consulta);
    }

    private void validar(ConsultaBuro consulta) {
        Integer score = consulta.getScoreBuro();
        if ((score == null && "MANUAL".equals(consulta.getFuente()))
                || (score != null && (score < 1 || score > 1000))) {
            throw new ValidacionException("El puntaje del buró debe estar entre 1 y 1000.");
        }
        if ("MANUAL".equals(consulta.getFuente()) &&
                (consulta.getDeudaTotal() == null || consulta.getCuotaMensualTotal() == null
                || consulta.getDiasMoraMaximos() == null)) {
            throw new ValidacionException("Ingrese deuda, cuota mensual y días máximos de mora.");
        }
        if ((consulta.getDeudaTotal() != null && !finitoNoNegativo(consulta.getDeudaTotal()))
                || (consulta.getCuotaMensualTotal() != null && !finitoNoNegativo(consulta.getCuotaMensualTotal()))
                || (consulta.getValorVencidoTotal() != null
                    && !finitoNoNegativo(consulta.getValorVencidoTotal()))
                || (consulta.getDiasMoraMaximos() != null && consulta.getDiasMoraMaximos() < 0)) {
            throw new ValidacionException("Los valores financieros y días de mora deben ser positivos o cero.");
        }
    }

    private boolean finitoNoNegativo(Double valor) {
        return valor != null && Double.isFinite(valor) && valor >= 0;
    }

    private JsonNode primero(JsonNode datos, String campo) {
        JsonNode nodo = datos.path(campo);
        return nodo.isArray() && !nodo.isEmpty() ? nodo.get(0) : nodo;
    }

    private Double numero(JsonNode nodo, String campo) {
        JsonNode valor = nodo.path(campo);
        if (valor.isNumber()) return valor.doubleValue();
        if (!valor.isTextual()) return null;
        try { return Double.parseDouble(valor.asText().trim()); }
        catch (NumberFormatException exception) { return null; }
    }

    private Integer entero(JsonNode nodo, String campo) {
        Double valor = numero(nodo, campo);
        return valor != null && Double.isFinite(valor) && valor >= 0 && valor % 1 == 0
                && valor <= Integer.MAX_VALUE ? valor.intValue() : null;
    }
}
