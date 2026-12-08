package com.cooperativa.cooperativaBackend.service;

import com.cooperativa.cooperativaBackend.dto.PerfilBuroManual;
import com.cooperativa.cooperativaBackend.exception.ValidacionException;
import com.cooperativa.cooperativaBackend.model.ConsultaBuro;
import com.cooperativa.cooperativaBackend.repository.ClienteRepository;
import com.cooperativa.cooperativaBackend.repository.ConsultaBuroRepository;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class BuroCreditoManualServiceTest {
    private final ClienteRepository clientes = mock(ClienteRepository.class);
    private final ConsultaBuroRepository consultas = mock(ConsultaBuroRepository.class);
    private final BuroCreditoManualService servicio = new BuroCreditoManualService(clientes, consultas);

    @Test
    void registraPerfilManualConComportamientoDerivado() {
        when(clientes.existsById(5L)).thenReturn(true);
        when(consultas.save(any(ConsultaBuro.class))).thenAnswer(invocacion -> invocacion.getArgument(0));

        ConsultaBuro perfil = servicio.registrar(5L, new PerfilBuroManual(700, 1200.0, 80.0, 0.0, 0));

        assertEquals("MANUAL", perfil.getFuente());
        assertEquals(5L, perfil.getClienteId());
        assertEquals("BUENO", perfil.getNivelScore());
        assertEquals("AL_DIA", perfil.getComportamientoPago());
    }

    @Test
    void rechazaPuntajeFueraDeEscala() {
        when(clientes.existsById(5L)).thenReturn(true);
        assertThrows(ValidacionException.class,
                () -> servicio.registrar(5L, new PerfilBuroManual(1001, null, null, null, null)));
    }

    @Test
    void respetaLosLimitesYLosDiasDeMora() {
        assertEquals("MALO", ConsultaBuro.clasificarScore(399));
        assertEquals("MEDIO", ConsultaBuro.clasificarScore(400));
        assertEquals("MEDIO", ConsultaBuro.clasificarScore(699));
        assertEquals("BUENO", ConsultaBuro.clasificarScore(700));
        assertEquals("SIN_DATOS", ConsultaBuro.clasificarPago(null, null));
        assertEquals("ATRASOS", ConsultaBuro.clasificarPago(15, 0.0));
        assertEquals("MORA", ConsultaBuro.clasificarPago(31, 0.0));
    }
}
