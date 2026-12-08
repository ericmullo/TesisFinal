package com.cooperativa.cooperativaBackend.service;

import com.cooperativa.cooperativaBackend.dto.PerfilBuroManual;
import com.cooperativa.cooperativaBackend.exception.ValidacionException;
import com.cooperativa.cooperativaBackend.model.Cliente;
import com.cooperativa.cooperativaBackend.model.ConsultaBuro;
import com.cooperativa.cooperativaBackend.repository.ClienteRepository;
import com.cooperativa.cooperativaBackend.repository.ConsultaBuroRepository;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.ObjectMapper;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class BuroCreditoAvalServiceTest {
    private final ClienteRepository clientes = mock(ClienteRepository.class);
    private final ConsultaBuroRepository consultas = mock(ConsultaBuroRepository.class);
    private final ObjectMapper mapper = new ObjectMapper();
    private final BuroCreditoAvalService servicio = new BuroCreditoAvalService(
            clientes, consultas, mapper, "", "", "");

    @Test
    void extraeSoloPuntajeDeudaCuotaYMoraDeAval() {
        var datos = mapper.readTree("""
            {"scoreFinanciero":[{"score425":700,"nombreSujeto":"NO_GUARDAR"}],
             "deudaVigenteTotal":[{"totalDeuda":2500}],
             "gastoFinanciero":[{"cuotaEstimadaTitular":180.5}],
             "indicadoresDeuda":[{"valorVencidoTotal":30}],
             "semaforoMaximoDiasVencido":[{"diasVencido":"0"},{"diasVencido":"45"}],
             "datosContacto":[{"correo":"NO_GUARDAR"}]}
            """);

        ConsultaBuro perfil = servicio.normalizar(5L, datos);
        assertEquals("AVAL", perfil.getFuente());
        assertEquals(700, perfil.getScoreBuro());
        assertEquals("BUENO", perfil.getNivelScore());
        assertEquals(2500.0, perfil.getDeudaTotal());
        assertEquals(180.5, perfil.getCuotaMensualTotal());
        assertEquals(30.0, perfil.getValorVencidoTotal());
        assertEquals(45, perfil.getDiasMoraMaximos());
        assertEquals("MORA", perfil.getComportamientoPago());
    }

    @Test
    void respetaLosLimitesDelPuntaje() {
        ConsultaBuro perfil = new ConsultaBuro();
        perfil.setScoreBuro(399);
        assertEquals("MALO", perfil.getNivelScore());
        perfil.setScoreBuro(400);
        assertEquals("MEDIO", perfil.getNivelScore());
        perfil.setScoreBuro(699);
        assertEquals("MEDIO", perfil.getNivelScore());
        perfil.setScoreBuro(700);
        assertEquals("BUENO", perfil.getNivelScore());
    }

    @Test
    void rechazaPuntajeManualFueraDeEscala() {
        when(clientes.findById(5L)).thenReturn(Optional.of(new Cliente()));
        assertThrows(ValidacionException.class, () -> servicio.registrarManual(
                5L, new PerfilBuroManual(1001, 0.0, 0.0, 0.0, 0)));
        verify(consultas, never()).save(any());
    }

    @Test
    void exponeClasificacionYPermiteVincularIdEnSolicitud() {
        ConsultaBuro perfil = new ConsultaBuro();
        perfil.setScoreBuro(700);
        perfil.setDiasMoraMaximos(0);
        String json = mapper.writeValueAsString(perfil);
        assertTrue(json.contains("\"nivelScore\":\"BUENO\""));
        assertTrue(json.contains("\"comportamientoPago\":\"AL_DIA\""));

        var solicitud = mapper.readValue("{\"consultaBuro\":{\"id\":7}}",
                com.cooperativa.cooperativaBackend.model.Solicitud.class);
        assertEquals(7L, solicitud.getConsultaBuro().getId());
    }
}
