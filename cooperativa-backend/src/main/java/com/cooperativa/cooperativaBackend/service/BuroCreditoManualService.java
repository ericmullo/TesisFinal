package com.cooperativa.cooperativaBackend.service;

import com.cooperativa.cooperativaBackend.dto.PerfilBuroManual;
import com.cooperativa.cooperativaBackend.exception.RecursoNoEncontradoException;
import com.cooperativa.cooperativaBackend.exception.ValidacionException;
import com.cooperativa.cooperativaBackend.model.ConsultaBuro;
import com.cooperativa.cooperativaBackend.repository.ClienteRepository;
import com.cooperativa.cooperativaBackend.repository.ConsultaBuroRepository;
import org.springframework.stereotype.Service;

@Service
public class BuroCreditoManualService {
    private final ClienteRepository clientes;
    private final ConsultaBuroRepository consultas;

    public BuroCreditoManualService(ClienteRepository clientes, ConsultaBuroRepository consultas) {
        this.clientes = clientes;
        this.consultas = consultas;
    }

    public ConsultaBuro registrar(Long clienteId, PerfilBuroManual entrada) {
        if (!clientes.existsById(clienteId)) {
            throw new RecursoNoEncontradoException("Cliente no encontrado con ID: " + clienteId);
        }
        if (entrada == null || entrada.scoreBuro() == null
                || entrada.scoreBuro() < 1 || entrada.scoreBuro() > 1000) {
            throw new ValidacionException("El puntaje externo debe estar entre 1 y 1000.");
        }
        if (!noNegativo(entrada.deudaTotal()) || !noNegativo(entrada.cuotaMensualTotal())
                || !noNegativo(entrada.valorVencidoTotal())
                || (entrada.diasMoraMaximos() != null && entrada.diasMoraMaximos() < 0)) {
            throw new ValidacionException("La deuda, cuota, valor vencido y días de mora no pueden ser negativos.");
        }
        ConsultaBuro perfil = new ConsultaBuro();
        perfil.setClienteId(clienteId);
        perfil.setFuente("MANUAL");
        perfil.setScoreBuro(entrada.scoreBuro());
        perfil.setDeudaTotal(entrada.deudaTotal());
        perfil.setCuotaMensualTotal(entrada.cuotaMensualTotal());
        perfil.setValorVencidoTotal(entrada.valorVencidoTotal());
        perfil.setDiasMoraMaximos(entrada.diasMoraMaximos());
        return consultas.save(perfil);
    }

    private boolean noNegativo(Double valor) {
        return valor == null || (Double.isFinite(valor) && valor >= 0);
    }
}
