package com.cooperativa.cooperativaBackend.service;

import com.cooperativa.cooperativaBackend.exception.ValidacionException;
import com.cooperativa.cooperativaBackend.model.Cliente;
import com.cooperativa.cooperativaBackend.model.ConsultaBuro;
import com.cooperativa.cooperativaBackend.model.Solicitud;
import com.cooperativa.cooperativaBackend.repository.ClienteRepository;
import com.cooperativa.cooperativaBackend.repository.ConsultaBuroRepository;
import com.cooperativa.cooperativaBackend.repository.EvaluacionRiesgoRepository;
import com.cooperativa.cooperativaBackend.repository.SolicitudRepository;
import com.cooperativa.cooperativaBackend.repository.UsuarioRepository;
import java.util.Optional;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.*;

class SolicitudServiceBuroTest {
    private final ClienteRepository clientes = mock(ClienteRepository.class);
    private final ConsultaBuroRepository consultas = mock(ConsultaBuroRepository.class);
    private final SolicitudRepository solicitudes = mock(SolicitudRepository.class);
    private final SolicitudService servicio = new SolicitudService(
            solicitudes, clientes, consultas, mock(EvaluacionRiesgoRepository.class),
            mock(UsuarioRepository.class), mock(NotificacionService.class), mock(EmailService.class));

    @Test
    void noPermiteCrearSolicitudSinConsulta() {
        when(clientes.findById(1L)).thenReturn(Optional.of(new Cliente()));
        assertThrows(ValidacionException.class, () -> servicio.crearSolicitud(1L, new Solicitud()));
        verify(solicitudes, never()).save(any());
    }

    @Test
    void noPermiteVincularConsultaDeOtroCliente() {
        when(clientes.findById(1L)).thenReturn(Optional.of(new Cliente()));
        ConsultaBuro perfil = new ConsultaBuro();
        perfil.setId(7L);
        perfil.setClienteId(2L);
        when(consultas.findById(7L)).thenReturn(Optional.of(perfil));
        Solicitud solicitud = new Solicitud();
        solicitud.setConsultaBuro(perfil);

        assertThrows(ValidacionException.class, () -> servicio.crearSolicitud(1L, solicitud));
        verify(solicitudes, never()).save(any());
    }
}
