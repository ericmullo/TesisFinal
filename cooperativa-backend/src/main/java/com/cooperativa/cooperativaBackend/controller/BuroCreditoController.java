package com.cooperativa.cooperativaBackend.controller;

import com.cooperativa.cooperativaBackend.model.ConsultaBuro;
import com.cooperativa.cooperativaBackend.dto.PerfilBuroManual;
import com.cooperativa.cooperativaBackend.service.BuroCreditoAvalService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/buro")
public class BuroCreditoController {

    private final BuroCreditoAvalService avalService;

    public BuroCreditoController(
            BuroCreditoAvalService avalService
    ) {
        this.avalService = avalService;
    }

    @PostMapping("/aval/cliente/{clienteId}")
    public ResponseEntity<ConsultaBuro> consultarAval(@PathVariable Long clienteId) {
        return ResponseEntity.ok(avalService.consultarAval(clienteId));
    }

    @PostMapping("/manual/cliente/{clienteId}")
    public ResponseEntity<ConsultaBuro> registrarManual(
            @PathVariable Long clienteId, @RequestBody PerfilBuroManual perfil) {
        return ResponseEntity.ok(avalService.registrarManual(clienteId, perfil));
    }
}
