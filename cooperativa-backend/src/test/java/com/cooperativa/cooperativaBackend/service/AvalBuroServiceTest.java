package com.cooperativa.cooperativaBackend.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import com.cooperativa.cooperativaBackend.exception.ServicioNoDisponibleException;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class AvalBuroServiceTest {

    @Test
    void extraeSoloLosIndicadoresNecesariosDelInforme() {
        Map<String, Object> respuesta = Map.of(
                "responseCode", "A200",
                "result", Map.of(
                        "scoreFinanciero", List.of(Map.of("score425", 700, "nombreSujeto", "No divulgar")),
                        "deudaVigenteTotal", List.of(Map.of("totalDeuda", 1200.50)),
                        "gastoFinanciero", List.of(Map.of("cuotaEstimadaTitular", 85.25)),
                        "indicadoresDeuda", List.of(Map.of("valorVencidoTotal", 0))
                )
        );

        Map<String, Object> resumen = AvalBuroService.resumirRespuesta(5L, respuesta);

        assertEquals(false, resumen.get("simulado"));
        assertEquals(700, resumen.get("scoreBuro"));
        assertEquals("BUENO", resumen.get("nivelScore"));
        assertEquals("AL_DIA", resumen.get("comportamientoPago"));
        assertEquals(1200.50, resumen.get("deudaTotal"));
        assertEquals(85.25, resumen.get("cuotaMensualTotal"));
        assertEquals(false, resumen.containsKey("nombreSujeto"));
    }

    @Test
    void errorInternoDeAvalNoSePresentaComoInforme() {
        ServicioNoDisponibleException error = assertThrows(ServicioNoDisponibleException.class,
                () -> AvalBuroService.resumirRespuesta(5L,
                        Map.of("responseCode", "A500", "message", "Error interno")));
        assertEquals(true, error.getMessage().contains("A500"));
    }

    @Test
    void rechazoPorIpIndicaElHttpExterno() {
        assertEquals(true, AvalBuroService.mensajeError(403, "").contains("HTTP 403"));
    }

    @Test
    void aceptaElCampoScoreQueDevuelveElAmbienteQa() {
        Map<String, Object> respuesta = Map.of(
                "responseCode", "A200",
                "result", Map.of("scoreFinanciero", List.of(Map.of("score", 650, "tipoScore", "QA")))
        );

        Map<String, Object> resumen = AvalBuroService.resumirRespuesta(3L, respuesta);
        assertEquals(650, resumen.get("scoreBuro"));
        assertEquals("MEDIO", resumen.get("nivelScore"));
    }
}
