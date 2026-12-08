package com.cooperativa.cooperativaBackend.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.Map;
import org.junit.jupiter.api.Test;

class BuroCreditoSimuladoServiceTest {

    private final BuroCreditoSimuladoService servicio = new BuroCreditoSimuladoService();

    @Test
    void mismaCedulaConDistintosIdsConservaPerfil() {
        Map<String, Object> primera = servicio.consultar(1L, "0123456789");
        Map<String, Object> segunda = servicio.consultar(2L, "0123456789");

        for (String campo : new String[] {
                "scoreBuro", "deudaTotal", "cuotaMensualTotal",
                "creditosActivos", "diasMoraMaximos", "estadoReferencial", "sinHistorial"
        }) {
            assertEquals(primera.get(campo), segunda.get(campo), campo);
        }

        assertEquals(true, primera.get("simulado"));
        assertEquals(1, primera.get("escalaMinima"));
        assertEquals(1000, primera.get("escalaMaxima"));
        assertEquals(BuroCreditoSimuladoService.clasificarPuntaje((int) primera.get("scoreBuro")),
                primera.get("nivelScore"));
        assertEquals(BuroCreditoSimuladoService.clasificarPago((int) primera.get("diasMoraMaximos")),
                primera.get("comportamientoPago"));
        assertEquals(false, primera.get("sinHistorial"));
        assertTrue((int) primera.get("scoreBuro") >= 350);
        assertTrue((int) primera.get("scoreBuro") <= 950);
        assertTrue((double) primera.get("deudaTotal") >= 0);
        assertTrue((double) primera.get("cuotaMensualTotal") >= 0);
        assertTrue(!primera.containsKey("ingresosMensuales"));
        assertTrue(!primera.containsKey("empresa"));
    }

    @Test
    void todasLasCedulasObtienenPerfilCompleto() {
        for (int i = 0; i < 1000; i++) {
            Map<String, Object> perfil = servicio.consultar(1L, String.format("%010d", i));
            assertEquals(false, perfil.get("sinHistorial"));
            assertTrue((int) perfil.get("scoreBuro") >= 350);
            assertTrue((double) perfil.get("deudaTotal") > 0);
            assertTrue((double) perfil.get("cuotaMensualTotal") > 0);
        }
    }

    @Test
    void clasificaLosLimitesDelPuntajeYLaMora() {
        assertEquals("MALO", BuroCreditoSimuladoService.clasificarPuntaje(399));
        assertEquals("MEDIO", BuroCreditoSimuladoService.clasificarPuntaje(400));
        assertEquals("MEDIO", BuroCreditoSimuladoService.clasificarPuntaje(699));
        assertEquals("BUENO", BuroCreditoSimuladoService.clasificarPuntaje(700));
        assertEquals("AL_DIA", BuroCreditoSimuladoService.clasificarPago(0));
        assertEquals("ATRASOS", BuroCreditoSimuladoService.clasificarPago(30));
        assertEquals("MORA", BuroCreditoSimuladoService.clasificarPago(31));
    }
}
