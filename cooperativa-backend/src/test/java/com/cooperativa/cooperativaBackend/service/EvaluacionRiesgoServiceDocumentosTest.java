package com.cooperativa.cooperativaBackend.service;

import com.cooperativa.cooperativaBackend.model.Documento;
import com.cooperativa.cooperativaBackend.repository.DocumentoRepository;
import com.cooperativa.cooperativaBackend.repository.EvaluacionRiesgoRepository;
import com.cooperativa.cooperativaBackend.repository.SolicitudRepository;
import com.cooperativa.cooperativaBackend.repository.UsuarioRepository;
import java.time.LocalDateTime;
import java.util.List;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class EvaluacionRiesgoServiceDocumentosTest {
    private static Documento documento(String tipo, LocalDateTime carga) {
        Documento documento = new Documento();
        documento.setTipoDocumento(tipo);
        documento.setFechaCarga(carga);
        return documento;
    }

    @Test
    void exigeActualizarUnDocumentoVencidoYReconoceLaNuevaVersion() {
        DocumentoRepository repositorio = mock(DocumentoRepository.class);
        EvaluacionRiesgoService servicio = new EvaluacionRiesgoService(
                mock(EvaluacionRiesgoRepository.class), mock(SolicitudRepository.class),
                repositorio, mock(IaRiesgoService.class), mock(UsuarioRepository.class),
                mock(NotificacionService.class));
        LocalDateTime ahora = LocalDateTime.now();
        Documento cedulaVencida = documento("Cédula", ahora.minusMonths(6).minusDays(1));
        Documento certificado = documento("Certificado de votación", ahora.minusDays(1));
        Documento ingresos = documento("Respaldo de ingresos o ventas", ahora.minusDays(1));

        when(repositorio.findBySolicitudId(1L)).thenReturn(List.of(cedulaVencida, certificado, ingresos));
        assertFalse(servicio.documentacionCompleta(1L));

        Documento cedulaActualizada = documento("Cédula", ahora.minusMinutes(1));
        when(repositorio.findBySolicitudId(1L)).thenReturn(
                List.of(cedulaVencida, certificado, ingresos, cedulaActualizada));
        assertTrue(servicio.documentacionCompleta(1L));
    }

    @Test
    void noAceptaUnDocumentoSinFechaDeCarga() {
        Documento sinFecha = documento("Cédula", null);
        assertFalse(sinFecha.isVigente());
    }

    @Test
    void calculaSeisMesesDeCalendarioInclusoAlFinalDelMes() {
        Documento cargado = documento("Cédula", LocalDateTime.of(2026, 8, 31, 10, 0));
        assertEquals(LocalDateTime.of(2027, 2, 28, 10, 0), cargado.getFechaVencimiento());
    }
}
